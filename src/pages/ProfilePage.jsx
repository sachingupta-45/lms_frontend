import { useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useChangePassword, useMyChain, useUpdateProfilePicture } from '../api/users';
import ChainList from '../components/ChainList';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { Avatar, Button, ErrorBanner, Field, PageHeader } from '../components/ui';
import { errorMessage, fieldErrors } from '../lib/errors';
import { formatDate, formatDateTime } from '../lib/format';

/**
 * GET /me + GET /me/chain, plus the caller's own changes (no permission needed):
 *   POST  /profile/update/profile-picture  (multipart "profile_pic")
 *   PATCH /profile/change-password         {current_password, password, password_confirmation}
 */

// Same limits as the backend's config/validation.php (profile_picture); the server checks them again
const PICTURE_TYPES = ['image/jpeg', 'image/png'];
const PICTURE_MAX_MB = 2;

export default function ProfilePage() {
  const { user, session, logout, isLoggingOut } = useAuth();
  const chain = useMyChain();

  const rows = [
    ['Username', user.username],
    ['Email', user.email],
    ['Mobile', user.mobile_number ?? 'Not set'],
    ['Role', user.role ? `${user.role.name} (level ${user.role.level})` : 'No role'],
    ['Status', user.is_active ? 'Active' : 'Inactive'],
    ['Email verified', user.email_verified_at ? formatDate(user.email_verified_at) : 'Not verified'],
    ['Member since', formatDate(user.created_at)],
    ['Session expires', session?.expiresAt ? formatDateTime(session.expiresAt) : 'Never'],
  ];

  return (
    <>
      <PageHeader title="My profile" lede="Your account details, photo, password and reporting line">
        <button className="btn danger" onClick={() => logout()} disabled={isLoggingOut}><Icon name="logout" />Log out</button>
      </PageHeader>
      <div className="two-up">
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card panel">
            <ProfilePicture user={user} />
            <dl className="dl">
              {rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
            </dl>
          </div>
          <ChangePasswordCard />
        </div>
        <div className="card panel">
          <div className="ch"><div><h3>Reporting line</h3><p>Your managers, nearest first</p></div></div>
          <ChainList person={{ ...user, isMe: true }} query={chain} />
        </div>
      </div>
    </>
  );
}

function ProfilePicture({ user }) {
  const upload = useUpdateProfilePicture();
  const toast = useToast();
  const input = useRef(null);
  const [localErr, setLocalErr] = useState(null);

  function onPick(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // picking the same file again should still fire onChange
    if (!file) return;
    upload.reset();
    if (!PICTURE_TYPES.includes(file.type)) return setLocalErr('Choose a JPG or PNG image');
    if (file.size > PICTURE_MAX_MB * 1024 * 1024) return setLocalErr(`The image must be ${PICTURE_MAX_MB} MB or smaller`);
    setLocalErr(null);
    upload.mutate(file, { onSuccess: () => toast('Profile picture updated') });
  }

  const err = localErr || fieldErrors(upload.error).profile_pic || (upload.error && errorMessage(upload.error));

  return (
    <div style={{ marginBottom: 20 }}>
      <div className="pfp">
        <Avatar name={user.username} src={user.profile_picture_url} size={64} />
        <div className="who">
          <div><b>{user.username}</b><small>{user.role?.name}</small></div>
          <div className="pfp-act">
            <Button type="button" busy={upload.isPending} onClick={() => input.current?.click()}>
              {!upload.isPending && <Icon name="user" />}{user.profile_picture_url ? 'Change photo' : 'Add photo'}
            </Button>
          </div>
        </div>
        <input ref={input} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" hidden onChange={onPick} />
      </div>
      {err ? <div className="err" role="alert" style={{ display: 'block' }}>{err}</div>
        : <p className="hint" style={{ margin: 0 }}>JPG or PNG, up to {PICTURE_MAX_MB} MB</p>}
    </div>
  );
}

const EMPTY_PWD = { current_password: '', password: '', password_confirmation: '' };

/** Same rules as Password::defaults() on the backend (config/validation.php: password) */
function passwordProblems(p) {
  const out = [];
  if (p.length < 8) out.push('8+ characters');
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) out.push('upper and lower case');
  if (!/\d/.test(p)) out.push('a number');
  return out;
}

function ChangePasswordCard() {
  const change = useChangePassword();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_PWD);
  const [show, setShow] = useState(false);
  const [localErr, setLocalErr] = useState({});

  const serverErr = fieldErrors(change.error);
  const err = { ...serverErr, ...localErr };
  const generalError = change.error && Object.keys(serverErr).length === 0 ? change.error : null;

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setLocalErr((e) => ({ ...e, [field]: undefined }));
  }

  function onSubmit(e) {
    e.preventDefault();
    change.reset();
    const next = {};
    if (!form.current_password) next.current_password = 'Enter your current password';
    const probs = passwordProblems(form.password);
    if (probs.length) next.password = `Password needs ${probs.join(', ')}`;
    else if (form.password === form.current_password) next.password = 'The new password must be different from the current one';
    if (form.password !== form.password_confirmation) next.password_confirmation = 'Passwords do not match';
    setLocalErr(next);
    if (Object.keys(next).length) return;

    change.mutate(form, {
      onSuccess: () => {
        setForm(EMPTY_PWD);
        toast('Password changed. Your other sessions were signed out');
      },
    });
  }

  const type = show ? 'text' : 'password';

  return (
    <form className="card panel" onSubmit={onSubmit} noValidate>
      <div className="ch"><div><h3>Change password</h3><p>Signs you out everywhere else; this session stays signed in</p></div></div>
      <ErrorBanner error={generalError} />
      <div style={{ display: 'grid', gap: 12 }}>
        <Field label="Current password" required error={err.current_password} htmlFor="current_password">
          <div className="iw pw">
            <input className="inp" id="current_password" type={type} value={form.current_password} onChange={(e) => set('current_password', e.target.value)} autoComplete="current-password" />
            <button type="button" className="eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide passwords' : 'Show passwords'}><Icon name={show ? 'eyeOff' : 'eye'} /></button>
          </div>
        </Field>
        <Field label="New password" required error={err.password} hint="8+ characters with upper and lower case and a number" htmlFor="new_password">
          <input className="inp" id="new_password" type={type} value={form.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password" required error={err.password_confirmation} htmlFor="new_password_confirmation">
          <input className="inp" id="new_password_confirmation" type={type} value={form.password_confirmation} onChange={(e) => set('password_confirmation', e.target.value)} autoComplete="new-password" />
        </Field>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
        <Button className="pri" busy={change.isPending}>{!change.isPending && <Icon name="lock" />}Change password</Button>
      </div>
    </form>
  );
}
