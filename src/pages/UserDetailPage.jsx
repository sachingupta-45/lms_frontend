import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useDeactivateUser, useUserChain, useUserPermissions, useWholeTeam } from '../api/users';
import ChainList from '../components/ChainList';
import Icon from '../components/Icon';
import { groupPermissions } from '../components/Permissions';
import UserPermissions from '../components/UserPermissions';
import { useToast } from '../components/Toast';
import { Avatar, ConfirmDialog, EmptyState, ErrorBanner, Skeleton } from '../components/ui';
import { formatDate } from '../lib/format';

/**
 * One person in the caller's team (/team/:id).
 * There's no GET /users/{id}: the person comes from GET /users (the whole team, already cached
 * by the Team page), the reporting line from GET /users/{id}/chain, and permissions from
 * GET / PUT /users/{id}/permissions (needs users.permissions).
 */
export default function UserDetailPage() {
  const id = Number(useParams().id);
  const { user: me } = useAuth();
  const team = useWholeTeam();

  if (id === me.id) return <Navigate to="/profile" replace />;
  if (team.isPending) return <Skeleton rows={6} height={64} />;
  if (team.isError) return <ErrorBanner error={team.error} onRetry={team.refetch} />;

  const person = team.data.find((u) => u.id === id);
  if (!person) {
    return (
      <div className="card">
        <EmptyState icon="search" title="This person isn't in your team" action={<Link className="btn" to="/team">Back to team</Link>}>
          They may have been moved to another manager, or the link is wrong
        </EmptyState>
      </div>
    );
  }
  return <Detail key={id} person={person} team={team.data} />;
}

function Detail({ person, team }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const chain = useUserChain(person.id);
  const deactivate = useDeactivateUser();
  const [confirming, setConfirming] = useState(false);

  const reports = team.filter((u) => u.parent_id === person.id);
  const canPerms = can('users.permissions');
  const tab = canPerms && params.get('tab') === 'extra' ? 'extra' : 'granted';

  const rows = [
    ['Username', person.username],
    ['Role', person.role ? <>{person.role.name} <span className="meta num">level {person.role.level}</span></> : <span className="meta">No role</span>],
    person.created_by && ['Added by', person.created_by.username],
    ['Email verified', person.email_verified_at ? formatDate(person.email_verified_at) : <span className="meta">Not verified</span>],
  ].filter(Boolean);

  function confirmDeactivate() {
    deactivate.mutate(person.id, {
      onSuccess: (u) => { toast(`${u.username} was deactivated and signed out`); setConfirming(false); },
    });
  }

  return (
    <>
      <div className="card ud-head">
        <div className="ud-top">
          <Avatar name={person.username} src={person.profile_picture_url} size={72} className="ava ud-ava" />
          <div className="ud-id">
            <div className="ud-name">
              <h1>{person.username}</h1>
              {/* A status, not a control: same shape as the buttons, but static */}
              <span className={`status-pill${person.is_active ? '' : ' off'}`}>{person.is_active ? 'Active' : 'Inactive'}</span>
            </div>
            <p>{person.role ? <>{person.role.name}<span className="meta num"> · level {person.role.level}</span></> : <span className="meta">No role</span>}</p>
          </div>
          <div className="ud-act">
            {can('users.move') && (
              <button className="btn" onClick={() => navigate('/team/move', { state: { userIds: [person.id] } })}><Icon name="move" />Move</button>
            )}
            {can('users.deactivate') && person.is_active && (
              <button className="btn danger" onClick={() => { deactivate.reset(); setConfirming(true); }}><Icon name="ban" />Deactivate</button>
            )}
          </div>
        </div>
        <dl className="ud-facts">
          <div><dt><Icon name="mail" size={14} />Email</dt><dd><a href={`mailto:${person.email}`}>{person.email}</a></dd></div>
          <div><dt><Icon name="phone" size={14} />Mobile</dt><dd>{person.mobile_number ? <a className="num" href={`tel:${person.mobile_number}`}>{person.mobile_number}</a> : <span className="meta">Not set</span>}</dd></div>
          <div><dt><Icon name="users" size={14} />Reports to</dt><dd>{person.manager ? <Link className="to" to={`/team/${person.manager.id}`} title={`Open ${person.manager.username}`}>{person.manager.username}<Icon name="chevRight" size={14} /></Link> : <span className="meta">No one</span>}</dd></div>
          <div><dt><Icon name="calendar" size={14} />Joined</dt><dd className="num">{formatDate(person.created_at)}</dd></div>
        </dl>
      </div>

      <div className="ud-grid">
        <div className="ud-side">
          <div className="card panel">
            <div className="ch"><div><h3>Account</h3></div></div>
            <dl className="dl">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          <div className="card panel">
            <div className="ch"><div><h3>Reporting line</h3><p>Their managers, nearest first</p></div></div>
            <ChainList person={person} query={chain} />
          </div>
          <div className="card panel">
            <div className="ch"><div><h3>Direct reports</h3><p>People who report to {person.username}</p></div><span className="meta num">{reports.length}</span></div>
            {reports.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>No one reports to them</p>
            ) : (
              <ul className="ud-people">
                {reports.map((u) => (
                  <li key={u.id}>
                    <Link to={`/team/${u.id}`}>
                      <Avatar name={u.username} src={u.profile_picture_url} />
                      <span><b>{u.username}</b><small>{u.role?.name ?? 'No role'}</small></span>
                      {!u.is_active && <span className="meta">Inactive</span>}
                      <Icon name="chevRight" size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="card panel ud-main">
          <div className="ch">
            <div><h3>Permissions</h3><p>What {person.username} can do in Fintrix</p></div>
            {canPerms && (
              <div className="seg" role="tablist" aria-label="Permissions view">
                <button role="tab" aria-pressed={tab === 'granted'} aria-selected={tab === 'granted'} onClick={() => setParams({}, { replace: true })}>Granted</button>
                <button role="tab" aria-pressed={tab === 'extra'} aria-selected={tab === 'extra'} onClick={() => setParams({ tab: 'extra' }, { replace: true })}>Give extra</button>
              </div>
            )}
          </div>
          {!canPerms ? (
            <EmptyState icon="lock" title="You can't see their permissions">
              Viewing and giving permissions needs the users.permissions permission
            </EmptyState>
          ) : tab === 'granted' ? (
            <Granted person={person} onEdit={() => setParams({ tab: 'extra' }, { replace: true })} />
          ) : (
            <UserPermissions user={person} />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Deactivate ${person.username}?`}
        confirmLabel="Deactivate"
        danger
        busy={deactivate.isPending}
        error={deactivate.error}
        onConfirm={confirmDeactivate}
        onClose={() => setConfirming(false)}
      >
        <p>They're signed out everywhere and can't log in again. Anyone who reports to them has to be moved to another manager first</p>
      </ConfirmDialog>
    </>
  );
}

/** Everything the person can do, grouped by category, each marked "Role" or "Extra" */
function Granted({ person, onEdit }) {
  const { permissionCategories } = useAuth();
  const query = useUserPermissions(person.id);
  if (query.isPending) return <Skeleton rows={6} height={36} />;
  if (query.isError) return <ErrorBanner error={query.error} onRetry={query.refetch} />;

  const d = query.data;
  const extra = new Set(d.extra_permissions);
  const all = [...new Set([...d.role_permissions, ...d.extra_permissions])];
  const groups = groupPermissions(all, permissionCategories);

  return (
    <>
      <div className="uperm-sum">
        <div><span>From role</span><b className="num">{d.role_permissions.length}</b></div>
        <div><span>Extra</span><b className="num">{d.extra_permissions.length}</b></div>
        <div><span>In total</span><b className="num">{all.length}</b></div>
      </div>
      {groups.length === 0 ? (
        <EmptyState icon="shield" title="No permissions yet" action={<button className="btn" onClick={onEdit}>Give extra permissions</button>}>
          {d.role ? `The ${d.role.name} role gives none` : 'They have no role'}, so they can only see their own profile
        </EmptyState>
      ) : (
        <div className="perm-groups">
          {groups.map((g) => (
            <section key={g.key}>
              <h4>{g.label} <span className="num">{g.items.length}</span></h4>
              <div className="ud-perms">
                {g.items.map((p) => (
                  <div key={p.name}>
                    <Icon name="check" size={16} />
                    <span>{p.description}</span>
                    <code>{p.name}</code>
                    <span className={extra.has(p.name) ? 'src x' : 'src'}>{extra.has(p.name) ? 'Extra' : 'Role'}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
