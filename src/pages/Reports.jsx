import { useState } from 'react';
import { useStore } from '../store';
import { STATUSES } from '../data/sampleData';
import { StatCard, StatusBadge, useTitle } from '../components/common';
import { RevenueChart, StatusChart } from '../components/Charts';
import { fmtDate, lastSixMonths, matches, money } from '../utils';

const TABS = [['sales', 'Sales'], ['monthly', 'Monthly Revenue'], ['orders', 'Orders'], ['customers', 'Customers'], ['pending', 'Pending Orders'], ['completed', 'Completed Orders'], ['payments', 'Payments']];
const END = 'text-end';

export default function Reports() {
  useTitle('Reports');
  const { db, asmSummary, getOrder, customerName, paid, balance } = useStore();
  const [tab, setTab] = useState('sales');
  const [f, setF] = useState({ q: '', from: '', to: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { orders, payments } = db;
  const revenue = asmSummary?.totalRevenue ?? payments.reduce((a, p) => a + p.amount, 0);
  const months = lastSixMonths();
  const monthRev = [182000, 214000, 196000, 248000, 231000, revenue];
  const stats = [
    ['bi-cash-stack', money(revenue), 'Total Revenue'],
    ['bi-bag', asmSummary?.totalOrders ?? orders.length, 'Total Orders'],
    ['bi-hourglass-split', asmSummary?.pendingOrders ?? orders.filter((o) => o.status !== 'Delivered').length, 'Pending Orders'],
    ['bi-people', asmSummary?.totalCustomers ?? db.customers.length, 'Customers'],
  ];
  const pane = (name) => `tab-pane fade${tab === name ? ' show active' : ''}`;

  // columns: [heading, value(row), className]
  const table = (rows, date, columns) => (
    <div className="table-responsive"><table className="table report-table">
      <thead><tr>{columns.map(([h, , cls]) => <th key={h} className={cls}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.filter((r) => matches(f, columns.map(([h, v]) => (h === 'Status' ? r.status : v(r))), date(r))).map((r) => (
          <tr key={r.id}>{columns.map(([h, v, cls]) => <td key={h} className={cls}>{v(r)}</td>)}</tr>
        ))}
      </tbody></table></div>
  );
  const num = ['Order', (o) => o.orderNumber];
  const cust = ['Customer', (o) => customerName(o.customerId)];
  const due = ['Delivery', (o) => fmtDate(o.deliveryDate)];
  const status = ['Status', (o) => <StatusBadge status={o.status} />];

  return (
    <>
      <div className="page-head"><div><h2>Reports</h2><p className="text-muted mb-0">Filter, review and print business reports</p></div>
        <button type="button" className="btn btn-navy no-print" onClick={() => window.print()}><i className="bi bi-printer me-1" />Print Report</button></div>
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} small /></div>)}
      </div>
      <div className="row g-3 mb-4">
        <div className="col-lg-8"><div className="card"><div className="card-header">Monthly Revenue</div><div className="card-body"><RevenueChart labels={months} data={monthRev} /></div></div></div>
        <div className="col-lg-4"><div className="card"><div className="card-header">Orders by Status</div><div className="card-body"><StatusChart labels={STATUSES} data={STATUSES.map((s) => asmSummary?.statusCounts?.[s] ?? orders.filter((o) => o.status === s).length)} /></div></div></div>
      </div>
      <div className="card"><div className="card-body">
        <div className="filter-bar no-print">
          <input type="text" className="form-control" placeholder="Search in reports..." value={f.q} onChange={set('q')} />
          <input type="date" className="form-control" title="From date" value={f.from} onChange={set('from')} />
          <input type="date" className="form-control" title="To date" value={f.to} onChange={set('to')} />
        </div>
        <ul className="nav nav-pills report-tabs mb-3 no-print">
          {TABS.map(([k, text]) => <li key={k} className="nav-item"><button type="button" className={`nav-link${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{text}</button></li>)}
        </ul>
        <div className="tab-content">
          <div className={pane('sales')}><h5 className="d-none d-print-block">Sales Report</h5>
            {table([...orders].sort((a, b) => b.orderDate.localeCompare(a.orderDate)), (o) => o.orderDate,
              [['Date', (o) => fmtDate(o.orderDate)], num, cust, ['Garment', (o) => o.garmentType], ['Order Value', (o) => money(o.totalAmount), END]])}</div>
          <div className={pane('monthly')}><div className="table-responsive"><table className="table"><thead><tr><th>Month</th><th className="text-end">Revenue</th></tr></thead><tbody>
            {months.map((m, i) => <tr key={m}><td>{m}</td><td className="text-end">{money(monthRev[i])}</td></tr>)}
          </tbody></table><small className="text-muted">Earlier months are sample figures; the latest month is the live payment total.</small></div></div>
          <div className={pane('orders')}>{table(orders, (o) => o.orderDate, [num, cust, ['Order Date', (o) => fmtDate(o.orderDate)], due, status])}</div>
          <div className={pane('customers')}>{table(db.customers, (c) => c.registeredOn, [
            ['Customer', (c) => c.name], ['Phone', (c) => c.phone], ['Registered', (c) => fmtDate(c.registeredOn)],
            ['Orders', (c) => orders.filter((o) => o.customerId === c.id).length],
            ['Total Spent', (c) => money(orders.filter((o) => o.customerId === c.id).reduce((a, o) => a + paid(o.id), 0)), END]])}</div>
          <div className={pane('pending')}>{table(orders.filter((o) => o.status !== 'Delivered'), (o) => o.deliveryDate, [num, cust, due, status, ['Balance', (o) => money(balance(o)), END]])}</div>
          <div className={pane('completed')}>{table(orders.filter((o) => o.status === 'Delivered'), (o) => o.deliveryDate, [num, cust, ['Delivered (due date)', (o) => fmtDate(o.deliveryDate)], ['Total', (o) => money(o.totalAmount), END]])}</div>
          <div className={pane('payments')}>{table([...payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)), (p) => p.paymentDate, [
            ['Date', (p) => fmtDate(p.paymentDate)], ['Order', (p) => getOrder(p.orderId)?.orderNumber], ['Method', (p) => p.method], ['Note', (p) => p.note], ['Amount', (p) => money(p.amount), END]])}</div>
        </div>
      </div></div>
    </>
  );
}
