import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import Icon from './Icon';
import { Button } from './ui';

/**
 * Permissions grouped by category ("Users", "Leads", "Lead details", ...).
 *
 * The groups, their order and the descriptions come from GET /permissions
 * (backend: RolePermissionsSeeder::PERMISSIONS), so a permission added there
 * shows up here without any frontend change.
 *
 * A name the caller doesn't hold (so isn't in their catalog) still shows,
 * grouped by its prefix and labelled from its name.
 */

/** "lead_details" -> "Lead details", "feedback_history_view" -> "Feedback history view" */
const humanize = (s = '') => (s ? s[0].toUpperCase() + s.slice(1).replaceAll('_', ' ') : s);

/** -> [{ key, label, items: [{ name, description }] }] for the given names, in catalog order */
export function groupPermissions(names, categories) {
  const wanted = new Set(names);
  const groups = [];
  const seen = new Set();

  for (const c of categories) {
    const items = c.permissions.filter((p) => wanted.has(p.name));
    items.forEach((p) => seen.add(p.name));
    if (items.length) groups.push({ key: c.key, label: c.label, items });
  }

  // Names outside the caller's catalog: group by prefix
  for (const name of [...wanted].filter((n) => !seen.has(n)).sort()) {
    const dot = name.indexOf('.');
    const key = dot > 0 ? name.slice(0, dot) : name;
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, label: humanize(key), items: [] }));
    g.items.push({ name, description: humanize(dot > 0 ? name.slice(dot + 1) : name) });
  }

  return groups;
}

/**
 * A heading per category, a check per permission.
 * Read-only unless onRemove(name) is given: then each row gets a remove button.
 * disabled: true while a change is being saved (one change at a time).
 */
export function PermissionList({ names, showCode = true, empty = 'No permissions', onRemove, disabled }) {
  const { permissionCategories } = useAuth();
  const groups = groupPermissions(names ?? [], permissionCategories);

  if (!groups.length) return <p className="meta">{empty}</p>;

  return (
    <div className="perm-groups">
      {groups.map((g) => (
        <section key={g.key}>
          <h4>{g.label}</h4>
          <div className="perm-list">
            {g.items.map((p) => (
              <div key={p.name}>
                <Icon name="check" />{p.description}{showCode && <code>{p.name}</code>}
                {onRemove && (
                  <button type="button" className="rm" title="Remove" aria-label={`Remove “${p.description}”`}
                    disabled={disabled} onClick={() => onRemove(p)}>
                    <Icon name="x" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * "Add a permission" row: a dropdown of the caller's permissions (the only ones they may grant)
 * that the role doesn't have yet, grouped by category, and an Add button.
 * held: names the role already has; onAdd({ name, description })
 */
export function PermissionAdder({ held, onAdd, busy }) {
  const { permissionCategories } = useAuth();
  const [picked, setPicked] = useState('');
  const have = new Set(held ?? []);

  const groups = permissionCategories
    .map((c) => ({ ...c, permissions: c.permissions.filter((p) => !have.has(p.name)) }))
    .filter((c) => c.permissions.length);

  if (!groups.length) return <p className="meta" style={{ marginTop: 12 }}>This role already has every permission you can grant</p>;

  const all = groups.flatMap((c) => c.permissions);

  function submit() {
    const p = all.find((x) => x.name === picked);
    if (p) onAdd(p, () => setPicked(''));
  }

  return (
    <div className="perm-add">
      <select className="sel" value={picked} onChange={(e) => setPicked(e.target.value)} aria-label="Permission to add" disabled={busy}>
        <option value="">Add a permission…</option>
        {groups.map((c) => (
          <optgroup key={c.key} label={c.label}>
            {c.permissions.map((p) => <option key={p.name} value={p.name}>{p.description}</option>)}
          </optgroup>
        ))}
      </select>
      <Button type="button" className="pri" busy={busy} disabled={!picked} onClick={submit}>
        {!busy && <Icon name="plus" />}Add
      </Button>
    </div>
  );
}

/**
 * Checkboxes for the role form, grouped by category, with "Select all" per category.
 * Offers only the caller's own permissions (the only ones they may grant).
 * value: Set of names; onChange(nextSet)
 */
export function PermissionPicker({ value, onChange }) {
  const { permissionCategories } = useAuth();

  function toggle(name) {
    const next = new Set(value);
    next.has(name) ? next.delete(name) : next.add(name);
    onChange(next);
  }

  function toggleGroup(items, allOn) {
    const next = new Set(value);
    items.forEach((p) => (allOn ? next.delete(p.name) : next.add(p.name)));
    onChange(next);
  }

  return (
    <div className="perm-groups">
      {permissionCategories.map((c) => {
        const on = c.permissions.filter((p) => value.has(p.name)).length;
        const allOn = on === c.permissions.length;
        return (
          <section key={c.key}>
            <h4>
              {c.label} <span className="meta num">{on}/{c.permissions.length}</span>
              <button type="button" className="link" onClick={() => toggleGroup(c.permissions, allOn)}>
                {allOn ? 'Clear all' : 'Select all'}
              </button>
            </h4>
            <div className="perm-grid">
              {c.permissions.map((p) => (
                <label key={p.name} className={`perm${value.has(p.name) ? ' on' : ''}`} title={p.name}>
                  <input type="checkbox" checked={value.has(p.name)} onChange={() => toggle(p.name)} />
                  {p.description}
                </label>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
