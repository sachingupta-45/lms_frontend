import { Link } from 'react-router';
import Icon from './Icon';

export default function NoAccess() {
  return (
    <div className="card state">
      <span className="si"><Icon name="lock" /></span>
      <h2>You don't have access to this page</h2>
      <p>Your role doesn't include the permission it needs. Ask your manager or a Super Admin if you should have it</p>
      <Link className="btn" to="/dashboard">Back to dashboard</Link>
    </div>
  );
}
