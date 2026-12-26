import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { statusClass, stageIndex, STAGES } from '../utils';

export function useTitle(title) {
  useEffect(() => { document.title = `${title} - StitchFlow Pro`; }, [title]);
}

export function useFlash() {
  const navigate = useNavigate();
  return (to, success, error) => navigate(to, { state: { success, error } });
}

export const StatusBadge = ({ status }) => (
  <span className={`badge-status ${statusClass(status)}`}>{status}</span>
);

export function DueBadge({ overdue, due48 }) {
  if (overdue) return <span className="badge text-bg-danger ms-1">Overdue</span>;
  return due48 ? <span className="badge text-bg-warning ms-1">48h</span> : null;
}

export const Loading = ({ text = 'Loading...' }) => (
  <div className="card"><div className="card-body text-center py-5 text-muted">
    <div className="spinner-border spinner-border-sm me-2" role="status" />{text}
  </div></div>
);

export const ErrorAlert = ({ error }) => (
  error ? <div className="alert alert-danger"><i className="bi bi-exclamation-triangle me-2" />{error}</div> : null
);

export function ProtectedRoute({ roles, children }) {
  const { user, authReady } = useStore();
  if (!authReady) return <div className="p-5 text-center text-muted">Checking session...</div>;
  if (!user) return <Navigate to="/Account/Login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export function OrderTimeline({ order }) {
  if (order.status === 'Rejected') {
    return (
      <div className="alert-card danger mb-0">
        <div><strong>Order Rejected</strong>{order.rejectionReason ? ` — ${order.rejectionReason}` : ''}</div>
      </div>
    );
  }
  const idx = stageIndex(order.status);
  return (
    <div className="stage-timeline">
      {STAGES.map((s, i) => (
        <div key={s} className={`stage ${i < idx ? 'done' : i === idx ? 'current' : ''}`}>
          <div className="dot">{i < idx ? <i className="bi bi-check-lg" /> : i + 1}</div>
          <span>{s === 'Ready for Delivery' ? 'Ready' : s}</span>
        </div>
      ))}
    </div>
  );
}

export const StatCard = ({ icon, value, label, small }) => (
  <div className="stat-card">
    <div className="stat-icon"><i className={`bi ${icon}`} /></div>
    <div><div className={`stat-value${small ? ' fs-5' : ''}`}>{value}</div><div className="stat-label">{label}</div></div>
  </div>
);

export function Modal({ show, onClose, children }) {
  useEffect(() => {
    if (!show) return undefined;
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => { document.body.classList.remove('modal-open'); document.body.style.overflow = ''; window.removeEventListener('keydown', esc); };
  }, [show, onClose]);
  if (!show) return null;
  return (
    <>
      <div className="modal fade show" style={{ display: 'block' }} tabIndex="-1" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-dialog modal-dialog-centered"><div className="modal-content">{children}</div></div>
      </div>
      <div className="modal-backdrop fade show" />
    </>
  );
}

const ConfirmCtx = createContext(null);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }) {
  const [pending, setPending] = useState(null);
  const close = () => setPending(null);
  return (
    <ConfirmCtx.Provider value={(text, action) => setPending({ text, action })}>
      {children}
      <Modal show={!!pending} onClose={close}>
        <div className="modal-body text-center p-4">
          <div className="confirm-icon"><i className="bi bi-exclamation-triangle" /></div>
          <h5 className="mt-3">Are you sure?</h5>
          <p className="text-muted mb-4">{pending?.text}</p>
          <button type="button" className="btn btn-light me-2" onClick={close}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={() => { pending.action(); close(); }}>Yes, continue</button>
        </div>
      </Modal>
    </ConfirmCtx.Provider>
  );
}
