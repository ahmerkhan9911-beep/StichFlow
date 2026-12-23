import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store';
import { TAILORS } from '../data/sampleData';
import { DueBadge, OrderTimeline, StatCard, StatusBadge, useConfirm, useFlash, useTitle } from '../components/common';
import { dayMonth, fmtDate } from '../utils';

const NEXT = { Pending: 'Confirmed', Confirmed: 'Cutting', Cutting: 'Stitching', Stitching: 'Fitting', Fitting: 'Ready', Alteration: 'Ready', Ready: 'Delivered' };
const byDeadline = (a, b) => a.deliveryDate.localeCompare(b.deliveryDate);

function Tabs() {
  const path = useLocation().pathname.toLowerCase();
  return (
    <ul className="nav nav-pills report-tabs mb-3 no-print">
      {[['/Production', 'Overview'], ['/Production/Cutting', 'Cutting Queue'], ['/Production/Stitching', 'Stitching Queue']].map(([to, text]) => (
        <li key={to} className="nav-item"><Link className={`nav-link${path === to.toLowerCase() ? ' active' : ''}`} to={to}>{text}</Link></li>
      ))}
    </ul>
  );
}

export function ProductionOverview() {
  useTitle('Production');
  const { db, asmProduction, customerName, isOverdue } = useStore();
  const all = db.orders;
  const cutting = all.filter((o) => ['Confirmed', 'Cutting'].includes(o.status));
  const stitching = all.filter((o) => o.status === 'Stitching');
  const wip = all.filter((o) => ['Cutting', 'Stitching', 'Fitting', 'Alteration'].includes(o.status)).sort(byDeadline);
  const done = all.filter((o) => ['Ready', 'Delivered'].includes(o.status));
  const stats = [
    ['bi-scissors', asmProduction?.cuttingQueue ?? cutting.length, 'Cutting Queue'],
    ['bi-vector-pen', asmProduction?.stitchingQueue ?? stitching.length, 'Stitching Queue'],
    ['bi-gear', asmProduction?.wipCount ?? wip.length, 'Work in Progress'],
    ['bi-check2-all', asmProduction?.completedWork ?? done.length, 'Completed Work'],
  ];

  return (
    <>
      <div className="page-head"><div><h2>Production</h2><p className="text-muted mb-0">Cutting, stitching and work in progress</p></div></div>
      <Tabs />
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} /></div>)}
      </div>
      <div className="card mb-3"><div className="card-header">Work in Progress - Order Timeline</div><div className="card-body">
        {wip.map((o) => (
          <div key={o.id} className="mb-4">
            <div className="d-flex justify-content-between flex-wrap">
              <div><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link> - {customerName(o.customerId)} ({o.garmentType})</div>
              <div className="small text-muted">Tailor: {o.assignedTailor ?? 'Unassigned'} &middot; Deadline {dayMonth(o.deliveryDate)} <DueBadge overdue={isOverdue(o)} /></div>
            </div>
            <OrderTimeline order={o} />
          </div>
        ))}
        {!wip.length && <p className="text-muted mb-0">Nothing in progress.</p>}
      </div></div>
      <div className="row g-3">
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Production Deadlines</div><div className="card-body">
          {all.filter((o) => o.status !== 'Delivered').sort(byDeadline).slice(0, 6).map((o) => <div key={o.id} className="queue-item"><div><strong>{o.orderNumber}</strong> <span className="small text-muted">{o.garmentType}</span></div><div className="text-end"><div className="small">{dayMonth(o.deliveryDate)}</div><StatusBadge status={o.status} /></div></div>)}
        </div></div></div>
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Completed Work</div><div className="card-body">
          {done.slice(0, 6).map((o) => <div key={o.id} className="queue-item"><div><strong>{o.orderNumber}</strong> <span className="small text-muted">{customerName(o.customerId)}</span></div><StatusBadge status={o.status} /></div>)}
        </div></div></div>
      </div>
    </>
  );
}

export function ProductionQueue({ type }) {
  useTitle(`${type} Queue`);
  const { db, api, applyServerState, refreshAsm, customerName, isOverdue, isDue48 } = useStore();
  const confirm = useConfirm();
  const flash = useFlash();
  const statuses = type === 'Cutting' ? ['Confirmed', 'Cutting'] : ['Stitching'];
  const queue = db.orders.filter((o) => statuses.includes(o.status)).sort(byDeadline);

  const advance = (o) => confirm(`Move ${o.orderNumber} to the next stage?`, async () => {
    try {
      const res = await api.advanceProduction(o.id);
      applyServerState(res);
      refreshAsm();
      flash(`/Production/${type}`, `${o.orderNumber} moved to ${res.order.status}.`);
    } catch (err) {
      flash(`/Production/${type}`, null, err.message);
    }
  });

  return (
    <>
      <div className="page-head"><div><h2>{type} Queue</h2><p className="text-muted mb-0">Orders sorted by delivery deadline</p></div></div>
      <Tabs />
      <div className="card"><div className="table-responsive"><table className="table table-hover">
        <thead><tr><th>Order</th><th>Customer</th><th>Garment</th><th>Tailor</th><th>Deadline</th><th>Status</th><th className="text-end">Action</th></tr></thead><tbody>
          {queue.map((o) => (
            <tr key={o.id}><td><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link></td><td>{customerName(o.customerId)}</td><td>{o.garmentType}</td><td>{o.assignedTailor ?? 'Unassigned'}</td>
              <td>{fmtDate(o.deliveryDate)} <DueBadge overdue={isOverdue(o)} due48={isDue48(o)} /></td>
              <td><StatusBadge status={o.status} /></td>
              <td className="text-end"><button type="button" className="btn btn-sm btn-gold" onClick={() => advance(o)}><i className="bi bi-arrow-right-circle me-1" />{o.status === 'Confirmed' ? 'Start Cutting' : o.status === 'Cutting' ? 'Done - to Stitching' : 'Done - to Fitting'}</button></td></tr>
          ))}
          {!queue.length && <tr className="empty-row"><td colSpan="7">Queue is empty.</td></tr>}
        </tbody></table></div></div>
    </>
  );
}
