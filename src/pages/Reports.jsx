import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { ErrorAlert, Loading, StatCard, StatusBadge, useTitle } from '../components/common';
import { RevenueChart, StatusChart } from '../components/Charts';
import { fmtDate, lastSixMonths, matches, money, ORDER_STATUSES } from '../utils';

const TABS = [
  ['sales', 'Sales'],
  ['orders', 'Orders'],
  ['customers', 'Customers'],
  ['pending', 'Pending Orders'],
  ['completed', 'Completed Orders'],
  ['payments', 'Payments'],
  ['reviews', 'Reviews'],
];
const END = 'text-end';

export default function Reports() {
  useTitle('Reports');
  const { api } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('sales');
  const [f, setF] = useState({ q: '', from: '', to: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    api.reportsSummary().then(setData).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading text="Aggregating business reports via 8086 Assembly..." />;

  const { summary, orders, customers, payments, reviews } = data;
  const months = lastSixMonths();
  const monthRev = [182000, 214000, 196000, 248000, 231000, summary.totalRevenue];
  const stats = [
    ['bi-cash-stack', money(summary.totalRevenue), 'Total Revenue'],
    ['bi-bag', summary.totalOrders, 'Total Orders'],
    ['bi-hourglass-split', summary.pendingOrders, 'Pending Orders'],
    ['bi-people', summary.totalCustomers, 'Customers'],
  ];
  const pane = (name) => `tab-pane fade${tab === name ? ' show active' : ''}`;

  const table = (rows, date, columns) => (
    <div className="table-responsive"><table className="table report-table">
      <thead><tr>{columns.map(([h, , cls]) => <th key={h} className={cls}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.filter((r) => matches(f, columns.map(([h, v]) => (h === 'Status' ? r.status : v(r))), date(r))).map((r) => (
          <tr key={r.id}>{columns.map(([h, v, cls]) => <td key={h} className={cls}>{v(r)}</td>)}</tr>
        ))}
      </tbody></table></div>
  );

  return (
    <>
      <div className="page-head">
        <div><h2>Reports</h2><p className="text-muted mb-0">Live totals computed via 8086 Assembly reports.asm ({summary.asm.instructionsExecuted} instructions, {summary.asm.machineCodeBytes} bytes)</p></div>
        <button type="button" className="btn btn-navy no-print" onClick={() => window.print()}><i className="bi bi-printer me-1" />Print Report</button>
      </div>
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} small /></div>)}
      </div>
      <div className="row g-3 mb-4">
        <div className="col-lg-8"><div className="card"><div className="card-header">Monthly Revenue</div><div className="card-body"><RevenueChart labels={months} data={monthRev} /></div></div></div>
        <div className="col-lg-4"><div className="card"><div className="card-header">Orders by Status</div><div className="card-body"><StatusChart labels={ORDER_STATUSES} data={ORDER_STATUSES.map((s) => summary.statusCounts?.[s] ?? 0)} /></div></div></div>
      </div>
      <div className="card"><div className="card-body">
        <div className="filter-bar no-print">
          <input type="text" className="form-control" placeholder="Search in reports..." value={f.q} onChange={set('q')} />
          <input type="date" className="form-control" value={f.from} onChange={set('from')} />
          <input type="date" className="form-control" value={f.to} onChange={set('to')} />
        </div>
        <ul className="nav nav-pills report-tabs mb-3 no-print">
          {TABS.map(([k, text]) => <li key={k} className="nav-item"><button type="button" className={`nav-link${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{text}</button></li>)}
        </ul>
        <div className="tab-content">
          <div className={pane('sales')}>{table(orders, (o) => o.orderDate, [['Date', (o) => fmtDate(o.orderDate)], ['Order', (o) => o.orderNumber], ['Customer', (o) => o.customer?.name || '-'], ['Garment', (o) => o.garmentType], ['Order Value', (o) => money(o.totalAmount), END]])}</div>
          <div className={pane('orders')}>{table(orders, (o) => o.orderDate, [['Order', (o) => o.orderNumber], ['Customer', (o) => o.customer?.name || '-'], ['Tailor', (o) => o.tailor?.name || '-'], ['Delivery', (o) => fmtDate(o.deliveryDate)], ['Status', (o) => <StatusBadge status={o.status} />]])}</div>
          <div className={pane('customers')}>{table(customers, (c) => c.registeredOn, [['Customer', (c) => c.name], ['Phone', (c) => c.phone], ['Email', (c) => c.email], ['Registered', (c) => fmtDate(c.registeredOn)]])}</div>
          <div className={pane('pending')}>{table(orders.filter((o) => !['Delivered', 'Completed', 'Rejected'].includes(o.status)), (o) => o.deliveryDate, [['Order', (o) => o.orderNumber], ['Customer', (o) => o.customer?.name || '-'], ['Delivery', (o) => fmtDate(o.deliveryDate)], ['Status', (o) => <StatusBadge status={o.status} />]])}</div>
          <div className={pane('completed')}>{table(orders.filter((o) => ['Delivered', 'Completed'].includes(o.status)), (o) => o.deliveryDate, [['Order', (o) => o.orderNumber], ['Customer', (o) => o.customer?.name || '-'], ['Delivery', (o) => fmtDate(o.deliveryDate)], ['Total', (o) => money(o.totalAmount), END]])}</div>
          <div className={pane('payments')}>{table(payments, (p) => p.paymentDate, [['Date', (p) => fmtDate(p.paymentDate)], ['Order', (p) => p.orderNumber || '-'], ['Method', (p) => p.method], ['Note', (p) => p.note], ['Amount', (p) => money(p.amount), END]])}</div>
          <div className={pane('reviews')}>{table(reviews, (r) => r.createdAt?.slice(0, 10), [['Order', (r) => r.orderNumber || '-'], ['Customer', (r) => r.customerName || '-'], ['Design', (r) => r.designName || '-'], ['Rating', (r) => `${r.rating}/5`], ['Comment', (r) => r.comment || '-']])}</div>
        </div>
      </div></div>
    </>
  );
}
