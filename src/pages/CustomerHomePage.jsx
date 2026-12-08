import { useAuth } from '../auth/AuthContext';
import Icon from '../components/Icon';
import { Avatar } from '../components/ui';
import { formatDate, formatDateTime } from '../lib/format';

/** Customer ("master") home: GET /customer/me (MasterResource). */
export default function CustomerHomePage() {
  const { user, session } = useAuth();
  const fullName = [user.title, user.first_name, user.middle_name, user.last_name].filter(Boolean).join(' ') || user.email_id;
  const active = user.status === 1;

  const rows = [
    ['Customer ID', user.unique_id ?? '—'],
    ['Email', user.email_id ?? '—'],
    ['Mobile', user.mobile_number ?? '—'],
    ['Status', active ? 'Active' : 'Inactive'],
    ['Customer since', formatDate(user.created_at)],
    ['Session expires', session?.expiresAt ? formatDateTime(session.expiresAt) : 'Never'],
  ];

  return (
    <>
      <div className="card idcard">
        <Avatar name={fullName} />
        <div>
          <h2>Hello, {user.first_name || fullName} {active ? <span className="sdot up"><span>Active</span></span> : <span className="sdot off"><span>Inactive</span></span>}</h2>
          <div className="facts">
            {user.unique_id && <span><Icon name="id" />ID <b>{user.unique_id}</b></span>}
            {user.mobile_number && <span><Icon name="phone" />{user.mobile_number}</span>}
            {user.email_id && <span><Icon name="mail" />{user.email_id}</span>}
          </div>
        </div>
      </div>

      <div className="two-up">
        <div className="card panel">
          <div className="ch"><div><h3>Your details</h3><p>What your Fintrix advisor has on file</p></div></div>
          <dl className="dl">
            {rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
        </div>
        <div className="card panel">
          <div className="ch"><div><h3>Need to change something?</h3><p>Your advisor updates these details for you</p></div></div>
          <p className="lede">If your phone number or email has changed, tell your loan advisor on your next call so they can update your application.</p>
        </div>
      </div>
    </>
  );
}
