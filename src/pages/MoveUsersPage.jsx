import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { useMoveUsers, useWholeTeam } from '../api/users';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { Avatar, Button, EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/ui';

/**
 * POST /users/move {user_ids, new_manager_id, dry_run}
 * Step 1: pick people and a new manager. Step 2: preview (dry_run: true). Step 3: confirm (dry_run: false).
 * Users can arrive pre-selected from the team table (router state).
 */
export default function MoveUsersPage() {
  const { user: me } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const team = useWholeTeam();
  const move = useMoveUsers();

  const [selected, setSelected] = useState(() => new Set(location.state?.userIds ?? []));
  const [managerId, setManagerId] = useState('');
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState(null);

  const people = team.data ?? [];
  const shown = people.filter((u) => {
    const q = search.trim().toLowerCase();
    return !q || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role?.name.toLowerCase().includes(q);
  });

  // The new manager must be active, not one of the people being moved, and above all of them
  const lowestMovedLevel = useMemo(() => {
    const levels = people.filter((u) => selected.has(u.id)).map((u) => u.role?.level ?? 0);
    return levels.length ? Math.min(...levels) : Infinity;
  }, [people, selected]);
  const managers = [me, ...people.filter((u) => u.is_active)]
    .filter((p) => p.role && !selected.has(p.id) && p.role.level < lowestMovedLevel);

  function changed() {
    setPreview(null);
    move.reset();
  }
  function toggle(id) {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
    changed();
  }

  const body = { user_ids: [...selected], new_manager_id: Number(managerId) };
  const ready = selected.size > 0 && managerId;

  function runPreview() {
    move.mutate({ ...body, dry_run: true }, { onSuccess: setPreview });
  }
  function confirm() {
    move.mutate({ ...body, dry_run: false }, {
      onSuccess: (r) => {
        toast(r.summary);
        navigate('/team');
      },
    });
  }

  return (
    <>
      <PageHeader title="Move users" lede="Change who people report to. Their whole team and their open leads move with them">
        <Link className="btn" to="/team">Cancel</Link>
      </PageHeader>

      <div className="split">
        <div className="card">
          <div className="toolbar">
            <h2>Who is moving <span className="count">{selected.size} selected</span></h2>
            <label className="search">
              <Icon name="search" />
              <input className="inp" type="search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search username, email or role" />
            </label>
          </div>
          {team.isPending ? (
            <div style={{ padding: 16 }}><Skeleton rows={6} /></div>
          ) : team.isError ? (
            <div style={{ padding: 16 }}><ErrorBanner error={team.error} onRetry={team.refetch} /></div>
          ) : people.length === 0 ? (
            <EmptyState title="No one in your team to move" />
          ) : (
            <ul className="pick">
              {shown.map((u) => (
                <li key={u.id}>
                  <label className={selected.has(u.id) ? 'on' : undefined}>
                    <input type="checkbox" checked={selected.has(u.id)} onChange={() => toggle(u.id)} />
                    <Avatar name={u.username} src={u.profile_picture_url} />
                    <span className="nm"><b>{u.username}</b><small>{u.role?.name ?? 'No role'} · reports to {u.manager?.username ?? '—'}</small></span>
                    {!u.is_active && <span className="sdot off"><span className="meta">Inactive</span></span>}
                  </label>
                </li>
              ))}
              {shown.length === 0 && <li className="meta" style={{ padding: 16 }}>No one matches “{search}”</li>}
            </ul>
          )}
        </div>

        <div className="card panel sticky steps">
          <div className="step">
            <h3><i>1</i>Pick people</h3>
            <p>{selected.size ? `${selected.size} selected on the left` : 'Tick everyone who should move'}</p>
          </div>

          <div className="step">
            <h3><i>2</i>New manager</h3>
            <p>Active, and above everyone being moved</p>
            <div className="body">
              <select className="sel" style={{ width: '100%' }} value={managerId} onChange={(e) => { setManagerId(e.target.value); changed(); }} disabled={team.isPending} aria-label="New manager">
                <option value="">Choose a manager</option>
                {managers.map((p) => (
                  <option key={p.id} value={p.id}>{p.id === me.id ? `${p.username} (you)` : p.username} · {p.role?.name}</option>
                ))}
              </select>
              {selected.size > 0 && managers.length === 0 && !team.isPending && (
                <p className="meta" style={{ marginTop: 8 }}>No one in your team is above all the selected people</p>
              )}
            </div>
          </div>

          <div className="step">
            <h3><i>3</i>Check and confirm</h3>
            <p>Nothing changes until you confirm</p>
            <div className="body">
              <ErrorBanner error={move.error} />
              {preview ? (
                <div className="preview">
                  <p className="sum">{preview.summary}</p>
                  <div className="mini">
                    <div><span>People moving</span><b>{preview.team_size}</b></div>
                    <div><span>Open leads moving</span><b>{preview.open_leads}</b></div>
                  </div>
                  {preview.moved.length > 0 && (
                    <div className="pv-list">
                      <h4>Moving</h4>
                      {preview.moved.map((m) => (
                        <div key={m.id}><span>{m.username}</span><span className="meta">{m.old_manager?.username ?? '—'} → {preview.new_manager.username}</span></div>
                      ))}
                    </div>
                  )}
                  {preview.losing_access.length > 0 && (
                    <div className="pv-list">
                      <h4 className="dn">Will lose access</h4>
                      {preview.losing_access.map((p) => <div key={p.id}><span>{p.username}</span><span className="meta">{p.role}</span></div>)}
                    </div>
                  )}
                  {preview.gaining_access.length > 0 && (
                    <div className="pv-list">
                      <h4 className="up">Will gain access</h4>
                      {preview.gaining_access.map((p) => <div key={p.id}><span>{p.username}</span><span className="meta">{p.role}</span></div>)}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
                    <button className="btn" onClick={changed} disabled={move.isPending}>Back</button>
                    <Button className="pri" busy={move.isPending} onClick={confirm} disabled={preview.moved.length === 0}>Confirm move</Button>
                  </div>
                </div>
              ) : (
                <Button className="pri wide" busy={move.isPending} disabled={!ready} onClick={runPreview}>
                  Preview move{selected.size ? ` of ${selected.size}` : ''}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
