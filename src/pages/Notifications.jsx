import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { useTitle } from '../components/common';
import { fmtDateTime } from '../utils';

export default function Notifications() {
  useTitle('Notifications');
  const { notifications, unreadCount, api, loadNotifications } = useStore();

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  const markRead = async (id) => {
    await api.markRead(id).catch(() => {});
    loadNotifications();
  };
  const markAll = async () => {
    await api.markAllRead().catch(() => {});
    loadNotifications();
  };

  return (
    <>
      <div className="page-head">
        <div><h2>Notifications</h2><p className="text-muted mb-0">{unreadCount} unread notifications</p></div>
        {unreadCount > 0 && <button type="button" className="btn btn-outline-navy" onClick={markAll}><i className="bi bi-check2-all me-1" />Mark All Read</button>}
      </div>
      <div className="card"><div className="card-body">
        {notifications.map((n) => (
          <div key={n.id} className={`alert-card ${n.level || 'info'} justify-content-between align-items-center`}>
            <div>
              <span className={`badge text-bg-${n.level || 'info'} me-2`}>{n.category}</span>
              {!n.isRead && <span className="badge text-bg-light border me-2">New</span>}
              <strong>{n.title}</strong>
              <div className="small">{n.message}</div>
              <small className="text-muted">{fmtDateTime(n.createdAt)}</small>
            </div>
            <div className="d-flex gap-2">
              {!n.isRead && <button type="button" className="btn btn-sm btn-light" onClick={() => markRead(n.id)}>Mark read</button>}
              <Link className="btn btn-sm btn-outline-navy" to={n.link || '/'}>Open</Link>
            </div>
          </div>
        ))}
        {!notifications.length && <p className="text-muted text-center mb-0 py-4">No notifications right now.</p>}
      </div></div>
    </>
  );
}
