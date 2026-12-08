import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { APPT_STATUS, IS_SAMPLE, getAppointments } from '../api/performance';
import Icon from '../components/Icon';
import { EmptyState, PageHeader } from '../components/ui';
import { inr } from '../lib/format';

/**
 * My Team Leads > Appointment Leads: leads with an appointment fixed (branch visit, doorstep or
 * video call). Two layouts over the same filters:
 *   - calendar (default): a month grid, and the chosen day's agenda beside it;
 *   - list: the table, soonest first.
 * Everything lives in the URL: ?view=today&q=...&layout=list&month=2026-12&day=2026-12-08
 * Sample data until the leads API exists (see api/performance.js).
 */
const VIEWS = [['today', 'Today'], ['upcoming', 'Upcoming'], ['missed', 'Missed'], ['all', 'All']];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_IN_CELL = 3;

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const time = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
/** "2:30p" for the calendar chips */
const shortTime = (iso) => {
  const d = new Date(iso);
  return `${d.getHours() % 12 || 12}:${pad(d.getMinutes())}${d.getHours() < 12 ? 'a' : 'p'}`;
};

function when(iso) {
  const d = new Date(iso);
  const t = new Date();
  const rel = (n) => { const x = new Date(t); x.setDate(t.getDate() + n); return ymd(x); };
  const day = ymd(d) === rel(0) ? 'Today' : ymd(d) === rel(1) ? 'Tomorrow' : ymd(d) === rel(-1) ? 'Yesterday'
    : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${time(iso)}`;
}

export default function AppointmentLeadsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const layout = params.get('layout') === 'list' ? 'list' : 'calendar';
  // The calendar shows the whole month by default; the list starts at today
  const defaultView = layout === 'calendar' ? 'all' : 'today';
  const view = VIEWS.some(([v]) => v === params.get('view')) ? params.get('view') : defaultView;
  const todayKey = ymd(new Date());
  const day = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day') : todayKey;
  const month = /^\d{4}-\d{2}$/.test(params.get('month') ?? '') ? params.get('month') : day.slice(0, 7);

  const set = (patch) => {
    const next = { view, q, layout, month, day, ...patch };
    const defaults = { view: next.layout === 'calendar' ? 'all' : 'today', layout: 'calendar', day: todayKey, month: (next.day ?? todayKey).slice(0, 7) };
    setParams(Object.fromEntries(Object.entries(next).filter(([k, v]) => v && defaults[k] !== v)), { replace: true });
  };

  const all = useMemo(() => getAppointments().sort((a, b) => a.at.localeCompare(b.at)), []);
  const inView = {
    today: (a) => a.at.slice(0, 10) === todayKey,
    upcoming: (a) => new Date(a.at) > new Date() && a.status !== 'Completed',
    missed: (a) => a.status === 'Missed',
    all: () => true,
  };
  const term = q.trim().toLowerCase();
  const rows = all.filter(inView[view]).filter((a) => !term || `${a.name} ${a.fx} ${a.city} ${a.id} ${a.agent}`.toLowerCase().includes(term));
  const counts = Object.fromEntries(VIEWS.map(([v]) => [v, all.filter(inView[v]).length]));

  return (
    <>
      <PageHeader title="Appointment leads" lede="Branch visits, doorstep meetings and video calls fixed with your team's leads" />

      <div className="card">
        <div className="toolbar">
          <div className="seg" role="group" aria-label="Show">
            {VIEWS.map(([v, t]) => (
              <button key={v} aria-pressed={view === v} onClick={() => set({ view: v })}>{t} <span className="count">{counts[v]}</span></button>
            ))}
          </div>
          <label className="search" style={{ marginLeft: 'auto' }}>
            <Icon name="search" />
            <input className="inp" type="search" placeholder="Search" aria-label="Search name, FX ID, city or agent"
              value={q} onChange={(e) => set({ q: e.target.value })} />
          </label>
          <div className="seg" role="group" aria-label="Layout">
            <button aria-pressed={layout === 'calendar'} onClick={() => set({ layout: 'calendar', view: params.get('view') ? view : 'all' })}><Icon name="calendar" size={16} />Calendar</button>
            <button aria-pressed={layout === 'list'} onClick={() => set({ layout: 'list', view: params.get('view') ? view : 'today' })}><Icon name="bars" size={16} />List</button>
          </div>
        </div>

        {IS_SAMPLE && (
          <div className="banner info" style={{ margin: '12px 16px 0' }}>
            <Icon name="info" /><span>Sample appointments. The leads API isn't built yet</span>
          </div>
        )}

        {layout === 'calendar' ? (
          <CalendarView rows={rows} month={month} day={day} todayKey={todayKey}
            onMonth={(m) => set({ month: m })} onDay={(d) => set({ day: d, month: d.slice(0, 7) })} />
        ) : rows.length ? (
          <ListView rows={rows} />
        ) : (
          <EmptyState icon="calendar" title={term ? 'No appointments match your search' : 'No appointments here'}>
            {term ? 'Try another name, FX ID or city' : 'Pick another view to see more'}
          </EmptyState>
        )}
      </div>
    </>
  );
}

function Status({ s }) {
  return <span className={`pill p-${APPT_STATUS[s]}`}>{s}</span>;
}

function ListView({ rows }) {
  return (
    <div className="scroll" style={{ marginTop: 8 }}>
      <table>
        <thead>
          <tr>
            <th>Appointment</th><th>Lead</th><th>FX ID</th><th>City</th><th>Mobile</th><th>Type</th>
            <th className="r">Loan amount</th><th>Agent</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="num">{when(a.at)}</td>
              <td><b style={{ fontWeight: 500 }}>{a.name}</b></td>
              <td className="num meta">{a.fx}</td>
              <td>{a.city}</td>
              <td className="num">{a.mobile}</td>
              <td>{a.mode}</td>
              <td className="r num">{inr(a.loan)}</td>
              <td>{a.agent}</td>
              <td><Status s={a.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Month grid (weeks start on Monday) and the chosen day's agenda */
function CalendarView({ rows, month, day, todayKey, onMonth, onDay }) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7)); // back to Monday
  const weeks = Math.ceil((((first.getDay() + 6) % 7) + new Date(y, m, 0).getDate()) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });

  const byDay = new Map();
  rows.forEach((a) => { const k = a.at.slice(0, 10); byDay.set(k, [...(byDay.get(k) ?? []), a]); });

  const shift = (n) => onMonth(ym(new Date(y, m - 1 + n, 1)));
  const inMonth = rows.filter((a) => a.at.startsWith(month)).length;
  const agenda = byDay.get(day) ?? [];
  const dayDate = new Date(`${day}T00:00`);

  return (
    <div className="appt-cal">
      <div className="cal">
        <div className="cal-head">
          <h2>{first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2>
          <span className="meta num">{inMonth} {inMonth === 1 ? 'appointment' : 'appointments'}</span>
          <div className="cal-nav">
            <button className="ib" onClick={() => shift(-1)} aria-label="Previous month"><Icon name="chevRight" size={16} style={{ transform: 'rotate(180deg)' }} /></button>
            <button className="btn sm" onClick={() => onDay(todayKey)}>Today</button>
            <button className="ib" onClick={() => shift(1)} aria-label="Next month"><Icon name="chevRight" size={16} /></button>
          </div>
        </div>

        <div className="cal-grid" role="grid" aria-label="Appointments by day">
          {WEEKDAYS.map((w) => <div key={w} className="cal-wd" role="columnheader">{w}</div>)}
          {cells.map((d) => {
            const k = ymd(d);
            const items = byDay.get(k) ?? [];
            const cls = ['cal-day', d.getMonth() !== m - 1 && 'out', k === todayKey && 'today', k === day && 'picked', items.length && 'has'].filter(Boolean).join(' ');
            return (
              <button key={k} className={cls} role="gridcell" aria-selected={k === day} onClick={() => onDay(k)}
                aria-label={`${d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${items.length} ${items.length === 1 ? 'appointment' : 'appointments'}`}>
                <span className="dn num">{d.getDate()}</span>
                {items.length > 0 && <span className="cal-count num">{items.length}</span>}
                <span className="cal-evs">
                  {items.slice(0, MAX_IN_CELL).map((a) => (
                    <span key={a.id} className={`ev s-${APPT_STATUS[a.status]}`}><b className="num">{shortTime(a.at)}</b>{a.name.split(' ')[0]}</span>
                  ))}
                  {items.length > MAX_IN_CELL && <span className="more">+{items.length - MAX_IN_CELL} more</span>}
                </span>
                <span className="cal-dots" aria-hidden="true">
                  {items.slice(0, 4).map((a) => <i key={a.id} className={`s-${APPT_STATUS[a.status]}`} />)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="cal-legend">
          {Object.entries(APPT_STATUS).map(([s, t]) => <span key={s}><i className={`s-${t}`} />{s}</span>)}
        </div>
      </div>

      <aside className="agenda" aria-live="polite">
        <div className="ag-head">
          <h3>{day === todayKey ? 'Today' : dayDate.toLocaleDateString('en-IN', { weekday: 'long' })}</h3>
          <p className="meta">{dayDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        {agenda.length === 0 ? (
          <p className="meta ag-empty">No appointments on this day</p>
        ) : (
          <ol className="ag-list">
            {agenda.map((a) => (
              <li key={a.id} className={`s-${APPT_STATUS[a.status]}`}>
                <div className="ag-time num">{time(a.at)}</div>
                <div className="ag-body">
                  <div className="ag-top"><b>{a.name}</b><Status s={a.status} /></div>
                  <p>{a.mode} · {a.city}</p>
                  <dl>
                    <div><dt>Loan</dt><dd className="num">{inr(a.loan)}</dd></div>
                    <div><dt>Agent</dt><dd>{a.agent}</dd></div>
                    <div><dt>FX ID</dt><dd className="num">{a.fx}</dd></div>
                    <div><dt>Mobile</dt><dd className="num">{a.mobile}</dd></div>
                  </dl>
                </div>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  );
}
