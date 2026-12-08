import { useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useCreateRole, useDeleteRole, useRoles, useSetRolePermission, useUpdateRole } from '../api/roles';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { Button, ConfirmDialog, EmptyState, ErrorBanner, Field, Modal, PageHeader, Skeleton } from '../components/ui';
import { fieldErrors } from '../lib/errors';
import { PermissionPicker, groupPermissions } from '../components/Permissions';

/**
 * Role ladder: GET /roles = every role ranked below mine, most senior first, with my own role on top.
 * Roles are a single ordered list by level (1 = most senior); each role's permissions are independent.
 * Super Admin only: POST /roles {name, level?, permissions}, PATCH /roles/{id}, DELETE /roles/{id}.
 * A create or delete shifts other roles' levels, so the list is re-fetched afterwards (see api/roles.js).
 */
const TREE_MAX_INDENT = 5; // deeper roles line up under the fifth step instead of pushing the page sideways

export default function RolesPage() {
  const { user, permissions, permissionCategories, isSuperAdmin } = useAuth();
  const roles = useRoles();
  const toast = useToast();
  const del = useDeleteRole();
  const setPerm = useSetRolePermission();

  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(null); // { mode: 'create' | 'edit', role?, level? }
  const [toDelete, setToDelete] = useState(null);
  const [toRevoke, setToRevoke] = useState(null); // { role, perm: { name, description } }

  // Roles below mine, most senior first (the API already sorts; keep it stable if it doesn't)
  const below = useMemo(() => [...(roles.data ?? [])].sort((a, b) => a.level - b.level), [roles.data]);

  // My own role sits on top; GET /roles doesn't include it
  const root = useMemo(() => user.role && {
    ...user.role, is_system: isSuperAdmin, isMine: true, permissions: [...permissions].sort(),
  }, [user.role, isSuperAdmin, permissions]);

  const all = useMemo(() => (root ? [root, ...below] : below), [root, below]);
  const selected = all.find((r) => r.id === selectedId) ?? root;
  const idx = all.indexOf(selected);
  const above = idx > 0 ? all[idx - 1] : null;
  const next = idx >= 0 ? all[idx + 1] ?? null : null;
  const totalUsers = below.reduce((a, r) => a + (r.users_count ?? 0), 0);
  const catalogSize = permissionCategories.reduce((a, c) => a + c.permissions.length, 0) || permissions.size;

  function confirmDelete() {
    del.mutate(toDelete.id, {
      onSuccess: () => {
        toast(`Role “${toDelete.name}” was deleted`);
        setToDelete(null);
        setSelectedId(null);
      },
    });
  }

  function grant(perm, done) {
    const role = selected;
    setPerm.mutate({ roleId: role.id, name: perm.name, grant: true }, {
      onSuccess: () => { toast(`“${perm.description}” added to ${role.name}`); done?.(); },
    });
  }

  function confirmRevoke() {
    const { role, perm } = toRevoke;
    setPerm.mutate({ roleId: role.id, name: perm.name, grant: false }, {
      onSuccess: () => { toast(`“${perm.description}” removed from ${role.name}`); setToRevoke(null); },
    });
  }

  const editable = isSuperAdmin && selected && !selected.is_system && !selected.isMine;

  return (
    <>
      <PageHeader title="Roles and permissions"
        lede={isSuperAdmin ? 'Roles are ranked by level: a manager always holds a role ranked above their team' : 'The roles ranked below yours and what each can do. Only a Super Admin can change them'}>
        {isSuperAdmin && <button className="btn pri" onClick={() => setForm({ mode: 'create' })}><Icon name="plus" />New role</button>}
      </PageHeader>

      {roles.isPending ? (
        <div className="card panel"><Skeleton rows={5} height={52} /></div>
      ) : roles.isError ? (
        <ErrorBanner error={roles.error} onRetry={roles.refetch} />
      ) : !root ? (
        <div className="card"><EmptyState icon="roles" title="You don't have a role yet">Ask a Super Admin to give you one</EmptyState></div>
      ) : (
        <div className="split">
          <div className="card">
            <div className="toolbar">
              <h2>Roles by level <span className="count">{all.length} roles · {totalUsers} people below you</span></h2>
            </div>
            <div className="rtree-wrap">
              {/* Each role sits under the one ranked directly above it; the indent stops growing after a few levels */}
              <ol className="rtree2" role="tree" aria-label="Roles by level">
                {all.map((r, i) => (
                  <li key={r.id} role="treeitem" aria-selected={selected?.id === r.id} aria-level={i + 1}
                    style={{ '--d': Math.min(i, TREE_MAX_INDENT), '--pd': Math.min(Math.max(i - 1, 0), TREE_MAX_INDENT) }}
                    className={i === 0 ? 'root' : undefined}>
                    <button className="rnode2" aria-pressed={selected?.id === r.id} onClick={() => setSelectedId(r.id)}>
                      <span className="lvl">{r.level}</span>
                      <span className="rn">
                        <b><span className="nm">{r.name}</span>{r.isMine && <span className="you">You</span>}{r.is_system && <Icon name="lock" size={14} />}</b>
                        <small>{(r.permissions ?? []).length} of {catalogSize} permissions</small>
                      </span>
                      {r.users_count !== undefined && <span className="cnt" title={`${r.users_count} ${r.users_count === 1 ? 'person' : 'people'}`}><Icon name="users" size={14} />{r.users_count}</span>}
                    </button>
                  </li>
                ))}
              </ol>
              {below.length === 0 && (
                <p className="meta" style={{ padding: '8px 12px' }}>
                  {isSuperAdmin ? 'No roles below yours yet. Add them most senior first, starting with “New role”' : 'There are no roles below yours'}
                </p>
              )}
            </div>
          </div>

          {selected && (
            <div className="card panel sticky rdetail">
              <div className="ch">
                <div>
                  <h2>{selected.name}{selected.is_system && <span className="pill"><Icon name="lock" />Locked</span>}</h2>
                  <p>Level {selected.level}{above ? ` · ranked below ${above.name}` : ' · most senior'}</p>
                </div>
                {editable && (
                  <div className="ract">
                    <button className="ib" title="Edit" aria-label={`Edit ${selected.name}`} onClick={() => setForm({ mode: 'edit', role: selected })}><Icon name="edit" /></button>
                    <button className="ib danger" title={selected.users_count ? 'People still hold this role' : 'Delete'} aria-label={`Delete ${selected.name}`}
                      disabled={!!selected.users_count} onClick={() => { del.reset(); setToDelete(selected); }}><Icon name="trash" /></button>
                  </div>
                )}
              </div>

              <div className="rstats">
                <div><span>People</span><b className="num">{selected.isMine ? 'You' : selected.users_count ?? '—'}</b></div>
                <div><span>Permissions</span><b className="num">{selected.permissions.length}<small> of {catalogSize}</small></b></div>
                <div><span>Below it</span><b>{next?.name ?? 'None'}</b></div>
              </div>

              <PermissionAccordion
                key={selected.id}
                held={selected.permissions}
                editable={editable}
                busy={setPerm.isPending}
                note={editable ? 'Changes apply right away to everyone with this role' : null}
                onToggle={(perm, on) => {
                  setPerm.reset();
                  if (on) grant(perm);
                  else setToRevoke({ role: selected, perm });
                }}
              />
              {editable && !toRevoke && <ErrorBanner error={setPerm.error} />}

              {selected.is_system && <p className="meta" style={{ marginTop: 16 }}>Super Admin is a system role: it always holds every permission and can't be changed</p>}
              {isSuperAdmin && (
                // Directly below the selected role = insert above the role that's next today (or at the bottom)
                <button className="btn wide" style={{ marginTop: 20 }} onClick={() => setForm({ mode: 'create', level: next?.level })}>
                  <Icon name="plus" />Add a role below {selected.name}
                </button>
              )}
              {isSuperAdmin && selected.users_count > 0 && !selected.is_system && (
                <p className="meta" style={{ marginTop: 8 }}>A role can only be deleted once nobody holds it</p>
              )}
            </div>
          )}
        </div>
      )}

      {form && (
        <RoleFormModal
          key={form.role?.id ?? `new-${form.level ?? 'bottom'}`}
          mode={form.mode}
          role={form.role}
          initialLevel={form.level}
          below={below}
          onClose={() => setForm(null)}
          onSaved={(msg, saved) => { toast(msg); setForm(null); if (saved?.id) setSelectedId(saved.id); }}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        title={`Delete role “${toDelete?.name ?? ''}”?`}
        confirmLabel="Delete role"
        danger
        busy={del.isPending}
        error={del.error}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      >
        <p>Roles ranked below it each move up one level. This can't be undone</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={!!toRevoke}
        title={`Remove “${toRevoke?.perm.description ?? ''}”?`}
        confirmLabel="Remove permission"
        danger
        busy={setPerm.isPending}
        error={setPerm.error}
        onConfirm={confirmRevoke}
        onClose={() => setToRevoke(null)}
      >
        <p>
          Everyone with the {toRevoke?.role.name} role
          {toRevoke?.role.users_count ? ` (${toRevoke.role.users_count} ${toRevoke.role.users_count === 1 ? 'person' : 'people'})` : ''} loses
          it right away. You can add it back later
        </p>
      </ConfirmDialog>
    </>
  );
}

function RoleFormModal({ mode, role, initialLevel, below, onClose, onSaved }) {
  const create = useCreateRole();
  const update = useUpdateRole();
  const mutation = mode === 'create' ? create : update;
  const errs = fieldErrors(mutation.error);

  const [name, setName] = useState(role?.name ?? '');
  // '' = at the bottom (level left out); otherwise the level of the role to insert above
  const [level, setLevel] = useState(initialLevel ? String(initialLevel) : '');
  const [perms, setPerms] = useState(() => new Set(role?.permissions ?? []));
  const [nameErr, setNameErr] = useState(null);

  // Super Admin (level 1) can't be pushed down, so it's never an "insert above" choice
  const positions = below.filter((r) => r.level >= 2);

  function onSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return setNameErr('Enter a role name');
    const permissions = [...perms];
    if (mode === 'create') {
      create.mutate(
        { name: name.trim(), ...(level ? { level: Number(level) } : {}), permissions },
        { onSuccess: (r) => onSaved(`Role “${r.name}” was created`, r) },
      );
    } else {
      update.mutate(
        { id: role.id, name: name.trim(), permissions },
        { onSuccess: (r) => onSaved(`Role “${r.name}” was updated`, r) },
      );
    }
  }

  const generalError = mutation.error && !errs.name && !errs.level && !errs.permissions ? mutation.error : null;

  return (
    <Modal
      open
      title={mode === 'create' ? 'New role' : `Edit “${role.name}”`}
      subtitle={mode === 'create' ? 'Add a role to the ranking' : `Level ${role.level}`}
      onClose={mutation.isPending ? undefined : onClose}
      width={680}
      footer={
        <>
          <button className="btn" type="button" onClick={onClose} disabled={mutation.isPending}>Cancel</button>
          <Button className="pri" form="role-form" busy={mutation.isPending}>{mode === 'create' ? 'Create role' : 'Save changes'}</Button>
        </>
      }
    >
      <form id="role-form" onSubmit={onSubmit} noValidate className="mform">
        <ErrorBanner error={generalError} />
        <Field label="Role name" required error={nameErr || errs.name} htmlFor="rname">
          <input className="inp" id="rname" value={name} maxLength={100} placeholder="e.g. Team Leader" onChange={(e) => { setName(e.target.value); setNameErr(null); }} />
        </Field>

        {mode === 'create' && (
          <Field label="Insert above" error={errs.level} hint="The chosen role and every role below it move down one level" htmlFor="rlevel">
            <select className="sel" id="rlevel" style={{ width: '100%' }} value={level} onChange={(e) => setLevel(e.target.value)}>
              {positions.map((r) => <option key={r.id} value={r.level}>{r.name} (level {r.level})</option>)}
              <option value="">At the bottom</option>
            </select>
          </Field>
        )}

        <div className="fld">
          <label>Permissions <span className="meta">({perms.size} selected)</span></label>
          <PermissionPicker value={perms} onChange={setPerms} />
          {errs.permissions && <div className="err" style={{ display: 'block' }}>{errs.permissions}</div>}
        </div>
      </form>
    </Modal>
  );
}

/**
 * A role's permissions, one collapsible section per category (all closed at first).
 * Each header shows how many of the category's permissions the role has. Search opens the
 * sections that match. Editable roles get a checkbox per permission (onToggle(perm, on)).
 */
function PermissionAccordion({ held, editable, busy, note, onToggle }) {
  const { permissionCategories } = useAuth();
  const [open, setOpen] = useState(() => new Set());
  const [q, setQ] = useState('');
  const has = new Set(held);

  // The catalog, plus anything the role holds that isn't in it (grouped by prefix)
  const known = new Set(permissionCategories.flatMap((c) => c.permissions.map((p) => p.name)));
  const groups = [
    ...permissionCategories.map((c) => ({ key: c.key, label: c.label, items: c.permissions })),
    ...groupPermissions(held.filter((n) => !known.has(n)), []),
  ];

  const s = q.trim().toLowerCase();
  const shown = groups
    .map((g) => ({ ...g, items: s ? g.items.filter((p) => `${p.description} ${p.name} ${g.label}`.toLowerCase().includes(s)) : g.items }))
    .filter((g) => g.items.length);
  const allOpen = shown.length > 0 && shown.every((g) => open.has(g.key));

  function toggleGroup(key) {
    setOpen((o) => {
      const n = new Set(o);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });
  }

  return (
    <div className="pacc">
      <div className="pacc-bar">
        <h3>Permissions</h3>
        <button type="button" className="link" disabled={!shown.length} onClick={() => setOpen(allOpen ? new Set() : new Set(shown.map((g) => g.key)))}>
          {allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      {note && <p className="meta pacc-note">{note}</p>}
      <label className="search pacc-search">
        <Icon name="search" />
        <input className="inp" type="search" placeholder="Search permissions" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search permissions" />
      </label>

      {shown.length === 0 ? (
        <p className="meta" style={{ margin: '12px 0 0' }}>No permission matches “{q}”</p>
      ) : (
        <div className="pacc-list">
          {shown.map((g) => {
            const isOpen = !!s || open.has(g.key); // searching opens what matches
            const total = groups.find((x) => x.key === g.key).items;
            const count = total.filter((p) => has.has(p.name)).length;
            return (
              <section key={g.key} className={isOpen ? 'open' : undefined}>
                <button type="button" className="pacc-h" aria-expanded={isOpen} onClick={() => toggleGroup(g.key)}>
                  <Icon name="chevRight" size={16} />
                  <span className="lb">{g.label}</span>
                  <span className="meter" aria-hidden="true"><i style={{ width: `${(count / total.length) * 100}%` }} /></span>
                  <span className={`ct num${count === total.length ? ' full' : count === 0 ? ' none' : ''}`}>{count}/{total.length}</span>
                </button>
                {isOpen && (
                  <div className="pacc-rows">
                    {g.items.map((p) => {
                      const on = has.has(p.name);
                      return editable ? (
                        <label key={p.name} className={`prow${on ? ' on' : ''}`} title={p.name}>
                          <input type="checkbox" checked={on} disabled={busy} onChange={() => onToggle(p, !on)} />
                          <span className="ds">{p.description}</span>
                          <code>{p.name}</code>
                        </label>
                      ) : (
                        <div key={p.name} className={`prow ro${on ? ' on' : ''}`} title={p.name}>
                          <span className="mk" aria-label={on ? 'Allowed' : 'Not allowed'}>{on ? <Icon name="check" size={14} /> : <i />}</span>
                          <span className="ds">{p.description}</span>
                          <code>{p.name}</code>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
