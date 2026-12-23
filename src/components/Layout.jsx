import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { ConfirmProvider } from './common';

const NAV = [
  ['Dashboard', '/', 'bi-speedometer2', 'Dashboard'], ['Customers', '/Customers', 'bi-people', 'Customers'],
  ['Measurements', '/Measurements', 'bi-rulers', 'Measurements'], ['Designs', '/Designs', 'bi-palette', 'Design Cards'],
  ['Orders', '/Orders', 'bi-bag', 'Orders'], ['Production', '/Production', 'bi-scissors', 'Production'],
  ['FitFix', '/FitFix', 'bi-wrench-adjustable', 'FitFix'], ['Payments', '/Payments', 'bi-wallet2', 'Payments'],
  ['Alerts', '/Dashboard/Alerts', 'bi-bell', 'Alerts'], ['Reports', '/Reports', 'bi-bar-chart-line', 'Reports'],
];
const HIDDEN = { Tailor: ['Payments', 'Reports', 'Customers'], Receptionist: ['Production', 'Reports'] };

function Sidebar({ open, role }) {
  const path = useLocation().pathname.toLowerCase();
  const isActive = (key) => {
    if (key === 'Alerts') return path.startsWith('/dashboard/alerts');
    if (key === 'Dashboard') return path === '/' || path === '/dashboard' || path === '/dashboard/index';
    return path.split('/')[1] === key.toLowerCase();
  };
  return (
    <aside className={`sidebar${open ? ' open' : ''}`}>
      <Link className="brand" to="/">
        <span className="brand-mark"><i className="bi bi-scissors" /></span>
        <span><span className="brand-name">StitchFlow <em>Pro</em></span><small>Tailoring Management</small></span>
      </Link>
      <nav className="side-nav">
        {NAV.filter(([key]) => !HIDDEN[role]?.includes(key)).map(([key, to, icon, text]) => (
          <Link key={key} className={`nav-item${isActive(key) ? ' active' : ''}`} to={to}><i className={`bi ${icon}`} /><span>{text}</span></Link>
        ))}
      </nav>
      <div className="side-foot"><i className="bi bi-person-badge" /> Signed in as <strong>{role}</strong></div>
    </aside>
  );
}

function Navbar({ onToggle }) {
  const { user, setUser, alerts } = useStore();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(null);
  const ref = useRef(null);
  const list = alerts();
  const { pathname, search, key } = useLocation();

  useEffect(() => setMenu(null), [pathname, search, key]);
  useEffect(() => {
    const outside = (e) => !ref.current.contains(e.target) && setMenu(null);
    document.addEventListener('click', outside);
    return () => document.removeEventListener('click', outside);
  }, []);

  const toggle = (name) => setMenu((m) => (m === name ? null : name));
  const show = (name) => (menu === name ? ' show' : '');
  const submit = (e) => {
    e.preventDefault();
    navigate(`/Orders?q=${encodeURIComponent(e.target.q.value)}`);
    e.target.reset();
  };

  return (
    <header className="topbar no-print">
      <button className="btn btn-light icon-btn d-lg-none" type="button" onClick={onToggle}><i className="bi bi-list" /></button>
      <form className="top-search" onSubmit={submit}>
        <i className="bi bi-search" />
        <input type="text" name="q" className="form-control" placeholder="Search orders or customers..." />
      </form>
      <div className="ms-auto d-flex align-items-center gap-2" ref={ref}>
        <div className="dropdown">
          <button className="btn btn-light icon-btn position-relative" type="button" onClick={() => toggle('notif')}>
            <i className="bi bi-bell" />
            {list.length > 0 && <span className="notif-dot">{list.length}</span>}
          </button>
          <div className={`dropdown-menu dropdown-menu-end notif-menu${show('notif')}`} data-bs-popper="static">
            <div className="px-3 py-2 fw-semibold">Notifications</div>
            {list.slice(0, 5).map((a, i) => (
              <Link key={i} className="dropdown-item notif-item" to={a.to}>
                <span className={`badge text-bg-${a.level}`}>{a.category}</span>
                <div className="small">{a.message}</div>
              </Link>
            ))}
            <Link className="dropdown-item text-center small fw-semibold" to="/Dashboard/Alerts">View all alerts</Link>
          </div>
        </div>
        <div className="dropdown">
          <button className="btn user-btn" type="button" onClick={() => toggle('user')}>
            <span className="avatar">{user.name.charAt(0)}</span>{' '}
            <span className="d-none d-md-block text-start lh-sm"><span className="d-block fw-semibold small">{user.name}</span><small className="text-muted">{user.role}</small></span>{' '}
            <i className="bi bi-chevron-down small" />
          </button>
          <ul className={`dropdown-menu dropdown-menu-end${show('user')}`} data-bs-popper="static">
            <li><Link className="dropdown-item" to="/"><i className="bi bi-speedometer2 me-2" />Dashboard</Link></li>
            <li><hr className="dropdown-divider" /></li>
            <li><button type="button" className="dropdown-item text-danger" onClick={() => setUser(null)}><i className="bi bi-box-arrow-right me-2" />Logout</button></li>
          </ul>
        </div>
      </div>
    </header>
  );
}

function Flash({ type, icon, text }) {
  const [open, setOpen] = useState(true);
  if (!text || !open) return null;
  return (
    <div className={`alert alert-${type} alert-dismissible fade show no-print`}>
      <i className={`bi ${icon} me-2`} />{text}
      <button type="button" className="btn-close" onClick={() => setOpen(false)} />
    </div>
  );
}

export default function Layout() {
  const { user } = useStore();
  const location = useLocation();
  const [sideOpen, setSideOpen] = useState(false);
  useEffect(() => { setSideOpen(false); window.scrollTo(0, 0); }, [location.key]);
  if (!user) return <Navigate to="/Account/Login" replace />;
  return (
    <ConfirmProvider>
      <div className="app-shell">
        <Sidebar open={sideOpen} role={user.role} />
        <div className="app-main">
          <Navbar onToggle={() => setSideOpen((o) => !o)} />
          {/* keyed so each visit starts fresh, like a full page load */}
          <main className="content" key={location.key}>
            <Flash type="success" icon="bi-check-circle" text={location.state?.success} />
            <Flash type="danger" icon="bi-exclamation-triangle" text={location.state?.error} />
            <Outlet />
          </main>
          <footer className="app-footer no-print">&copy; {new Date().getFullYear()} StitchFlow Pro &middot; Built by Hamza Rafiq &amp; Aysha Iftikhar &middot; ASP.NET Core MVC</footer>
        </div>
      </div>
      <div className={`sidebar-backdrop${sideOpen ? ' show' : ''}`} onClick={() => setSideOpen(false)} />
    </ConfirmProvider>
  );
}
