import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, OrderTimeline, StatCard, StatusBadge, useFlash, useTitle } from '../components/common';
import { dayMonth, fmtDate, TAILOR_NEXT, today } from '../utils';

function Tabs({ role }) {
  const path = useLocation().pathname.toLowerCase();
  const tabs = role === 'Admin'
    ? [['/Production', 'Overview'], ['/Production/Assignment', 'Tailor Assignment'], ['/Production/Status', 'Status Queue']]
    : [['/Production', 'Overview'], ['/Production/Status', 'Order Status']];
  return (
    <ul className="nav nav-pills report-tabs mb-3 no-print">
      {tabs.map(([to, text]) => (
        <li key={to} className="nav-item"><Link className={`nav-link${path === to.toLowerCase() ? ' active' : ''}`} to={to}>{text}</Link></li>
      ))}
    </ul>
  );
}

export function ProductionOverview() {
  useTitle('Production');
  const { api, user } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.productionSummary().then(setData).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading text="Calculating production metrics in 8086 Assembly..." />;

  const { production, orders } = data;
  const wip = orders.filter((o) => ['Cutting', 'Stitching', 'Fitting', 'Quality Check'].includes(o.status));
  const done = orders.filter((o) => ['Ready for Delivery', 'Delivered', 'Completed'].includes(o.status));
  const stats = [
    ['bi-scissors', production.cuttingQueue, 'Cutting Queue'],
    ['bi-vector-pen', production.stitchingQueue, 'Stitching Queue'],
    ['bi-gear', production.wipCount, 'Work in Progress'],
    ['bi-check2-all', production.completedWork, `Completed (${production.completionPercent}%)`],
  ];

  return (
    <>
      <div className="page-head">
        <div><h2>Production Monitoring</h2><p className="text-muted mb-0">Live counts &amp; completion % computed via 8086 Assembly ({production.asm.instructionsExecuted} instructions)</p></div>
      </div>
      <Tabs role={user?.role} />
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} /></div>)}
      </div>
      <div className="card mb-3"><div className="card-header">Work in Progress - Order Timeline</div><div className="card-body">
        {wip.map((o) => (
          <div key={o.id} className="mb-4">
            <div className="d-flex justify-content-between flex-wrap">
              <div><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link> - {o.customer?.name} ({o.garmentType})</div>
              <div className="small text-muted">Tailor: {o.tailor?.name ?? 'Unassigned'} &middot; Deadline {dayMonth(o.deliveryDate)} {o.deliveryDate < today() && <span className="badge text-bg-danger ms-1">Overdue</span>}</div>
            </div>
            <OrderTimeline order={o} />
          </div>
        ))}
        {!wip.length && <p className="text-muted mb-0">Nothing in progress.</p>}
      </div></div>
      <div className="row g-3">
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Production Deadlines</div><div className="card-body">
          {orders.filter((o) => !['Delivered', 'Completed', 'Rejected'].includes(o.status)).slice(0, 6).map((o) => (
            <div key={o.id} className="queue-item"><div><strong>{o.orderNumber}</strong> <span className="small text-muted">{o.garmentType}</span></div><div className="text-end"><div className="small">{dayMonth(o.deliveryDate)}</div><StatusBadge status={o.status} /></div></div>
          ))}
        </div></div></div>
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Completed / Ready</div><div className="card-body">
          {done.slice(0, 6).map((o) => <div key={o.id} className="queue-item"><div><strong>{o.orderNumber}</strong> <span className="small text-muted">{o.customer?.name}</span></div><StatusBadge status={o.status} /></div>)}
          {!done.length && <p className="text-muted mb-0">No completed orders yet.</p>}
        </div></div></div>
      </div>
    </>
  );
}

export function TailorAssignment() {
  useTitle('Tailor Assignment');
  const { api, loadNotifications } = useStore();
  const flash = useFlash();
  const [orders, setOrders] = useState(null);
  const [tailors, setTailors] = useState([]);
  const [picked, setPicked] = useState({});
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const [oRes, tRes] = await Promise.all([api.listOrders(), api.listTailors()]);
      setOrders(oRes.orders.filter((o) => !['Rejected', 'Delivered', 'Completed'].includes(o.status)));
      setTailors(tRes.tailors.filter((t) => t.isActive));
    } catch (e) { setErr(e.message); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const assign = async (order) => {
    const tailorId = picked[order.id] || order.assignedTailorId;
    if (!tailorId) { setErr('Please select a tailor first.'); return; }
    try {
      await api.assignTailor(order.id, { tailorId });
      await load();
      loadNotifications();
      flash('/Production/Assignment', `${order.orderNumber} assigned successfully.`);
    } catch (e) { setErr(e.message); }
  };

  if (err && !orders) return <ErrorAlert error={err} />;
  if (!orders) return <Loading />;

  return (
    <>
      <div className="page-head"><div><h2>Tailor Assignment</h2><p className="text-muted mb-0">Assign approved orders to available active tailors</p></div></div>
      <Tabs role="Admin" />
      <ErrorAlert error={err} />
      <div className="card"><div className="table-responsive"><table className="table table-hover">
        <thead><tr><th>Order</th><th>Customer</th><th>Garment</th><th>Deadline</th><th>Status</th><th>Tailor</th><th className="text-end">Action</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link></td>
              <td>{o.customer?.name}</td>
              <td>{o.garmentType}</td>
              <td>{fmtDate(o.deliveryDate)}</td>
              <td><StatusBadge status={o.status} /></td>
              <td style={{ minWidth: 200 }}>
                <select className="form-select form-select-sm" value={picked[o.id] ?? (o.assignedTailorId || '')} onChange={(e) => setPicked({ ...picked, [o.id]: e.target.value })}>
                  <option value="">Select tailor</option>
                  {tailors.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.activeWorkload} active)</option>)}
                </select>
              </td>
              <td className="text-end"><button type="button" className="btn btn-sm btn-gold" onClick={() => assign(o)}>Assign</button></td>
            </tr>
          ))}
          {!orders.length && <tr className="empty-row"><td colSpan="7">No orders awaiting assignment.</td></tr>}
        </tbody></table></div></div>
    </>
  );
}

export function ProductionStatusQueue() {
  useTitle('Order Status');
  const { api, user, loadNotifications } = useStore();
  const flash = useFlash();
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');

  const load = () => api.productionSummary().then((r) => setOrders(r.orders)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = async (o, nextStatus) => {
    try {
      await api.updateOrderStatus(o.id, { status: nextStatus, note: `Updated by ${user.name}` });
      await load();
      loadNotifications();
      flash('/Production/Status', `${o.orderNumber} moved to ${nextStatus}.`);
    } catch (e) { setErr(e.message); }
  };

  if (err && !orders) return <ErrorAlert error={err} />;
  if (!orders) return <Loading />;

  const active = orders.filter((o) => !['Rejected', 'Completed'].includes(o.status));

  return (
    <>
      <div className="page-head"><div><h2>Order Status Queue</h2><p className="text-muted mb-0">Controlled production workflow transitions</p></div></div>
      <Tabs role={user?.role} />
      <ErrorAlert error={err} />
      <div className="card"><div className="table-responsive"><table className="table table-hover">
        <thead><tr><th>Order</th><th>Customer</th><th>Garment</th><th>Deadline</th><th>Status</th><th className="text-end">Next Step</th></tr></thead>
        <tbody>
          {active.map((o) => {
            const nexts = TAILOR_NEXT[o.status] || (user?.role === 'Admin' && o.status === 'Ready for Delivery' ? ['Delivered'] : user?.role === 'Admin' && o.status === 'Delivered' ? ['Completed'] : []);
            return (
              <tr key={o.id}>
                <td><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link></td>
                <td>{o.customer?.name}</td>
                <td>{o.garmentType}</td>
                <td>{fmtDate(o.deliveryDate)}</td>
                <td><StatusBadge status={o.status} /></td>
                <td className="text-end text-nowrap">
                  {nexts.map((st) => (
                    <button key={st} type="button" className="btn btn-sm btn-gold ms-1" onClick={() => advance(o, st)}>
                      <i className="bi bi-arrow-right-circle me-1" />{st}
                    </button>
                  ))}
                  {!nexts.length && <Link className="btn btn-sm btn-light" to={`/Orders/Details/${o.id}`}>View</Link>}
                </td>
              </tr>
            );
          })}
          {!active.length && <tr className="empty-row"><td colSpan="6">No active orders in queue.</td></tr>}
        </tbody></table></div></div>
    </>
  );
}
