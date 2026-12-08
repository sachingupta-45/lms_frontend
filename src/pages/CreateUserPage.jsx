import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { useCreateUser, useWholeTeam } from '../api/users';
import { useRoles } from '../api/roles';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { Avatar, Button, ErrorBanner, Field, PageHeader } from '../components/ui';
import { PermissionList } from '../components/Permissions';
import { fieldErrors } from '../lib/errors';

/**
 * POST /users {username, email, mobile_number, password, password_confirmation, role_id, parent_id}
 * Role options: GET /roles (roles below mine). Manager options: me + my active team (GET /users),
 * limited to people whose role is above the chosen role (the backend's manager rule).
 */
const EMPTY = { username: '', email: '', mobile_number: '', password: '', password_confirmation: '', role_id: '', parent_id: '' };

// Mirrors the backend rules; uniqueness is only checked server-side
const USERNAME_RE = /^[a-z0-9._-]{3,50}$/;
const MOBILE_RE = /^\d{10,15}$/;

function passwordProblems(p) {
  const out = [];
  if (p.length < 8) out.push('8+ characters');
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) out.push('upper and lower case');
  if (!/\d/.test(p)) out.push('a number');
  return out;
}

export default function CreateUserPage() {
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const roles = useRoles();
  const team = useWholeTeam();
  const create = useCreateUser();

  const [form, setForm] = useState(EMPTY);
  const [showPwd, setShowPwd] = useState(false);
  const [localErr, setLocalErr] = useState({});
  const serverErr = fieldErrors(create.error);
  const err = { ...serverErr, ...localErr };

  const role = roles.data?.find((r) => String(r.id) === form.role_id);
  const manager = [me, ...(team.data ?? [])].find((p) => String(p.id) === form.parent_id);

  // Possible managers: me + active team members, above the chosen role
  const managers = useMemo(() => {
    const people = [me, ...(team.data ?? []).filter((u) => u.is_active)];
    return people.filter((p) => p.role && (!role || p.role.level < role.level));
  }, [me, team.data, role]);

  function set(field, value) {
    setForm((f) => {
      const next = { ...f, [field]: value };
      // If the chosen manager is no longer above the new role, clear it
      if (field === 'role_id') {
        const r = roles.data?.find((x) => String(x.id) === value);
        const mgr = [me, ...(team.data ?? [])].find((p) => String(p.id) === f.parent_id);
        if (r && mgr && !(mgr.role && mgr.role.level < r.level)) next.parent_id = '';
      }
      return next;
    });
    setLocalErr((e) => ({ ...e, [field]: undefined }));
  }

  function validate() {
    const e = {};
    const username = form.username.trim();
    if (!username) e.username = 'Enter a username';
    else if (username.length < 3 || username.length > 50) e.username = 'Use 3 to 50 characters';
    else if (!USERNAME_RE.test(username)) e.username = 'Use only letters, numbers, dots, underscores and hyphens';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email';
    if (!MOBILE_RE.test(form.mobile_number)) e.mobile_number = 'Enter 10 to 15 digits';
    const probs = passwordProblems(form.password);
    if (probs.length) e.password = `Password needs ${probs.join(', ')}`;
    if (form.password !== form.password_confirmation) e.password_confirmation = 'Passwords do not match';
    if (!form.role_id) e.role_id = 'Choose a role';
    if (!form.parent_id) e.parent_id = 'Choose a manager';
    setLocalErr(e);
    return Object.keys(e).length === 0;
  }

  function onSubmit(e) {
    e.preventDefault();
    create.reset();
    if (!validate()) return;
    create.mutate(
      { ...form, username: form.username.trim(), email: form.email.trim().toLowerCase(), role_id: Number(form.role_id), parent_id: Number(form.parent_id) },
      {
        onSuccess: (u) => {
          toast(`${u.username} was added as ${u.role?.name ?? 'a user'}`);
          navigate('/team');
        },
      },
    );
  }

  const noRoles = roles.isSuccess && roles.data.length === 0;
  const formLevelError = create.error && Object.keys(serverErr).length === 0 ? create.error : null;

  return (
    <>
      <PageHeader title="Add user" lede="Create a staff login inside your team">
        <Link className="btn" to="/team">Cancel</Link>
      </PageHeader>

      {noRoles && (
        <div className="banner warn"><Icon name="alert" /><span>There are no roles below yours yet, so you can't add anyone. A Super Admin has to create them first</span></div>
      )}
      <ErrorBanner error={roles.error || team.error} />
      <ErrorBanner error={formLevelError} />

      <div className="split">
      <form className="card form" onSubmit={onSubmit} noValidate>
        <div className="fsec">
          <h3>Account</h3>
          <p>They sign in with this username and password</p>
          <div className="fgrid g2">
            <Field label="Username" required error={err.username} hint="3–50 characters: a–z, 0–9, dot, underscore, hyphen" htmlFor="username">
              <input className="inp" id="username" value={form.username} placeholder="e.g. priya.sharma"
                onChange={(e) => set('username', e.target.value.toLowerCase())} maxLength={50}
                autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </Field>
            <Field label="Work email" required error={err.email} htmlFor="email">
              <input className="inp" id="email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} maxLength={255} autoComplete="off" />
            </Field>
            <Field label="Mobile number" required error={err.mobile_number} hint="10–15 digits, no spaces or +" htmlFor="mobile_number">
              <input className="inp" id="mobile_number" type="tel" inputMode="numeric" value={form.mobile_number} placeholder="9876543210"
                onChange={(e) => set('mobile_number', e.target.value.replace(/\D/g, ''))} maxLength={15} autoComplete="off" />
            </Field>
            <Field label="Password" required error={err.password} hint="8+ characters with upper and lower case and a number" htmlFor="password">
              <div className="iw pw">
                <input className="inp" id="password" type={showPwd ? 'text' : 'password'} value={form.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" />
                <button type="button" className="eye" onClick={() => setShowPwd((s) => !s)} aria-label={showPwd ? 'Hide password' : 'Show password'}><Icon name={showPwd ? 'eyeOff' : 'eye'} /></button>
              </div>
            </Field>
            <Field label="Confirm password" required error={err.password_confirmation} htmlFor="password_confirmation">
              <input className="inp" id="password_confirmation" type={showPwd ? 'text' : 'password'} value={form.password_confirmation} onChange={(e) => set('password_confirmation', e.target.value)} autoComplete="new-password" />
            </Field>
          </div>
        </div>

        <div className="fsec">
          <h3>Place in the hierarchy</h3>
          <p>Their manager must hold a role above theirs</p>
          <div className="fgrid g2">
            <Field label="Role" required error={err.role_id} hint="Roles below your own" htmlFor="role_id">
              <select className="sel" id="role_id" value={form.role_id} onChange={(e) => set('role_id', e.target.value)} disabled={roles.isPending || noRoles}>
                <option value="">{roles.isPending ? 'Loading roles…' : 'Choose a role'}</option>
                {roles.data?.map((r) => (
                  <option key={r.id} value={r.id}>{r.name} (level {r.level})</option>
                ))}
              </select>
            </Field>
            <Field label="Reports to" required error={err.parent_id} hint={role ? `People above ${role.name}` : 'You or someone in your team'} htmlFor="parent_id">
              <select className="sel" id="parent_id" value={form.parent_id} onChange={(e) => set('parent_id', e.target.value)} disabled={team.isPending}>
                <option value="">{team.isPending ? 'Loading team…' : 'Choose a manager'}</option>
                {managers.map((p) => (
                  <option key={p.id} value={p.id}>{p.id === me.id ? `${p.username} (you)` : p.username} · {p.role?.name}</option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="factions">
          <Link className="btn" to="/team">Cancel</Link>
          <Button className="pri" busy={create.isPending} disabled={noRoles}>
            {!create.isPending && <Icon name="userPlus" />}Create user
          </Button>
        </div>
      </form>

      <aside className="card panel sticky">
        <div className="ch"><div><h3>Where they will sit</h3><p>Updates as you fill in the form</p></div></div>
        <div className="placement">
          <div className="pl">
            {manager ? <Avatar name={manager.username} src={manager.profile_picture_url} /> : <span className="ava" style={{ "--h": "#64748b" }}>?</span>}
            <span><b>{manager ? manager.username : "Manager not chosen"}</b><small>{manager?.role?.name ?? "Reports to"}</small></span>
          </div>
          <div className="ln" />
          <div className="pl new">
            <Avatar name={form.username || "New user"} />
            <span><b>{form.username.trim() || "New user"}</b><small>{role ? `${role.name} · level ${role.level}` : "Role not chosen"}</small></span>
          </div>
        </div>
        {role && (
          <>
            <h4 style={{ fontSize: 13, fontWeight: 500, margin: "20px 0 4px" }}>What {role.name} can do</h4>
            <PermissionList names={role.permissions} showCode={false} empty="This role has no permissions" />
          </>
        )}
      </aside>
      </div>
    </>
  );
}
