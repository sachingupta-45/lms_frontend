import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useSyncUserPermissions, useUserPermissions } from '../api/users';
import { fieldErrors } from '../lib/errors';
import Icon from './Icon';
import { groupPermissions } from './Permissions';
import { useToast } from './Toast';
import { Button, ErrorBanner, Skeleton } from './ui';

/**
 * Extra permissions for one person in the caller's team, on top of their role
 * (GET / PUT /users/{id}/permissions, needs users.permissions).
 *
 * Every permission the caller holds is listed under its category:
 *   - from the role: ticked and locked (change those on the Roles page);
 *   - extra: ticked, can be removed;
 *   - otherwise: can be added as an extra.
 * Extras the caller doesn't hold (given by someone more senior) are shown read-only and always
 * sent back unchanged, because PUT replaces the whole list and the backend refuses changes to them.
 */
export default function UserPermissions({ user }) {
  const query = useUserPermissions(user.id);
  if (query.isPending) return <Skeleton rows={6} height={40} />;
  if (query.isError) return <ErrorBanner error={query.error} onRetry={query.refetch} />;
  // key: start from the server's list again after it changes (e.g. after saving)
  return <Editor key={query.data.extra_permissions.join(',')} user={user} data={query.data} />;
}

function Editor({ user, data }) {
  const { permissions: mine, permissionCategories } = useAuth();
  const sync = useSyncUserPermissions(user.id);
  const toast = useToast();

  const fromRole = new Set(data.role_permissions);
  const saved = new Set(data.extra_permissions);
  const [extra, setExtra] = useState(() => new Set(saved));

  // Extras someone more senior gave: not the caller's to change
  const locked = data.extra_permissions.filter((p) => !mine.has(p));
  const lockedGroups = groupPermissions(locked, permissionCategories);
  // Only what the caller can give (they hold it) or what the role already gives
  const editable = permissionCategories
    .map((c) => ({ ...c, permissions: c.permissions.filter((p) => fromRole.has(p.name) || mine.has(p.name)) }))
    .filter((c) => c.permissions.length > 0);

  const added = [...extra].filter((p) => !saved.has(p));
  const removed = [...saved].filter((p) => !extra.has(p));
  const dirty = added.length + removed.length > 0;
  const errs = fieldErrors(sync.error);

  function toggle(name) {
    sync.reset();
    setExtra((s) => {
      const n = new Set(s);
      n.has(name) ? n.delete(name) : n.add(name);
      return n;
    });
  }

  function save() {
    sync.mutate([...new Set([...extra, ...locked])].sort(), {
      onSuccess: () => toast(`Permissions for ${user.username} updated`),
    });
  }

  return (
    <div className="uperm">
      <p className="meta" style={{ margin: '0 0 16px' }}>
        {data.role ? <>Everything the <b>{data.role.name}</b> role allows, plus extras for {data.username} only. </> : <>{data.username} has no role, so only extras apply. </>}
        Extras stay if their role changes or they move to another manager
      </p>

      <div className="uperm-sum">
        <div><span>From role</span><b className="num">{data.role_permissions.length}</b></div>
        <div><span>Extra</span><b className="num">{extra.size + locked.filter((p) => !extra.has(p)).length}</b></div>
        <div><span>In total</span><b className="num">{new Set([...data.role_permissions, ...extra, ...locked]).size}</b></div>
      </div>

      <div className="perm-groups">
        {editable.map((c) => (
          <section key={c.key}>
            <h4>{c.label}</h4>
            <div className="uperm-list">
              {c.permissions.map((p) => {
                const role = fromRole.has(p.name);
                const on = role || extra.has(p.name);
                return (
                  <label key={p.name} className={`uperm-row${on ? ' on' : ''}${role ? ' role' : ''}`} title={p.name}>
                    <input type="checkbox" checked={on} disabled={role || sync.isPending} onChange={() => toggle(p.name)} />
                    <span>{p.description}</span>
                    {role ? <span className="pill p-cnt">From role</span>
                      : extra.has(p.name) ? <span className={`pill ${saved.has(p.name) ? 'p-acc' : 'p-int'}`}>{saved.has(p.name) ? 'Extra' : 'Adding'}</span>
                        : saved.has(p.name) ? <span className="pill p-not">Removing</span> : null}
                  </label>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {lockedGroups.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <h3 style={{ fontSize: 14, marginBottom: 4 }}><Icon name="lock" size={14} /> Given by someone more senior</h3>
          <p className="meta" style={{ margin: '0 0 8px' }}>You don't hold these yourself, so you can't change them. They're kept when you save</p>
          <div className="perm-groups">
            {lockedGroups.map((g) => (
              <section key={g.key}>
                <h4>{g.label}</h4>
                <div className="perm-list">{g.items.map((p) => <div key={p.name}><Icon name="check" />{p.description}<code>{p.name}</code></div>)}</div>
              </section>
            ))}
          </div>
        </div>
      )}

      <div className="uperm-bar">
        <ErrorBanner error={sync.error ? errs.user || errs.permissions || sync.error : null} />
        <div>
          <span className="meta">{dirty ? `${added.length + removed.length} unsaved ${added.length + removed.length === 1 ? "change" : "changes"}` : "No changes"}</span>
          <button className="btn" disabled={!dirty || sync.isPending} onClick={() => { sync.reset(); setExtra(new Set(saved)); }}>Reset</button>
          <Button className="pri" busy={sync.isPending} disabled={!dirty} onClick={save}>Save permissions</Button>
        </div>
      </div>
    </div>
  );
}
