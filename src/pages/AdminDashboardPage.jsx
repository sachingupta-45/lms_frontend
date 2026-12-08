import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { useMyChain, useWholeTeam } from '../api/users';
import { useRoles } from '../api/roles';
import { FEEDBACK, IS_SAMPLE, useLeads } from '../api/leads';
import ChainList from '../components/ChainList';
import Icon from '../components/Icon';
import { Avatar, EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/ui';
import { PermissionList } from '../components/Permissions';

/**
 * Administration > Admin dashboard: team and role figures, a team preview, leads by feedback,
 * reporting line and permissions (the app's first dashboard; the main Dashboard is now sales performance).
 * Needs dashboard.view; staff without it land on their profile instead (it is everyone's home page).
 */
export default function AdminDashboardPage() {
  const { user, can, permissions, isSuperAdmin } = useAuth();
  const canDashboard = can('dashboard.view');
  const canTeam = canDashboard && can('users.view');
  const team = useWholeTeam({ enabled: canTeam });
  const roles = useRoles({ enabled: canDashboard });
  const chain = useMyChain({ enabled: canDashboard });
  const leads = useLeads();

  if (!canDashboard) return <Navigate to="/profile" replace />;

  const members = team.data ?? [];
  const active = members.filter((u) => u.is_active).length;
  const direct = members.filter((u) => u.parent_id === user.id).length;
  const dash = (q, v) => (q.isPending ? '…' : v);

  const stats = [
    { label: 'Team members', value: canTeam ? dash(team, members.length) : '—', sub: canTeam ? `${direct} report to you directly` : 'Needs the View team permission' },
    { label: 'Active', value: canTeam ? dash(team, active) : '—', sub: canTeam ? `${members.length - active} deactivated` : '—' },
    { label: 'Roles below yours', value: dash(roles, roles.data?.length ?? 0), sub: isSuperAdmin ? 'You can change the role tree' : 'Roles you can give' },
    { label: 'Permissions', value: permissions.size, sub: isSuperAdmin ? 'Super Admin holds every permission' : `From your ${user.role?.name ?? ''} role` },
  ];

  const byFeedback = Object.keys(FEEDBACK).map((fb) => [fb, (leads.data ?? []).filter((l) => l.feedback === fb).length]);
  const leadTotal = leads.data?.length ?? 0;

  return (
    <>
      <PageHeader title="Admin dashboard" lede={`${user.role?.name ?? 'No role'} · ${user.email}`}>
        {can('users.create') && <Link className="btn pri" to="/team/new"><Icon name="userPlus" />Add user</Link>}
      </PageHeader>

      <div className="stats">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <span>{s.label}</span>
            <b>{s.value}</b>
            <small>{s.sub}</small>
          </div>
        ))}
      </div>

      <div className="grid2">
        <div className="stack">
          {canTeam && (
            <div className="card">
              <div className="toolbar">
                <h2>Your team <span className="count">{members.length}</span></h2>
                <Link className="link" to="/team">View all</Link>
              </div>
              {team.isPending ? (
                <div style={{ padding: 16 }}><Skeleton rows={4} /></div>
              ) : team.isError ? (
                <div style={{ padding: 16 }}><ErrorBanner error={team.error} onRetry={team.refetch} /></div>
              ) : members.length === 0 ? (
                <EmptyState title="No one reports to you yet" action={can('users.create') && <Link className="btn" to="/team/new">Add the first user</Link>} />
              ) : (
                <div className="scroll">
                  <table>
                    <thead><tr><th>Name</th><th>Role</th><th>Reports to</th><th>Status</th></tr></thead>
                    <tbody>
                      {members.slice(0, 6).map((u) => (
                        <tr key={u.id}>
                          <td><div className="who"><Avatar name={u.username} src={u.profile_picture_url} /><div><b>{u.username}</b><small>{u.email}</small></div></div></td>
                          <td>{u.role?.name ?? <span className="meta">No role</span>}</td>
                          <td>{u.manager?.username ?? '—'}</td>
                          <td>{u.is_active ? <span className="sdot up"><span>Active</span></span> : <span className="sdot off"><span>Inactive</span></span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {can('leads.view') && (
            <div className="card panel">
              <div className="ch">
                <div><h3>Personal loan leads by feedback</h3><p>{IS_SAMPLE ? 'Sample leads until the lead API is ready' : 'All open leads in your team'}</p></div>
                <Link className="link" to="/leads/personal-loan">Open leads</Link>
              </div>
              <div className="perm-list">
                {byFeedback.map(([fb, n]) => (
                  <div key={fb}>
                    <Link to={`/leads/personal-loan?fb=${encodeURIComponent(fb)}`} className={`sdot st-${FEEDBACK[fb].tone}`} style={{ textDecoration: 'none' }}><span>{fb}</span></Link>
                    <span className="meta num" style={{ marginLeft: 'auto' }}>{leadTotal ? Math.round((n / leadTotal) * 100) : 0}%</span>
                    <b className="num" style={{ width: 32, textAlign: 'right', fontWeight: 500 }}>{n}</b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card panel">
            <div className="ch"><div><h3>Reporting line</h3><p>From you up to Super Admin</p></div></div>
            <ChainList person={{ ...user, isMe: true }} query={chain} />
          </div>
          <div className="card panel">
            <div className="ch"><div><h3>Your permissions</h3><p>The only ones you can give to roles below you</p></div></div>
            <PermissionList names={[...permissions]} empty="Your role has no permissions yet" />
          </div>
        </div>
      </div>
    </>
  );
}
