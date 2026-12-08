import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import FintrixLogo from '../components/FintrixLogo';
import Icon from '../components/Icon';
import { Avatar } from '../components/ui';
import { useWholeTeam } from '../api/users';
import { useTheme } from '../lib/useTheme';

/**
 * Staff shell: FINTRIX logo on top, navy sidebar with collapsible groups (sub tabs), a top bar
 * with search and log out, and a breadcrumb as the first line of every page. The sidebar and the
 * breadcrumbs both come from NAV below,
 * so a page's place in the menu and its breadcrumb always match.
 * Each link only shows when the user holds the permission its page needs (perm).
 */
const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard', perm: 'dashboard.view' },
  {
    key: 'leads', label: 'My Team Leads', icon: 'users',
    children: [
      { to: '/leads/personal-loan', label: 'Personal Loan', perm: 'leads.view' },
      { to: '/leads/appointments', label: 'Appointment Leads', perm: 'leads.view' },
    ],
  },
  {
    key: 'perf', label: 'My Team Performance', icon: 'pie',
    children: [
      { to: '/performance/agents', label: 'Agent Performance', perm: 'performance.view' },
      { to: '/performance/summary', label: 'Team Summary', perm: 'performance.view' },
    ],
  },
  {
    key: 'admin', label: 'Administration', icon: 'shield',
    children: [
      { to: '/admin/dashboard', label: 'Admin Dashboard', perm: 'dashboard.view' },
      { to: '/team', end: true, label: 'Team', perm: 'users.view' },
      { to: '/team/new', label: 'Add User', perm: 'users.create', under: '/team' },
      { to: '/team/move', label: 'Move Users', perm: 'users.move', under: '/team' },
      { to: '/roles', label: 'Roles & Permissions' },
    ],
  },
];

// Pages that aren't in the menu
const EXTRA_CRUMBS = { '/profile': [{ label: 'My Profile' }] };

/** Is the nav link `to` the current page? A person's page (/team/7) counts as Team */
const isOn = (to, pathname) => pathname === to || (to === '/team' && /^\/team\/\d+$/.test(pathname));

/** [{ label, to? }] after "Home" for the current path; the last one is the current page */
function crumbsFor(pathname, people) {
  const person = pathname.match(/^\/team\/(\d+)$/);
  if (person) {
    const u = people?.find((p) => p.id === Number(person[1]));
    return [{ label: 'Administration' }, { label: 'Team', to: '/team' }, { label: u?.username ?? 'Person' }];
  }
  if (EXTRA_CRUMBS[pathname]) return EXTRA_CRUMBS[pathname];
  const links = NAV.flatMap((item) => (item.children ?? [item]).map((c) => ({ ...c, group: item.children && item })));
  const page = links.find((l) => l.to === pathname);
  if (!page) return [];
  const parent = page.under && links.find((l) => l.to === page.under); // e.g. Add User sits under Team
  return [
    page.group && { label: page.group.label },
    parent && { label: parent.label, to: parent.to },
    { label: page.label },
  ].filter(Boolean);
}

/**
 * Top-bar search. There's no global search API, so it searches what the app can actually reach:
 * the pages this user may open, and (by permission) leads and team members, which open the
 * Leads / Team page with the text already in their own search (?q=).
 * "/" focuses it; arrow keys + Enter pick a result; Escape closes.
 */
function GlobalSearch({ pages, can }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
      if (e.key === '/' && !typing) { e.preventDefault(); inputRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const term = q.trim();
  const results = term ? [
    ...pages.filter((p) => p.label.toLowerCase().includes(term.toLowerCase()))
      .map((p) => ({ key: p.to, icon: 'chevRight', label: p.label, hint: 'Page', to: p.to })),
    can('leads.view') && { key: 'leads', icon: 'leads', label: `Leads matching “${term}”`, hint: 'Personal Loan', to: `/leads/personal-loan?q=${encodeURIComponent(term)}` },
    can('users.view') && { key: 'team', icon: 'users', label: `People matching “${term}”`, hint: 'Team', to: `/team?q=${encodeURIComponent(term)}` },
  ].filter(Boolean) : [];

  function go(r) {
    navigate(r.to);
    setQ('');
    setOpen(false);
    inputRef.current?.blur();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur(); }
    if (!results.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % results.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + results.length) % results.length); }
    if (e.key === 'Enter') { e.preventDefault(); go(results[active] ?? results[0]); }
  }

  const showList = open && term;
  return (
    <div className="gsearch">
      <Icon name="search" />
      <input ref={inputRef} className="inp" type="search" placeholder="Search" aria-label="Search pages, leads and people"
        role="combobox" aria-expanded={!!showList} aria-controls="gsearch-list" aria-autocomplete="list"
        value={q} onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)} onKeyDown={onKeyDown} />
      {!q && <kbd aria-hidden="true">/</kbd>}
      {showList && (
        <ul className="gsearch-list" id="gsearch-list" role="listbox">
          {results.length ? results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); go(r); }}>
              <Icon name={r.icon} />{r.label}<small>{r.hint}</small>
            </li>
          )) : <li className="none">Nothing found</li>}
        </ul>
      )}
    </div>
  );
}

export default function AppLayout() {
  const { user, can, logout, isLoggingOut, isSuperAdmin } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Groups start closed; the one holding the current page opens on its own (and can still be closed)
  const [openGroups, setOpenGroups] = useState(() => new Set());
  const menuRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e) => !menuRef.current?.contains(e.target) && setMenuOpen(false);
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  function toggleSidebar() {
    if (window.matchMedia('(max-width: 860px)').matches) setMobileOpen((o) => !o);
    else setCollapsed((c) => !c);
  }

  // Open the group of the page being shown (on load and on every navigation)
  useEffect(() => {
    const g = NAV.find((item) => item.children?.some((k) => isOn(k.to, location.pathname)));
    if (g) setOpenGroups((s) => (s.has(g.key) ? s : new Set(s).add(g.key)));
  }, [location.pathname]);

  function toggleGroup(key) {
    setOpenGroups((s) => {
      const n = new Set(s);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });
  }

  const allowed = (l) => !l.perm || can(l.perm);
  const people = useWholeTeam({ enabled: false }).data; // filled by the Team pages; read only for the crumb
  const crumbs = crumbsFor(location.pathname, people);
  const home = can('dashboard.view') ? '/dashboard' : '/profile';
  const cls = ({ isActive }) => (isActive ? 'on' : undefined);

  return (
    <div className={`app${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mopen' : ''}`}>
      <aside className="side">
        <Link to={home} className="side-brand" aria-label="Fintrix home"><FintrixLogo /></Link>

        <nav className="snav" aria-label="Main">
          {NAV.map((item) => {
            if (!item.children) {
              return allowed(item) && (
                <NavLink key={item.to} to={item.to} end={item.end} className={cls}>
                  <Icon name={item.icon} />{item.label}
                </NavLink>
              );
            }
            const kids = item.children.filter(allowed);
            if (!kids.length) return null;
            const active = kids.some((k) => isOn(k.to, location.pathname));
            const open = openGroups.has(item.key);
            return (
              <div key={item.key} className="sgroup">
                <button type="button" className={`sg-head${active ? ' has-on' : ''}`} aria-expanded={open}
                  onClick={() => toggleGroup(item.key)}>
                  <Icon name={item.icon} />{item.label}
                  <Icon name="chevDown" className="sg-chev" />
                </button>
                {open && (
                  <div className="sg-kids">
                    {kids.map((k) => (
                      <NavLink key={k.to} to={k.to} end={k.end} className={isOn(k.to, location.pathname) ? 'on' : cls}>{k.label}</NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="me-wrap" ref={menuRef}>
          <div className={`menu${menuOpen ? ' show' : ''}`} role="menu">
            <Link to="/profile" role="menuitem"><Icon name="user" />My profile</Link>
            <button type="button" role="menuitem" onClick={toggle}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />{theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            <button type="button" role="menuitem" onClick={() => logout()} disabled={isLoggingOut}>
              <Icon name="logout" />{isLoggingOut ? 'Signing out' : 'Log out'}
            </button>
          </div>
          <button className="me" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen((o) => !o)}>
            <Avatar className="av" name={user.username} src={user.profile_picture_url} />
            <span style={{ minWidth: 0 }}><b>{user.username}</b><small>{user.role?.name ?? 'No role'}</small></span>
            <Icon name="chevUpDown" className="chev2" />
          </button>
        </div>
      </aside>

      {/* Round « / » handle on the sidebar's edge (desktop) */}
      <button type="button" className="side-edge" onClick={toggleSidebar}
        aria-label={collapsed ? 'Show menu' : 'Hide menu'} title={collapsed ? 'Show menu' : 'Hide menu'}>
        <Icon name="chevsLeft" />
      </button>
      {mobileOpen && <div className="scrim show side-scrim" onClick={() => setMobileOpen(false)} />}

      <div className="main-col">
        <header className="top">
          <button className="icon mob-only" onClick={toggleSidebar} aria-label="Open menu"><Icon name="sidebar" /></button>
          <GlobalSearch pages={NAV.flatMap((i) => i.children ?? [i]).filter(allowed)} can={can} />
          <div className="top-r">
            {isSuperAdmin && <span className="chip"><Icon name="shield" />Super Admin</span>}
            <button className="icon" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <button className="btn" onClick={() => logout()} disabled={isLoggingOut}>
              <Icon name="logout" /><span>{isLoggingOut ? 'Signing out' : 'Log out'}</span>
            </button>
          </div>
        </header>
        <main>
          <nav className="pcrumbs" aria-label="Breadcrumb">
            <ol>
              <li>{crumbs.length ? <Link to={home}><Icon name="home" />Home</Link> : <span aria-current="page"><Icon name="home" />Home</span>}</li>
              {crumbs.map((c, i) => (
                <li key={c.label}>
                  <span className="sep" aria-hidden="true">/</span>
                  {i === crumbs.length - 1 ? <span aria-current="page">{c.label}</span>
                    : c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
          <Outlet />
        </main>
        <footer className="foot">© 2026 Fintrix Finserv</footer>
      </div>
    </div>
  );
}
