import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { ACTIVITIES, STATUSES } from '../data/sampleData';
import { StatCard, StatusBadge, useTitle } from '../components/common';
import { RevenueChart, StatusChart } from '../components/Charts';
import { dayMonth, fmtDate, lastSixMonths, longToday, money, today } from '../utils';

export function Dashboard() {
  useTitle('Dashboard');
  const { db, asmSummary, customerName, isOverdue, isDue48 } = useStore();
  const { orders } = db;
  const revenue = asmSummary?.totalRevenue ?? db.payments.reduce((a, p) => a + p.amount, 0);
  const open = orders.filter((o) => o.status !== 'Delivered');
  const recent = [...orders].sort((a, b) => b.orderDate.localeCompare(a.orderDate)).slice(0, 6);
  const upcoming = open.filter((o) => o.deliveryDate >= today()).sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate)).slice(0, 5);
  const overdue = orders.filter(isOverdue);
  const due48 = orders.filter(isDue48);
  const cards = [
    ['bi-people', asmSummary?.totalCustomers ?? db.customers.length, 'Total Customers'],
    ['bi-bag', asmSummary?.totalOrders ?? orders.length, 'Total Orders'],
    ['bi-hourglass-split', asmSummary?.pendingOrders ?? open.length, 'Pending Orders'],
    ['bi-check2-circle', asmSummary?.completedOrders ?? (orders.length - open.length), 'Completed Orders'],
    ['bi-truck', asmSummary?.todaysDeliveries ?? open.filter((o) => o.deliveryDate === today()).length, "Today's Deliveries"],
    ['bi-cash-stack', money(revenue), 'Total Revenue'],
  ];
  const link = (o) => <Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link>;

  return (
    <>
      <div className="page-head">
        <div><h2>Dashboard</h2><p className="text-muted mb-0">{longToday()} - overview of your boutique</p></div>
        <div className="page-actions"><Link className="btn btn-gold" to="/Orders/Create"><i className="bi bi-plus-lg me-1" />New Order</Link>
          <Link className="btn btn-outline-navy" to="/Customers/Create"><i className="bi bi-person-plus me-1" />Add Customer</Link></div>
      </div>
      <div className="row g-3 mb-4">
        {cards.map(([icon, value, label]) => <div key={label} className="col-6 col-md-4 col-xl-2"><StatCard icon={icon} value={value} label={label} /></div>)}
      </div>

      <div className="row g-3 mb-4">
        <div className="col-lg-8"><div className="card h-100"><div className="card-header">Monthly Revenue <small className="text-muted fw-normal">(sample history + live total)</small></div><div className="card-body">
          <RevenueChart labels={lastSixMonths()} data={[182000, 214000, 196000, 248000, 231000, revenue]} /></div></div></div>
        <div className="col-lg-4"><div className="card h-100"><div className="card-header">Order Status</div><div className="card-body">
          <StatusChart labels={STATUSES} data={STATUSES.map((s) => asmSummary?.statusCounts?.[s] ?? orders.filter((o) => o.status === s).length)} /></div></div></div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-lg-4">
          <div className="card h-100"><div className="card-header text-danger"><i className="bi bi-exclamation-octagon me-1" />Overdue Orders ({overdue.length})</div><div className="card-body">
            {overdue.map((o) => <div key={o.id} className="alert-card danger"><div>{link(o)}<div className="small">{customerName(o.customerId)} - due {dayMonth(o.deliveryDate)}</div></div></div>)}
            {!overdue.length && <p className="text-muted mb-0">No overdue orders.</p>}
          </div></div>
        </div>
        <div className="col-lg-4">
          <div className="card h-100"><div className="card-header text-warning"><i className="bi bi-alarm me-1" />48-Hour Deadline Alerts ({due48.length})</div><div className="card-body">
            {due48.map((o) => <div key={o.id} className="alert-card warning"><div>{link(o)}<div className="small">{customerName(o.customerId)} - due {dayMonth(o.deliveryDate)} (<StatusBadge status={o.status} />)</div></div></div>)}
            {!due48.length && <p className="text-muted mb-0">Nothing due in 48 hours.</p>}
          </div></div>
        </div>
        <div className="col-lg-4">
          <div className="card h-100"><div className="card-header"><i className="bi bi-calendar-event me-1" />Upcoming Deliveries</div><div className="card-body">
            {upcoming.map((o) => <div key={o.id} className="queue-item"><div>{link(o)}<div className="small text-muted">{customerName(o.customerId)}</div></div><span className="small">{dayMonth(o.deliveryDate)}</span></div>)}
          </div></div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-xl-8">
          <div className="card"><div className="card-header d-flex justify-content-between">Recent Orders <Link to="/Orders" className="small">View all</Link></div>
            <div className="table-responsive"><table className="table table-hover">
              <thead><tr><th>Order</th><th>Customer</th><th>Garment</th><th>Delivery</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {recent.map((o) => <tr key={o.id}><td>{link(o)}</td><td>{customerName(o.customerId)}</td><td>{o.garmentType}</td><td>{fmtDate(o.deliveryDate)}</td><td>{money(o.totalAmount)}</td><td><StatusBadge status={o.status} /></td></tr>)}
              </tbody></table></div></div>
        </div>
        <div className="col-xl-4">
          <div className="card h-100"><div className="card-header">Recent Activities</div><div className="card-body"><ul className="activity">
            {ACTIVITIES.map((a) => <li key={a.text}><span className="ico"><i className={`bi ${a.icon}`} /></span><div><div>{a.text}</div><small className="text-muted">{a.time}</small></div></li>)}
          </ul></div></div>
        </div>
      </div>
    </>
  );
}

export function Alerts() {
  useTitle('Alerts & Notifications');
  const list = useStore().alerts();
  const rank = (a) => (a.level === 'danger' ? 0 : a.level === 'warning' ? 1 : 2);
  const groups = [['Overdue Order', 'bi-exclamation-octagon'], ['Due within 48 hours', 'bi-alarm'], ['Pending Payment', 'bi-wallet2'], ['Pending Fitting', 'bi-wrench-adjustable'], ['Production Delay', 'bi-hourglass-bottom']];
  return (
    <>
      <div className="page-head"><div><h2>Alerts &amp; Notifications</h2><p className="text-muted mb-0">Overdue orders, deadlines, payments, fittings and production delays</p></div></div>
      <div className="row g-3 mb-4">
        {groups.map(([name, icon]) => <div key={name} className="col-6 col-lg"><StatCard icon={icon} value={list.filter((a) => a.category === name).length} label={name} /></div>)}
      </div>
      <div className="card"><div className="card-body">
        {[...list].sort((a, b) => rank(a) - rank(b)).map((a, i) => (
          <div key={i} className={`alert-card ${a.level} justify-content-between align-items-center`}>
            <div><span className={`badge text-bg-${a.level} me-2`}>{a.category}</span>{a.message}</div>
            <Link className="btn btn-sm btn-outline-navy" to={a.to}>Open</Link>
          </div>
        ))}
        {!list.length && <p className="text-muted text-center mb-0">All clear - no alerts right now.</p>}
      </div></div>
    </>
  );
}
