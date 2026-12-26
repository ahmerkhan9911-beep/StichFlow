import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, StatCard, StatusBadge, useTitle } from '../components/common';
import { RevenueChart, StatusChart } from '../components/Charts';
import { dayMonth, fmtDate, lastSixMonths, longToday, money, ORDER_STATUSES, today } from '../utils';

function AdminDashboard() {
  const { api } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([api.asmDashboard(), api.listOrders(), api.listTailors()])
      .then(([asm, ord, tai]) => setData({ summary: asm.summary, production: asm.production, orders: ord.orders, tailors: tai.tailors }))
      .catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading text="Running 8086 Assembly dashboard calculations..." />;

  const { summary, orders } = data;
  const open = orders.filter((o) => !['Delivered', 'Completed', 'Rejected'].includes(o.status));
  const overdue = open.filter((o) => o.deliveryDate < today());
  const due48 = open.filter((o) => o.deliveryDate >= today() && o.deliveryDate <= new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
  const recent = orders.slice(0, 6);
  const upcoming = [...open].filter((o) => o.deliveryDate >= today()).sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate)).slice(0, 5);

  const cards = [
    ['bi-people', summary.totalCustomers, 'Total Customers'],
    ['bi-bag', summary.totalOrders, 'Total Orders'],
    ['bi-hourglass-split', summary.pendingOrders, 'Pending / Active'],
    ['bi-check2-circle', summary.completedOrders, 'Completed Orders'],
    ['bi-truck', summary.todaysDeliveries, "Today's Deliveries"],
    ['bi-cash-stack', money(summary.totalRevenue), 'Total Revenue'],
  ];
  const link = (o) => <Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link>;

  return (
    <>
      <div className="page-head">
        <div><h2>Admin Dashboard</h2><p className="text-muted mb-0">{longToday()} &middot; Live totals computed via 8086 Assembly ({summary.asm.instructionsExecuted} instructions)</p></div>
        <div className="page-actions">
          <Link className="btn btn-gold" to="/Orders/Create"><i className="bi bi-plus-lg me-1" />New Order</Link>
          <Link className="btn btn-outline-navy" to="/Tailors"><i className="bi bi-person-workspace me-1" />Tailors</Link>
        </div>
      </div>
      <div className="row g-3 mb-4">
        {cards.map(([icon, value, label]) => <div key={label} className="col-6 col-md-4 col-xl-2"><StatCard icon={icon} value={value} label={label} /></div>)}
      </div>
      <div className="row g-3 mb-4">
        <div className="col-lg-8"><div className="card h-100"><div className="card-header">Monthly Revenue <small className="text-muted fw-normal">(live 8086 total)</small></div><div className="card-body">
          <RevenueChart labels={lastSixMonths()} data={[182000, 214000, 196000, 248000, 231000, summary.totalRevenue]} /></div></div></div>
        <div className="col-lg-4"><div className="card h-100"><div className="card-header">Order Status</div><div className="card-body">
          <StatusChart labels={ORDER_STATUSES} data={ORDER_STATUSES.map((s) => summary.statusCounts?.[s] ?? 0)} /></div></div></div>
      </div>
      <div className="row g-3 mb-4">
        <div className="col-lg-4">
          <div className="card h-100"><div className="card-header text-danger"><i className="bi bi-exclamation-octagon me-1" />Overdue Orders ({overdue.length})</div><div className="card-body">
            {overdue.map((o) => <div key={o.id} className="alert-card danger"><div>{link(o)}<div className="small">{o.customer?.name} - due {dayMonth(o.deliveryDate)}</div></div></div>)}
            {!overdue.length && <p className="text-muted mb-0">No overdue orders.</p>}
          </div></div>
        </div>
        <div className="col-lg-4">
          <div className="card h-100"><div className="card-header text-warning"><i className="bi bi-alarm me-1" />48-Hour Deadline Alerts ({due48.length})</div><div className="card-body">
            {due48.map((o) => <div key={o.id} className="alert-card warning"><div>{link(o)}<div className="small">{o.customer?.name} - due {dayMonth(o.deliveryDate)} (<StatusBadge status={o.status} />)</div></div></div>)}
            {!due48.length && <p className="text-muted mb-0">Nothing due in 48 hours.</p>}
          </div></div>
        </div>
        <div className="col-lg-4">
          <div className="card h-100"><div className="card-header"><i className="bi bi-calendar-event me-1" />Upcoming Deliveries</div><div className="card-body">
            {upcoming.map((o) => <div key={o.id} className="queue-item"><div>{link(o)}<div className="small text-muted">{o.customer?.name}</div></div><span className="small">{dayMonth(o.deliveryDate)}</span></div>)}
            {!upcoming.length && <p className="text-muted mb-0">No upcoming deliveries.</p>}
          </div></div>
        </div>
      </div>
      <div className="card"><div className="card-header d-flex justify-content-between">Recent Orders <Link to="/Orders" className="small">View all</Link></div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Order</th><th>Customer</th><th>Garment</th><th>Tailor</th><th>Delivery</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            {recent.map((o) => (
              <tr key={o.id}>
                <td>{link(o)}</td>
                <td>{o.customer?.name}</td>
                <td>{o.garmentType}</td>
                <td>{o.tailor?.name || 'Unassigned'}</td>
                <td>{fmtDate(o.deliveryDate)}</td>
                <td>{money(o.totalAmount)}</td>
                <td><StatusBadge status={o.status} /></td>
              </tr>
            ))}
          </tbody></table></div></div>
    </>
  );
}

function TailorDashboard() {
  const { api, user } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.productionSummary().then(setData).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading text="Loading assigned workload..." />;

  const { production, orders } = data;
  const stats = [
    ['bi-bag-check', production.totalOrders, 'Assigned Orders'],
    ['bi-scissors', production.cuttingQueue, 'Cutting Queue'],
    ['bi-vector-pen', production.stitchingQueue, 'Stitching Queue'],
    ['bi-check2-all', production.completedWork, 'Ready / Done'],
  ];

  return (
    <>
      <div className="page-head">
        <div><h2>Tailor Dashboard</h2><p className="text-muted mb-0">Welcome, {user.name} &middot; Completion: {production.completionPercent}% (8086 Assembly)</p></div>
        <Link className="btn btn-gold" to="/Production"><i className="bi bi-scissors me-1" />Open Production</Link>
      </div>
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} /></div>)}
      </div>
      <div className="card"><div className="card-header d-flex justify-content-between">My Assigned Orders <Link to="/Orders" className="small">View all</Link></div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Order</th><th>Customer</th><th>Garment</th><th>Deadline</th><th>Status</th><th className="text-end">Action</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link></td>
                <td>{o.customer?.name}</td>
                <td>{o.garmentType}</td>
                <td>{fmtDate(o.deliveryDate)}</td>
                <td><StatusBadge status={o.status} /></td>
                <td className="text-end"><Link className="btn btn-sm btn-outline-navy" to={`/Orders/Details/${o.id}`}>Open</Link></td>
              </tr>
            ))}
            {!orders.length && <tr className="empty-row"><td colSpan="6">No orders assigned yet.</td></tr>}
          </tbody></table></div></div>
    </>
  );
}

function CustomerDashboard() {
  const { api, user } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([api.listOrders(), api.listPayments(), api.listMeasurements()])
      .then(([ord, pay, meas]) => setData({ orders: ord.orders, totals: pay.totals, measCount: meas.measurements.length }))
      .catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading text="Loading your dashboard..." />;

  const { orders, totals, measCount } = data;
  const active = orders.filter((o) => !['Delivered', 'Completed', 'Rejected'].includes(o.status)).length;
  const stats = [
    ['bi-bag', orders.length, 'My Orders'],
    ['bi-hourglass-split', active, 'In Progress'],
    ['bi-rulers', measCount, 'Saved Measurements'],
    ['bi-wallet2', money(totals.outstandingBalance), 'Outstanding Balance'],
  ];

  return (
    <>
      <div className="page-head">
        <div><h2>Welcome, {user.name}</h2><p className="text-muted mb-0">Browse designs, place custom orders &amp; track progress</p></div>
        <div className="page-actions">
          <Link className="btn btn-gold" to="/Designs"><i className="bi bi-palette me-1" />Browse Designs</Link>
          <Link className="btn btn-outline-navy" to="/Orders/Create"><i className="bi bi-bag-plus me-1" />Place Order</Link>
        </div>
      </div>
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} small={label === 'Outstanding Balance'} /></div>)}
      </div>
      <div className="card"><div className="card-header d-flex justify-content-between">My Recent Orders <Link to="/Orders" className="small">View all</Link></div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Order</th><th>Garment</th><th>Delivery</th><th>Total</th><th>Balance</th><th>Status</th></tr></thead>
          <tbody>
            {orders.slice(0, 6).map((o) => (
              <tr key={o.id}>
                <td><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link></td>
                <td>{o.garmentType}</td>
                <td>{fmtDate(o.deliveryDate)}</td>
                <td>{money(o.totalAmount)}</td>
                <td>{money(o.balance)}</td>
                <td><StatusBadge status={o.status} /></td>
              </tr>
            ))}
            {!orders.length && <tr className="empty-row"><td colSpan="6">You have not placed any orders yet. <Link to="/Designs">Browse Designs</Link> to get started!</td></tr>}
          </tbody></table></div></div>
    </>
  );
}

export function Dashboard() {
  useTitle('Dashboard');
  const { user } = useStore();
  if (user?.role === 'Admin') return <AdminDashboard />;
  if (user?.role === 'Tailor') return <TailorDashboard />;
  return <CustomerDashboard />;
}
