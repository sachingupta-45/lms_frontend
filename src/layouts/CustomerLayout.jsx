import { Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import Icon from '../components/Icon';
import { useTheme } from '../lib/useTheme';

/** Customer ("master") shell: a simple top bar, no sidebar. */
export default function CustomerLayout() {
  const { logout, isLoggingOut } = useAuth();
  const { theme, toggle } = useTheme();

  return (
    <div className="cust">
      <header className="top">
        <span className="wordmark"><span className="mark">FX</span>Fintrix</span>
        <span className="meta">Customer portal</span>
        <div className="grow" />
        <button className="icon" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <button className="btn" onClick={() => logout()} disabled={isLoggingOut}>
          <Icon name="logout" />{isLoggingOut ? 'Signing out' : 'Log out'}
        </button>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
