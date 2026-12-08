import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { HOME, useAuth } from '../auth/AuthContext';
import Icon from '../components/Icon';
import { errorMessage, fieldErrors } from '../lib/errors';

import arrowRight from '../assets/login/arrow-right.svg';
import bolt from '../assets/login/bolt.svg';
import checkSmall from '../assets/login/check-small.svg';
import endCall from '../assets/login/end-call.svg';
import eye from '../assets/login/eye.svg';
import headset from '../assets/login/headset.svg';
import liveDot from '../assets/login/live-dot.svg';
import lock from '../assets/login/lock.svg';
import mic from '../assets/login/mic.svg';
import notes from '../assets/login/notes.svg';
import pillCheck from '../assets/login/pill-check.svg';
import ring1 from '../assets/login/pulse-ring-1.png';
import ring2 from '../assets/login/pulse-ring-2.svg';
import ring3 from '../assets/login/pulse-ring-3.svg';
import recDot from '../assets/login/rec-dot.svg';
import shield from '../assets/login/shield.svg';
import target from '../assets/login/target.svg';
import trendUp from '../assets/login/trend-up.svg';
import userIcon from '../assets/login/user.svg';

/**
 * Sign-in page, from the Figma frame "Fintrix CRM – Login" (node 4:5).
 * Staff sign in at POST /api/v1/login; customers switch to POST /api/v1/customer/login.
 */
const WAVE = [8, 14, 22, 30, 18, 36, 26, 12, 20, 34, 40, 24, 16, 28, 38, 22, 10, 18, 30, 26, 14, 8, 16, 24, 12, 6];

const COPY = {
  user: {
    title: 'Sign in to your account',
    lede: 'Enter your username and password to start your shift',
    switchText: 'Signing in as a customer?',
    switchCta: 'Use the customer portal',
    // Case doesn't matter: the backend lowercases usernames
    field: { key: 'username', label: 'Username', type: 'text', placeholder: 'e.g. priya.sharma' },
  },
  master: {
    title: 'Sign in to track your loan',
    lede: 'Enter the email and password you registered with',
    switchText: 'Work at Fintrix?',
    switchCta: 'Staff sign-in',
    field: { key: 'email', label: 'Email', type: 'email', placeholder: 'name@example.com' },
  },
};

/** GET /up (Laravel health route) -> 'ok' | 'down' | 'checking' */
function useApiStatus() {
  const [status, setStatus] = useState('checking');
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/up', { signal: ctrl.signal })
      .then((r) => setStatus(r.ok ? 'ok' : 'down'))
      .catch((e) => e.name !== 'AbortError' && setStatus('down'));
    return () => ctrl.abort();
  }, []);
  return status;
}

/**
 * The call illustration is laid out at 648×360. Scale it (CSS zoom via --s) so it always
 * fits the panel's width, and on desktop also the window height, instead of hiding parts.
 */
const ART_W = 648;
const ART_H = 360;
function useFitArt(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = el.parentElement;
    const fit = () => {
      const cs = getComputedStyle(box);
      const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      let s = Math.min(1, avail / ART_W);
      if (window.innerWidth > 960) s = Math.min(s, Math.max(0.45, (window.innerHeight - 480) / ART_H));
      el.style.setProperty('--s', s.toFixed(3));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, [ref]);
}

export default function LoginPage() {
  const artRef = useRef(null);
  useFitArt(artRef);
  const { login, loginState } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const apiStatus = useApiStatus();

  const [type, setType] = useState('user');
  // Staff sign in with a username, customers with an email
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPwd, setShowPwd] = useState(false);
  const [touched, setTouched] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const copy = COPY[type];
  const field = copy.field;
  const busy = loginState.isPending;
  const serverFields = fieldErrors(loginState.error);
  const loginErr = touched && !identifier.trim() ? `Enter your ${field.label.toLowerCase()}` : null;
  const pwdErr = touched && !password ? 'Enter your password' : serverFields.password;
  // "These credentials do not match our records." comes back on errors.username (staff) / errors.email (customer)
  const formErr = loginState.error ? serverFields[field.key] || errorMessage(loginState.error) : null;

  async function onSubmit(e) {
    e.preventDefault();
    setTouched(true);
    if (!identifier.trim() || !password) return;
    try {
      await login({ type, [field.key]: identifier.trim(), password, remember });
      const from = location.state?.from?.pathname;
      const ok = from && (type === 'master' ? from.startsWith('/customer') : !from.startsWith('/customer'));
      navigate(ok ? from : HOME[type], { replace: true });
    } catch {
      setPassword('');
    }
  }

  function switchType() {
    setType((t) => (t === 'user' ? 'master' : 'user'));
    setIdentifier(''); // a username isn't an email, and vice versa
    loginState.reset();
    setTouched(false);
  }

  return (
    <div className="lg">
      <div className="lg-card">
        {/* Brand panel: the live call is this screen's one rich moment */}
        <section className="lg-panel" aria-hidden="true">
          <div className="lg-top">
            <span className="lg-badge"><img src={liveDot} alt="" />Fintrix agent portal</span>
            <span className="lg-ver">v2.0.4</span>
          </div>

          <div className="lg-head">
            <h1>Welcome back<span>Ready for a great day?</span></h1>
            <p>Every call helps a customer get closer to their loan. Log in to view your leads, dial in one click and hit your daily target</p>
          </div>

          <div className="lg-art" ref={artRef}>
            <img className="ring r1" src={ring1} alt="" width="480" height="297.6" />
            <img className="ring r2" src={ring2} alt="" />
            <img className="ring r3" src={ring3} alt="" />

            <div className="callcard">
              <div className="caller">
                <span className="cav">RK</span>
                <span><b>Rahul Kumar</b><small>Personal loan · Hot lead</small></span>
                <span className="timer"><img src={recDot} alt="" />02:14</span>
              </div>
              <div className="wave">
                {WAVE.map((h, i) => (
                  <i key={i} style={{ height: h, animationDelay: `${(i % 7) * -0.23}s` }} />
                ))}
              </div>
              <div className="ctrls">
                <span><img src={mic} alt="" /></span>
                <span className="end"><img src={endCall} alt="" /></span>
                <span><img src={notes} alt="" /></span>
              </div>
            </div>

            <div className="float target">
              <div className="fh"><i><img src={target} alt="" /></i>Today's target</div>
              <div className="fig"><b>42</b><small>/ 60 calls</small></div>
              <div className="bar"><i /></div>
            </div>
            <div className="float appr">
              <i><img src={trendUp} alt="" /></i>
              <span><b>+3 approvals</b><small>₹18.4L disbursed today</small></span>
            </div>
            <div className="float dial">
              <i><img src={bolt} alt="" /></i>Next call in 0:08
            </div>
          </div>

          <div className="lg-bottom">
            <div className="pills">
              <span><i><img src={pillCheck} alt="" /></i>1-click calling</span>
              <span><i><img src={pillCheck} alt="" /></i>Lead tracking</span>
              <span><i><img src={pillCheck} alt="" /></i>Live targets and incentives</span>
            </div>
            <div className="lg-foot">
              <span><img src={shield} alt="" />Secure agent sign-in</span>
              <b>Fintrix CRM</b>
            </div>
          </div>
        </section>

        {/* Form side */}
        <section className="lg-side">
          <span className={`lg-status ${apiStatus}`} role="status">
            <i />
            {apiStatus === 'ok' ? 'All systems operational' : apiStatus === 'down' ? 'Server unreachable' : 'Checking server'}
          </span>

          <form className="lg-form enter" onSubmit={onSubmit} noValidate>
            <div className="lg-logo">
              <span className="mark">FX</span>
              <span><b>Fintrix</b><small>{type === 'user' ? 'Sales CRM' : 'Customer portal'}</small></span>
            </div>

            <div className="lg-title">
              <h2>{copy.title}</h2>
              <p>{copy.lede}</p>
            </div>

            <div className="lg-fields">
              {formErr && <div className="banner bad" role="alert"><Icon name="alert" /><span>{formErr}</span></div>}

              <div className={`lf${loginErr ? ' bad' : ''}`}>
                <div className="lf-row"><label htmlFor="login-id">{field.label}</label></div>
                <div className="lbox">
                  <img src={userIcon} alt="" />
                  <input id="login-id" type={field.type} autoComplete="username" placeholder={field.placeholder}
                    autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    value={identifier} onChange={(e) => setIdentifier(e.target.value)} aria-invalid={!!loginErr} autoFocus />
                </div>
                {loginErr && <div className="err">{loginErr}</div>}
              </div>

              <div className={`lf${pwdErr ? ' bad' : ''}`}>
                <div className="lf-row">
                  <label htmlFor="pwd">Password</label>
                  <button type="button" className="link" onClick={() => setForgotOpen((o) => !o)} aria-expanded={forgotOpen}>Forgot password?</button>
                </div>
                <div className="lbox">
                  <img src={lock} alt="" />
                  <input id="pwd" type={showPwd ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password"
                    value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!pwdErr} />
                  <button type="button" className="eye" onClick={() => setShowPwd((s) => !s)} aria-label={showPwd ? 'Hide password' : 'Show password'}>
                    {showPwd ? <Icon name="eyeOff" /> : <img src={eye} alt="" />}
                  </button>
                </div>
                {pwdErr && <div className="err">{pwdErr}</div>}
                {forgotOpen && (
                  <p className="lf-note">
                    {type === 'user' ? 'Your Team Leader or IT Support can reset it for you' : 'Your loan advisor can reset it for you'}
                  </p>
                )}
              </div>

              <div className="lg-opts">
                <label className="ckb" style={{ '--ck': `url(${checkSmall})` }}>
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  Keep me signed in
                </label>
              </div>
            </div>

            <div className="lg-actions">
              <button className="lg-btn" disabled={busy}>
                {busy ? <><span className="spin" />Signing in</> : <>Login<img src={arrowRight} alt="" /></>}
              </button>
              <div className="lg-help">
                <i><img src={headset} alt="" /></i>
                <span>Need help logging in? Contact your <b>Team Leader</b> or <b>IT Support</b></span>
              </div>
              <p className="lg-switch">
                {copy.switchText} <button type="button" className="link" onClick={switchType}>{copy.switchCta}</button>
              </p>
            </div>
          </form>
        </section>
      </div>
      <p className="lg-legal">© 2026 Fintrix Finserv</p>
    </div>
  );
}
