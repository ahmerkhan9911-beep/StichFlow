import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { ConfirmProvider } from './common';

// Exact 3-role sidebar menus preserving original sidebar design & icons
const NAV_BY_ROLE = {
  Admin: [
    ['Dashboard', '/', 'bi-speedometer2', 'Dashboard'],
    ['Customers', '/Customers', 'bi-people', 'Customers'],
    ['Tailors', '/Tailors', 'bi-person-workspace', 'Tailors'],
    ['Designs', '/Designs', 'bi-palette', 'Designs'],
    ['Orders', '/Orders', 'bi-bag', 'Orders'],
    ['Measurements', '/Measurements', 'bi-rulers', 'Measurements'],
    ['Assign', '/Production/Assignment', 'bi-person-check', 'Tailor Assignment'],
    ['Production', '/Production', 'bi-scissors', 'Production Monitoring'],
    ['Payments', '/Payments', 'bi-wallet2', 'Payments'],
    ['Reports', '/Reports', 'bi-bar-chart-line', 'Reports'],
    ['Notifications', '/Notifications', 'bi-bell', 'Notifications'],
    ['Profile', '/Profile', 'bi-person-circle', 'Profile'],
  ],
  Tailor: [
    ['Dashboard', '/', 'bi-speedometer2', 'Dashboard'],
    ['Orders', '/Orders', 'bi-bag-check', 'Assigned Orders'],
    ['Customers', '/Customers', 'bi-people', 'Customer Details'],
    ['Measurements', '/Measurements', 'bi-rulers', 'Measurements'],
    ['Production', '/Production', 'bi-scissors', 'Production'],
    ['OrderStatus', '/Production/Status', 'bi-arrow-repeat', 'Order Status'],
    ['Notifications', '/Notifications', 'bi-bell', 'Notifications'],
    ['Profile', '/Profile', 'bi-person-circle', 'Profile'],
  ],
  Customer: [
    ['Dashboard', '/', 'bi-speedometer2', 'Dashboard'],
    ['Designs', '/Designs', 'bi-palette', 'Browse Designs'],
    ['Orders', '/Orders', 'bi-bag', 'My Orders'],
    ['Measurements', '/Measurements', 'bi-rulers', 'My Measurements'],
    ['Guide', '/Measurements/Guide', 'bi-book', 'Measurement Guide'],
    ['Tracking', '/Orders/Tracking', 'bi-geo-alt', 'Order Tracking'],
    ['Payments', '/Payments', 'bi-wallet2', 'Payments'],
    ['Invoices', '/Payments/Invoices', 'bi-receipt', 'Invoices'],
    ['Profile', '/Profile', 'bi-person-circle', 'Profile'],
  ],
};

function Sidebar({ open, role }) {
  const path = useLocation().pathname.toLowerCase();
  const items = NAV_BY_ROLE[role] || [];
  const isActive = (key, to) => {
    const t = to.toLowerCase();
    if (key === 'Dashboard') return path === '/' || path === '/dashboard' || path === '/dashboard/index';
    if (key === 'Guide') return path === '/measurements/guide';
    if (key === 'Measurements') return path === '/measurements' || (path.startsWith('/measurements/') && path !== '/measurements/guide');
    if (key === 'Tracking') return path === '/orders/tracking';
    if (key === 'Orders') return path === '/orders' || (path.startsWith('/orders/') && path !== '/orders/tracking');
    if (key === 'Invoices') return path === '/payments/invoices' || path.startsWith('/payments/invoice/');
    if (key === 'Payments') return path === '/payments' || path === '/payments/create';
    if (key === 'Assign') return path === '/production/assignment';
    if (key === 'OrderStatus') return path === '/production/status';
    if (key === 'Production') return path === '/production';
    return path === t || path.startsWith(t + '/');
  };
  return (
    <aside className={`sidebar${open ? ' open' : ''}`}>
      <Link className="brand" to="/">
        <span className="brand-mark"><i className="bi bi-scissors" /></span>
        <span><span className="brand-name">StitchFlow <em>Pro</em></span><small>Tailoring Management</small></span>
      </Link>
      <nav className="side-nav">
        {items.map(([key, to, icon, text]) => (
          <Link key={key} className={`nav-item${isActive(key, to) ? ' active' : ''}`} to={to}>
            <i className={`bi ${icon}`} /><span>{text}</span>
          </Link>
        ))}
      </nav>
      <div className="side-foot"><i className="bi bi-person-badge" /> Signed in as <strong>{role}</strong></div>
    </aside>
  );
}

function Navbar({ onToggle }) {
  const { user, logout, notifications, unreadCount, api, loadNotifications } = useStore();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(null);
  const ref = useRef(null);
  const { pathname, search, key } = useLocation();

  useEffect(() => setMenu(null), [pathname, search, key]);
  useEffect(() => {
    const outside = (e) => ref.current && !ref.current.contains(e.target) && setMenu(null);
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

  const openNotif = async (n) => {
    if (!n.isRead) {
      await api.markRead(n.id).catch(() => {});
      loadNotifications();
    }
    navigate(n.link || '/Notifications');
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
            {unreadCount > 0 && <span className="notif-dot">{unreadCount}</span>}
          </button>
          <div className={`dropdown-menu dropdown-menu-end notif-menu${show('notif')}`} data-bs-popper="static">
            <div className="px-3 py-2 fw-semibold d-flex justify-content-between">
              <span>Notifications</span>
              {unreadCount > 0 && <small className="text-muted">{unreadCount} unread</small>}
            </div>
            {notifications.slice(0, 5).map((n) => (
              <button key={n.id} type="button" className="dropdown-item notif-item text-start" onClick={() => openNotif(n)}>
                <span className={`badge text-bg-${n.level || 'info'} me-1`}>{n.category}</span>
                {!n.isRead && <span className="badge text-bg-light border">New</span>}
                <div className="small fw-semibold">{n.title}</div>
                <div className="small text-muted">{n.message}</div>
              </button>
            ))}
            {!notifications.length && <div className="px-3 py-2 small text-muted">No notifications yet.</div>}
            <Link className="dropdown-item text-center small fw-semibold" to="/Notifications">View all notifications</Link>
          </div>
        </div>
        <div className="dropdown">
          <button className="btn user-btn" type="button" onClick={() => toggle('user')}>
            <span className="avatar">{(user.name || 'U').charAt(0).toUpperCase()}</span>{' '}
            <span className="d-none d-md-block text-start lh-sm">
              <span className="d-block fw-semibold small">{user.name}</span>
              <small className="text-muted">{user.role}</small>
            </span>{' '}
            <i className="bi bi-chevron-down small" />
          </button>
          <ul className={`dropdown-menu dropdown-menu-end${show('user')}`} data-bs-popper="static">
            <li><Link className="dropdown-item" to="/"><i className="bi bi-speedometer2 me-2" />Dashboard</Link></li>
            <li><Link className="dropdown-item" to="/Profile"><i className="bi bi-person-circle me-2" />Profile</Link></li>
            <li><hr className="dropdown-divider" /></li>
            <li><button type="button" className="dropdown-item text-danger" onClick={logout}><i className="bi bi-box-arrow-right me-2" />Logout</button></li>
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
  const { user, authReady } = useStore();
  const location = useLocation();
  const [sideOpen, setSideOpen] = useState(false);
  useEffect(() => { setSideOpen(false); window.scrollTo(0, 0); }, [location.key]);
  if (!authReady) return <div className="p-5 text-center text-muted">Loading StitchFlow Pro...</div>;
  if (!user) return <Navigate to="/Account/Login" replace />;
  return (
    <ConfirmProvider>
      <div className="app-shell">
        <Sidebar open={sideOpen} role={user.role} />
        <div className="app-main">
          <Navbar onToggle={() => setSideOpen((o) => !o)} />
          <main className="content" key={location.key}>
            <Flash type="success" icon="bi-check-circle" text={location.state?.success} />
            <Flash type="danger" icon="bi-exclamation-triangle" text={location.state?.error} />
            <Outlet />
          </main>
          <footer className="app-footer no-print">&copy; {new Date().getFullYear()} StitchFlow Pro &middot; Built by Hamza Rafiq &amp; Aysha Iftikhar &middot; React + Express + JSON + 8086 Assembly</footer>
        </div>
      </div>
      <div className={`sidebar-backdrop${sideOpen ? ' show' : ''}`} onClick={() => setSideOpen(false)} />
    </ConfirmProvider>
  );
}
