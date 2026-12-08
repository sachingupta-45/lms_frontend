import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { useDeactivateUser, useWholeTeam } from '../api/users';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { Avatar, ConfirmDialog, EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/ui';
import { formatDate } from '../lib/format';

/**
 * The caller's whole team (every page of GET /users), with search, role and status filters.
 * Each name opens the person's page (/team/:id). Row actions: extra permissions (that page,
 * needs users.permissions) and deactivate (POST /users/{id}/deactivate).
 * Selected people can be taken to Move users.
 */
const PER_PAGE = 25;

export default function TeamPage() {
  const { can, user: me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const team = useWholeTeam();
  const deactivate = useDeactivateUser();

  const q = params.get('q') ?? '';
  const role = params.get('role') ?? '';
  const status = params.get('status') ?? 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);
  function set(patch) {
    const next = { q, role, status, page: '1', ...patch };
    const p = {};
    if (next.q) p.q = next.q;
    if (next.role) p.role = next.role;
    if (next.status !== 'all') p.status = next.status;
    if (next.page !== '1') p.page = next.page;
    setParams(p, { replace: true });
  }

  const [selected, setSelected] = useState(() => new Set());
  const [toDeactivate, setToDeactivate] = useState(null);

  const people = team.data ?? [];
  const roles = useMemo(() => {
    const m = new Map();
    people.forEach((u) => u.role && m.set(u.role.name, u.role.level));
    return [...m].sort((a, b) => a[1] - b[1]).map(([n]) => n);
  }, [people]);

  const filtered = people.filter((u) => {
    const s = q.trim().toLowerCase();
    return (
      (!s || u.username.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)) &&
      (!role || u.role?.name === role) &&
      (status === 'all' || (status === 'active' ? u.is_active : !u.is_active))
    );
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const counts = { all: people.length, active: people.filter((u) => u.is_active).length };
  counts.inactive = counts.all - counts.active;

  const canMove = can('users.move');
  const allOnPage = rows.length > 0 && rows.every((u) => selected.has(u.id));
  function toggle(id) {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }
  function toggleAll() {
    setSelected((s) => {
      const n = new Set(s);
      rows.forEach((u) => (allOnPage ? n.delete(u.id) : n.add(u.id)));
      return n;
    });
  }
  function confirmDeactivate() {
    deactivate.mutate(toDeactivate.id, {
      onSuccess: (u) => {
        toast(`${u.username} was deactivated and signed out`);
        setToDeactivate(null);
      },
    });
  }

  return (
    <>
      <PageHeader title="Team" lede="Everyone who reports to you, at any depth">
        {canMove && selected.size > 0 && (
          <button className="btn" onClick={() => navigate('/team/move', { state: { userIds: [...selected] } })}>
            <Icon name="move" />Move {selected.size} selected
          </button>
        )}
        {can('users.create') && <Link className="btn pri" to="/team/new"><Icon name="userPlus" />Add user</Link>}
      </PageHeader>

      <div className="card">
        <div className="toolbar">
          <div className="seg" role="group" aria-label="Status">
            {['all', 'active', 'inactive'].map((s) => (
              <button key={s} aria-pressed={status === s} onClick={() => set({ status: s })}>
                {s[0].toUpperCase() + s.slice(1)} <span className="count">{team.isPending ? '' : counts[s]}</span>
              </button>
            ))}
          </div>
          <select className="sel" value={role} onChange={(e) => set({ role: e.target.value })} aria-label="Role">
            <option value="">All roles</option>
            {roles.map((r) => <option key={r}>{r}</option>)}
          </select>
          <label className="search" style={{ marginLeft: 'auto' }}>
            <Icon name="search" />
            <input className="inp" type="search" placeholder="Search" value={q} onChange={(e) => set({ q: e.target.value })} aria-label="Search username or email" />
          </label>
        </div>

        {team.isPending ? (
          <div style={{ padding: 16 }}><Skeleton rows={6} /></div>
        ) : team.isError ? (
          <div style={{ padding: 16 }}><ErrorBanner error={team.error} onRetry={team.refetch} /></div>
        ) : people.length === 0 ? (
          <EmptyState title="No one reports to you yet" action={can('users.create') && <Link className="btn pri" to="/team/new">Add the first user</Link>}>
            People you add, and everyone under them, show up here
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState icon="search" title="No one matches these filters" action={<button className="btn" onClick={() => setParams({}, { replace: true })}>Clear filters</button>} />
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {canMove && <th className="ck"><input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select everyone on this page" /></th>}
                  <th>Name</th>
                  <th>Role</th>
                  <th>Reports to</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th className="r"><span className="sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} className={selected.has(u.id) ? 'sel-row' : undefined}>
                    {canMove && <td className="ck"><input type="checkbox" checked={selected.has(u.id)} onChange={() => toggle(u.id)} aria-label={`Select ${u.username}`} /></td>}
                    <td>
                      <div className="who">
                        <Link to={`/team/${u.id}`} tabIndex={-1} aria-hidden="true"><Avatar name={u.username} src={u.profile_picture_url} /></Link>
                        <div><Link className="lname-link" to={`/team/${u.id}`}>{u.username}</Link><small>{u.email}</small></div>
                      </div>
                    </td>
                    <td>{u.role ? <>{u.role.name} <span className="meta num">L{u.role.level}</span></> : <span className="meta">No role</span>}</td>
                    <td>{u.manager ? <Link className="lname-link mgr" to={`/team/${u.manager.id}`}>{u.manager.username}</Link> : <span className="meta">—</span>}</td>
                    <td><span className={`status-pill sm${u.is_active ? '' : ' off'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td className="meta num">{formatDate(u.created_at)}</td>
                    <td className="r">
                      <div className="ract">
                        {can('users.permissions') && u.id !== me.id && (
                          <Link className="ib acc" title="Give extra permissions" aria-label={`Give ${u.username} extra permissions`} to={`/team/${u.id}?tab=extra`}><Icon name="shield" /></Link>
                        )}
                        {can('users.deactivate') && !u.is_active && <span className="ib-gap" aria-hidden="true" />}
                        {can('users.deactivate') && u.is_active && (
                          <button className="ib danger" title="Deactivate" aria-label={`Deactivate ${u.username}`} onClick={() => { deactivate.reset(); setToDeactivate(u); }}><Icon name="ban" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="tf">
            <p>
              <b className="num">{(current - 1) * PER_PAGE + 1}–{Math.min(current * PER_PAGE, filtered.length)}</b> of <span className="num">{filtered.length}</span>
              {selected.size > 0 && <> · <b className="num">{selected.size}</b> selected <button className="link" onClick={() => setSelected(new Set())}>Clear</button></>}
            </p>
            {pages > 1 && (
              <div className="pager">
                <button className="btn" disabled={current <= 1} onClick={() => set({ page: String(current - 1) })}>Previous</button>
                <span className="meta num">{current} / {pages}</span>
                <button className="btn" disabled={current >= pages} onClick={() => set({ page: String(current + 1) })}>Next</button>
              </div>
            )}
          </div>
        )}
      </div>



      <ConfirmDialog
        open={!!toDeactivate}
        title={`Deactivate ${toDeactivate?.username ?? ''}?`}
        confirmLabel="Deactivate"
        danger
        busy={deactivate.isPending}
        error={deactivate.error}
        onConfirm={confirmDeactivate}
        onClose={() => setToDeactivate(null)}
      >
        <p>They're signed out everywhere and can't log in again. Anyone who reports to them has to be moved to another manager first</p>
      </ConfirmDialog>
    </>
  );
}

