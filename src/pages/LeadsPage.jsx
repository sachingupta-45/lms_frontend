import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import {
  DATE_PRESETS, DEFAULT_FILTERS, FEEDBACK, INCOME_BANDS, IS_SAMPLE, OCCUPATIONS,
  anyFilter, filterLeads, useAssignLeads, useLeads,
} from '../api/leads';
import { useWholeTeam } from '../api/users';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { Button, Drawer, EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/ui';
import { inr } from '../lib/format';

/**
 * Personal loan leads, following the "Personal Loan leads" reference design:
 * a glass table card with drag-to-reorder columns, a filter sheet, and an assign bar.
 * Filters, search and sort live in the URL so a view can be shared or bookmarked.
 */

/* ---------- filters in the URL ---------- */
function useLeadFilters() {
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => {
    const out = { ...DEFAULT_FILTERS };
    for (const k of Object.keys(DEFAULT_FILTERS)) if (params.has(k)) out[k] = params.get(k);
    return out;
  }, [params]);

  function set(patch) {
    const next = { ...f, ...patch };
    if (patch.date && patch.date !== 'custom') { next.from = ''; next.to = ''; }
    const p = {};
    for (const [k, v] of Object.entries(next)) if (v !== DEFAULT_FILTERS[k]) p[k] = v;
    setParams(p, { replace: true });
  }
  const reset = () => setParams(f.sort !== 'new' ? { sort: f.sort } : {}, { replace: true });
  return [f, set, reset];
}

const toneOf = (fb) => FEEDBACK[fb]?.tone ?? 'not';

/* ---------- columns (order is saved per browser) ---------- */
const COLS_KEY = 'fx-lead-columns';
function useColumnOrder(ids) {
  const [order, setOrder] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COLS_KEY));
      if (Array.isArray(saved) && saved.length === ids.length && ids.every((id) => saved.includes(id))) return saved;
    } catch { /* ignore */ }
    return ids;
  });
  function save(next) {
    setOrder(next);
    try { localStorage.setItem(COLS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }
  function move(id, toIndex) {
    const next = order.filter((x) => x !== id);
    next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, id);
    save(next);
  }
  const isDefault = order.every((id, i) => id === ids[i]);
  return { order, move, reset: () => save(ids), isDefault };
}

export default function LeadsPage() {
  const { can, user: me } = useAuth();
  const toast = useToast();
  const leads = useLeads();
  const [f, set, reset] = useLeadFilters();
  const canAssign = can('leads.swipe'); // swipe = move leads between agents in your team
  const canCall = can('leads.call_button');
  const team = useWholeTeam({ enabled: canAssign && can('users.view') });
  const assign = useAssignLeads();

  const [sheet, setSheet] = useState(false);
  const [open, setOpen] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [action, setAction] = useState('assign');
  const [agentId, setAgentId] = useState('');

  const all = leads.data ?? [];
  const rows = useMemo(() => filterLeads(all, f), [all, f]);
  const maxIncome = Math.max(1, ...all.map((l) => l.income));
  const visible = new Set(rows.map((l) => l.id));
  const picked = [...selected].filter((id) => visible.has(id));
  const allSelected = rows.length > 0 && rows.every((l) => selected.has(l.id));
  const agents = [me, ...(team.data ?? [])].filter((u) => u.is_active);

  const COLUMNS = {
    id: { label: 'Lead ID', td: (l) => <td className="idn">{l.id}</td> },
    fx: { label: 'FX ID', td: (l) => <td className="fx">{l.fx}</td> },
    name: { label: 'Name', td: (l) => <td><button className="lname" onClick={() => setOpen(l)}>{l.name}</button></td> },
    city: { label: 'City', td: (l) => <td>{l.city}</td> },
    mobile: { label: 'Mobile', td: (l) => <td className="mob">{l.mobile}</td> },
    call: {
      label: 'Call',
      td: (l) => (
        <td>
          <button className="callb" onClick={() => toast(`Calling ${l.name} needs the dialer, which isn't connected yet`, 'bad')} aria-label={`Call ${l.name}`}>
            <Icon name="phone" />Call
          </button>
        </td>
      ),
    },
    occupation: { label: 'Occupation', td: (l) => <td>{l.occupation}</td> },
    income: {
      label: 'Monthly income', right: true,
      td: (l) => (
        <td className="r">
          <span className="inc"><span className="num">{inr(l.income)}</span><i><b style={{ width: `${(l.income / maxIncome) * 100}%` }} /></i></span>
        </td>
      ),
    },
    feedback: { label: 'Feedback', td: (l) => <td><span className={`fbp t-${toneOf(l.feedback)}`}>{l.feedback}</span></td> },
    sub: { label: 'Sub feedback', td: (l) => <td>{l.sub}</td> },
    comment: { label: 'Comments', td: (l) => <td className="cm" title={l.comment}>{l.comment}</td> },
    agent: { label: 'Agent', td: (l) => <td>{l.agent}</td> },
    created: { label: 'Date & time', td: (l) => <td className="meta num">{l.created}</td> },
    updated: { label: 'Feedback updated', td: (l) => <td className="meta num">{l.updated}</td> },
  };
  const cols = useColumnOrder(Object.keys(COLUMNS));
  // The saved order keeps every column; hide the ones this user may not use
  const shown = cols.order.filter((id) => id !== 'call' || canCall);
  const drag = useRef(null);
  const [over, setOver] = useState(null);

  function toggle(id) {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }
  function submitAssign() {
    const agent = agents.find((a) => String(a.id) === agentId);
    assign.mutate({ leadIds: picked, agent }, {
      onSuccess: () => {
        toast(`${picked.length} ${picked.length === 1 ? 'lead' : 'leads'} ${action === 'assign' ? 'assigned' : 'reassigned'} to ${agent.username}`);
        setSelected(new Set());
        setAgentId('');
      },
    });
  }

  // Active filters as removable chips
  const chips = [
    f.fb && ['Feedback', f.fb, { fb: '', sub: '' }],
    f.sub && ['Sub feedback', f.sub, { sub: '' }],
    f.occ && ['Occupation', f.occ, { occ: '' }],
    f.inc && ['Income', INCOME_BANDS.find(([v]) => v === f.inc)?.[1], { inc: '' }],
    f.city && ['City', f.city, { city: '' }],
    f.date !== 'all' && ['Date', f.date === 'custom' ? `${f.from || '…'} to ${f.to || '…'}` : DATE_PRESETS.find(([v]) => v === f.date)?.[1], { date: 'all' }],
    f.q && ['Search', `“${f.q}”`, { q: '' }],
  ].filter(Boolean);

  return (
    <>
      <PageHeader title="Personal loan leads" lede="Review your team's leads, follow up and assign them to agents">
        <button className="btn glass" onClick={() => setSheet(true)}>
          <Icon name="filter" />Filters{chips.length > 0 && <span className="badge">{chips.length}</span>}
        </button>
      </PageHeader>

      {chips.length > 0 && (
        <div className="fchips" aria-label="Active filters">
          {chips.map(([k, v, clear]) => (
            <span className="fchip" key={k}>{k} <b>{v}</b><button onClick={() => set(clear)} aria-label={`Remove ${k} filter`}><Icon name="x" /></button></span>
          ))}
          <button className="link" onClick={reset}>Clear all</button>
        </div>
      )}

      <div className="card">
        <div className="lt-head">
          <div>
            <h2>Personal loan <span className="recs">{rows.length} {rows.length === 1 ? 'record' : 'records'}</span></h2>
            <p>Drag a column heading to reorder the table</p>
          </div>
          <div className="grow" />
          <label className="search" style={{ width: 220 }}>
            <Icon name="search" />
            <input className="inp" type="search" placeholder="Search" value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label="Search by name, FX ID, lead ID or city" style={{ height: 34, borderRadius: 999 }} />
          </label>
          <select className="sel" value={f.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort by">
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
            <option value="inc">Highest income</option>
            <option value="name">Name A–Z</option>
          </select>
          <button className="btn" style={{ height: 34, fontSize: 13 }} onClick={cols.reset} disabled={cols.isDefault}>
            <Icon name="refresh" />Reset columns
          </button>
        </div>

        {IS_SAMPLE && (
          <div className="banner info" style={{ margin: '12px 20px 0' }}>
            <Icon name="info" /><span>Sample leads. The lead API isn't built yet, so assignments stay in this browser tab</span>
          </div>
        )}

        {leads.isPending ? (
          <div style={{ padding: 20 }}><Skeleton rows={5} height={48} /></div>
        ) : leads.isError ? (
          <div style={{ padding: 20 }}><ErrorBanner error={leads.error} onRetry={leads.refetch} /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon="search" title="No leads match these filters" action={<button className="btn" onClick={reset}>Clear filters</button>}>
            Try a wider date range or another feedback
          </EmptyState>
        ) : (
          <div className="scroll" style={{ marginTop: IS_SAMPLE ? 12 : 0 }}>
            <table className="lt">
              <thead>
                <tr>
                  {canAssign && (
                    <th className="ck">
                      <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((l) => l.id)))} aria-label="Select all leads" />
                    </th>
                  )}
                  {shown.map((id) => { const i = cols.order.indexOf(id); return (
                    <th
                      key={id}
                      className={`${COLUMNS[id].right ? 'r ' : ''}${over === id ? 'drag-over ' : ''}${drag.current === id ? 'dragging' : ''}`}
                      draggable
                      tabIndex={0}
                      title="Drag to reorder. Alt + arrow keys also move it"
                      onDragStart={(e) => { drag.current = id; e.dataTransfer.effectAllowed = 'move'; }}
                      onDragOver={(e) => { e.preventDefault(); if (over !== id) setOver(id); }}
                      onDragLeave={() => setOver((o) => (o === id ? null : o))}
                      onDrop={(e) => { e.preventDefault(); if (drag.current && drag.current !== id) cols.move(drag.current, i); drag.current = null; setOver(null); }}
                      onDragEnd={() => { drag.current = null; setOver(null); }}
                      onKeyDown={(e) => {
                        if (!e.altKey) return;
                        if (e.key === 'ArrowLeft') { e.preventDefault(); cols.move(id, i - 1); }
                        if (e.key === 'ArrowRight') { e.preventDefault(); cols.move(id, i + 1); }
                      }}
                    >
                      <span className="thc">{COLUMNS[id].label}<GripIcon /></span>
                    </th>
                  ); })}
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className={selected.has(l.id) ? 'sel-row' : undefined}>
                    {canAssign && <td className="ck"><input type="checkbox" checked={selected.has(l.id)} onChange={() => toggle(l.id)} aria-label={`Select ${l.name}`} /></td>}
                    {shown.map((id) => <ColCell key={id}>{COLUMNS[id].td(l)}</ColCell>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {rows.length > 0 && (
          <div className="lt-foot">
            <p><b className="num">{picked.length}</b> of <span className="num">{rows.length}</span> selected</p>
            {canAssign && (
              <>
                <select className="sel" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
                  <option value="assign">Assign leads</option>
                  <option value="reassign">Reassign leads</option>
                </select>
                <select className="sel agent" value={agentId} onChange={(e) => setAgentId(e.target.value)} aria-label="Agent">
                  <option value="">Select agent</option>
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.id === me.id ? `${a.username} (you)` : a.username}{a.role ? ` · ${a.role.name}` : ''}</option>)}
                </select>
                <Button className="ink" busy={assign.isPending} disabled={!picked.length || !agentId} onClick={submitAssign} style={{ height: 38 }}>Submit</Button>
              </>
            )}
          </div>
        )}
      </div>

      <FilterSheet open={sheet} onClose={() => setSheet(false)} f={f} set={set} reset={reset} matches={rows.length} cities={[...new Set(all.map((l) => l.city))].sort()} />

      <Drawer open={!!open} title={open?.name ?? ''} subtitle={open ? `${open.fx} · lead ${open.id}` : ''} onClose={() => setOpen(null)}>
        {open && <LeadDetail lead={all.find((l) => l.id === open.id) ?? open} can={can} toast={toast} />}
      </Drawer>
    </>
  );
}

/* td elements come from the column map; this keeps keys on a stable wrapper */
function ColCell({ children }) {
  return children;
}

function GripIcon() {
  return (
    <svg className="grip" viewBox="0 0 12 12" aria-hidden="true" fill="currentColor">
      <circle cx="4" cy="2.5" r="1" /><circle cx="8" cy="2.5" r="1" />
      <circle cx="4" cy="6" r="1" /><circle cx="8" cy="6" r="1" />
      <circle cx="4" cy="9.5" r="1" /><circle cx="8" cy="9.5" r="1" />
    </svg>
  );
}

/* ---------- filter sheet ---------- */
function FilterSheet({ open, onClose, f, set, reset, matches, cities }) {
  const allSubs = [...new Set(Object.values(FEEDBACK).flatMap((x) => x.subs))];
  const subs = f.fb ? FEEDBACK[f.fb].subs : allSubs;

  return (
    <Drawer
      open={open}
      title="Filters"
      subtitle={`${matches} ${matches === 1 ? 'lead matches' : 'leads match'}`}
      onClose={onClose}
      footer={<><button className="btn soft" onClick={reset}>Reset</button><button className="btn ink" onClick={onClose}>Show results</button></>}
    >
      <div className="fsheet">
        <Section title="Date range" active={f.date !== 'all'}>
          <div className="two">
            <div><label htmlFor="dF">From</label><input id="dF" type="date" className="inp" value={f.from} max={f.to || undefined} onChange={(e) => set({ date: 'custom', from: e.target.value })} /></div>
            <div><label htmlFor="dT">To</label><input id="dT" type="date" className="inp" value={f.to} min={f.from || undefined} onChange={(e) => set({ date: 'custom', to: e.target.value })} /></div>
          </div>
          <div className="opts" style={{ marginTop: 12 }}>
            {DATE_PRESETS.filter(([v]) => v !== 'custom').map(([v, t]) => (
              <button key={v} aria-pressed={f.date === v} onClick={() => set({ date: v })}>{t}</button>
            ))}
          </div>
        </Section>
        <Section title="Feedback" active={!!f.fb}>
          <Opts value={f.fb} onPick={(fb) => set({ fb, sub: '' })} options={[['', 'All feedback'], ...Object.keys(FEEDBACK).map((x) => [x, x])]} />
        </Section>
        <Section title="Sub feedback" active={!!f.sub}>
          <Opts value={f.sub} onPick={(sub) => set({ sub })} options={[['', 'All sub feedback'], ...subs.map((x) => [x, x])]} />
        </Section>
        <Section title="Monthly income" active={!!f.inc}>
          <Opts value={f.inc} onPick={(inc) => set({ inc })} options={INCOME_BANDS} />
        </Section>
        <Section title="City" active={!!f.city} startOpen={false}>
          <Opts value={f.city} onPick={(city) => set({ city })} options={[['', 'All cities'], ...cities.map((x) => [x, x])]} />
        </Section>
        <Section title="Occupation" active={!!f.occ} startOpen={false}>
          <Opts value={f.occ} onPick={(occ) => set({ occ })} options={[['', 'All occupations'], ...OCCUPATIONS.map((x) => [x, x])]} />
        </Section>
      </div>
    </Drawer>
  );
}

function Section({ title, active, startOpen = true, children }) {
  const [open, setOpen] = useState(startOpen || active);
  return (
    <div className="sec2">
      <button aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {title}
        {active && <span className="n">1 selected</span>}
        <Icon name="chevDown" />
      </button>
      {open && <div className="in">{children}</div>}
    </div>
  );
}

function Opts({ value, options, onPick }) {
  return (
    <div className="opts">
      {options.map(([v, t]) => (
        <button key={v || 'all'} aria-pressed={value === v} onClick={() => onPick(v)}>{t}</button>
      ))}
    </div>
  );
}

/* ---------- lead detail ---------- */
/**
 * What shows depends on the lead_details.* permissions. Buttons for actions the
 * lead API doesn't support yet (edit, add feedback, banks) come with that API.
 */
function LeadDetail({ lead, can, toast }) {
  const canFeedback = can('lead_details.feedback_view');
  const canHistory = can('lead_details.feedback_history_view');
  const rows = [
    canFeedback && ['Feedback', <span key="fb" className={`fbp t-${toneOf(lead.feedback)}`}>{lead.feedback}</span>],
    canFeedback && ['Sub feedback', lead.sub],
    ['City', lead.city],
    ['Mobile', <span key="m" className="num">{lead.mobile}</span>],
    ['Occupation', lead.occupation],
    ['Company', lead.company || '—'],
    ['Monthly income', <span key="i" className="num">{inr(lead.income)}</span>],
    ['Loan asked', <span key="l" className="num">{inr(lead.loan)}</span>],
    ['Agent', lead.agent],
  ].filter(Boolean);
  return (
    <div style={{ paddingBottom: 24 }}>
      {can('lead_details.call_button') && (
        <button className="callb" style={{ marginTop: 8 }} onClick={() => toast(`Calling ${lead.name} needs the dialer, which isn't connected yet`, 'bad')}>
          <Icon name="phone" />Call
        </button>
      )}
      <dl className="dl" style={{ marginTop: 8 }}>
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {canHistory && (
        <>
          <h3 style={{ fontSize: 14, margin: '24px 0 4px' }}>Disposition history</h3>
          <ol className="hist">
            {lead.history.map((h, i) => (
              <li key={i}>
                <time>{h.at.slice(0, 16)}</time>
                <span><span className={`fbp t-${toneOf(h.feedback)}`}>{h.feedback}</span> <span className="meta">{h.sub} · {h.agent}</span></span>
                <p>{h.comment}</p>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
