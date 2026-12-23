import { useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { METHODS } from '../data/sampleData';
import { StatCard, StatusBadge, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { fmtDate, matches, money, nextId, today } from '../utils';

export function PaymentList() {
  useTitle('Payments');
  const { db, getOrder, customerName, paid, balance } = useStore();
  const [f, setF] = useState({ q: '', status: '', from: '', to: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const payments = [...db.payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  const sum = (list) => list.reduce((a, p) => a + p.amount, 0);
  const stats = [
    ['bi-cash-stack', money(sum(payments)), 'Total Collected'],
    ['bi-hourglass-split', money(db.orders.reduce((a, o) => a + balance(o), 0)), 'Outstanding Balance'],
    ['bi-calendar-month', money(sum(payments.filter((p) => p.paymentDate.slice(0, 7) === today().slice(0, 7)))), 'Collected This Month'],
    ['bi-receipt', db.orders.filter((o) => balance(o) > 0).length, 'Orders with Balance'],
  ];
  const rows = payments.map((p) => { const o = getOrder(p.orderId); return { ...p, orderNumber: o?.orderNumber, customer: o ? customerName(o.customerId) : '-' }; })
    .filter((r) => matches(f, [fmtDate(r.paymentDate), r.orderNumber, r.customer, r.method, r.note, money(r.amount)], r.paymentDate, r.method));

  return (
    <>
      <div className="page-head"><div><h2>Payments</h2><p className="text-muted mb-0">Advance payments, balances and payment history</p></div>
        <Link className="btn btn-gold" to="/Payments/Create"><i className="bi bi-plus-lg me-1" />Add Payment</Link></div>
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} small /></div>)}
      </div>
      <div className="card mb-3"><div className="card-header">Customer Payment Details</div><div className="table-responsive"><table className="table table-hover">
        <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Paid</th><th>Balance</th><th style={{ width: 150 }}>Progress</th><th></th></tr></thead><tbody>
          {[...db.orders].sort((a, b) => balance(b) - balance(a)).map((o) => (
            <tr key={o.id}><td><Link to={`/Orders/Details/${o.id}`}>{o.orderNumber}</Link></td><td>{customerName(o.customerId)}</td><td>{money(o.totalAmount)}</td><td>{money(paid(o.id))}</td>
              <td className={balance(o) > 0 ? 'text-danger fw-semibold' : 'text-success'}>{money(balance(o))}</td>
              <td><div className="progress" style={{ height: 8 }}><div className="progress-bar" style={{ width: `${Math.trunc((paid(o.id) * 100) / o.totalAmount)}%`, background: 'var(--gold)' }} /></div></td>
              <td className="text-end text-nowrap"><Link className="btn btn-sm btn-light" to={`/Payments/Invoice/${o.id}`} title="Invoice"><i className="bi bi-receipt" /></Link>{' '}
                {balance(o) > 0 && <Link className="btn btn-sm btn-gold" to={`/Payments/Create?orderId=${o.id}`}>Pay</Link>}</td></tr>
          ))}
        </tbody></table></div></div>
      <div className="card"><div className="card-header">Payment History</div><div className="card-body">
        <div className="filter-bar">
          <input type="text" className="form-control" placeholder="Search payments..." value={f.q} onChange={set('q')} />
          <select className="form-select" value={f.status} onChange={set('status')}><option value="">All methods</option><Options items={METHODS} /></select>
          <input type="date" className="form-control" value={f.from} onChange={set('from')} /><input type="date" className="form-control" value={f.to} onChange={set('to')} />
        </div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Date</th><th>Order</th><th>Customer</th><th>Method</th><th>Note</th><th className="text-end">Amount</th></tr></thead><tbody>
            {rows.map((r) => <tr key={r.id}><td>{fmtDate(r.paymentDate)}</td><td>{r.orderNumber}</td><td>{r.customer}</td><td>{r.method}</td><td>{r.note}</td><td className="text-end fw-semibold">{money(r.amount)}</td></tr>)}
          </tbody></table></div>
      </div></div>
    </>
  );
}

export function PaymentCreate() {
  useTitle('Add Payment');
  const { db, api, applyServerState, refreshAsm, getOrder, customerName, balance } = useStore();
  const [params] = useSearchParams();
  const flash = useFlash();
  const open = db.orders.filter((o) => balance(o) > 0);
  const wanted = params.get('orderId');
  const { values, bind } = useForm({ orderId: open.some((o) => String(o.id) === wanted) ? wanted : '', amount: 0, method: 'Cash', paymentDate: today(), note: '' });

  const order = getOrder(values.orderId);
  const bal = order ? balance(order) : 0;
  const amount = Number(values.amount) || 0;
  let problem = '';
  if (amount > bal && bal > 0) problem = `Amount cannot exceed Rs. ${bal.toLocaleString('en-US')}.`;
  else if (values.amount !== '' && amount <= 0) problem = 'Amount must be greater than zero.';

  const save = async (setErrors) => {
    const orderId = Number(values.orderId);
    try {
      const res = await api.createPayment({ ...values, orderId, amount, paymentDate: values.paymentDate || today() });
      applyServerState(res);
      refreshAsm();
      flash(`/Payments/Invoice/${orderId}`, `Payment recorded (8086 remaining balance: Rs. ${res.calculation.balance.toLocaleString('en-US')}).`);
    } catch (err) {
      setErrors([err.message]);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>Add Payment</h2><p className="text-muted mb-0">Payments cannot exceed the remaining balance</p></div><Link className="btn btn-light" to="/Payments">Back</Link></div>
      <div className="card" style={{ maxWidth: 720 }}><div className="card-body"><ValidatedForm onValid={save}>
        <div className="row g-3">
          <div className="col-12"><label className="form-label">Order *</label>
            <select {...bind('orderId')} className="form-select" required><option value="">Select order</option>
              {open.map((o) => <option key={o.id} value={o.id}>{o.orderNumber} - {customerName(o.customerId)} (balance {money(balance(o))})</option>)}
            </select><div className="invalid-feedback">Select an order.</div><div className="form-text">{bal ? `Remaining balance: Rs. ${bal.toLocaleString('en-US')}` : 'Select an order to see its balance.'}</div></div>
          <div className="col-md-4"><label className="form-label">Amount (Rs.) *</label>
            <input {...bind('amount')} type="number" min="1" max={bal || undefined} step="1" className="form-control" required ref={(el) => el?.setCustomValidity(problem)} />
            <div className="invalid-feedback">{problem || 'Please enter a valid amount.'}</div></div>
          <div className="col-md-4"><label className="form-label">Payment Method</label><select {...bind('method')} className="form-select"><Options items={METHODS} /></select></div>
          <div className="col-md-4"><label className="form-label">Payment Date</label><input {...bind('paymentDate')} type="date" className="form-control" required /></div>
          <div className="col-12"><label className="form-label">Note</label><input {...bind('note')} className="form-control" placeholder="Advance / installment / final payment" /></div>
        </div>
        <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-check-circle me-1" />Record Payment</button></div>
      </ValidatedForm></div></div>
    </>
  );
}

export function Invoice() {
  const { id } = useParams();
  const { db, getOrder, getCustomer, getDesign, paid, balance } = useStore();
  const o = getOrder(id);
  useTitle(`Invoice ${o?.orderNumber ?? ''}`);
  if (!o) return <Navigate to="/Payments" replace />;
  const c = getCustomer(o.customerId);
  const d = getDesign(o.designId);
  const pays = db.payments.filter((p) => p.orderId === o.id).sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));

  return (
    <>
      <div className="page-head no-print"><div><h2>Invoice</h2></div><div className="page-actions"><button type="button" className="btn btn-navy" onClick={() => window.print()}><i className="bi bi-printer me-1" />Print Invoice</button><Link className="btn btn-light" to={`/Orders/Details/${o.id}`}>Back to order</Link></div></div>
      <div className="invoice">
        <div className="invoice-head">
          <div className="d-flex gap-3 align-items-center"><span className="brand-mark"><i className="bi bi-scissors" /></span><div><h3 className="mb-0">StitchFlow <span style={{ color: 'var(--gold)' }}>Pro</span></h3><small className="text-muted">Tailoring &amp; Boutique<br />Gulberg III, Lahore &middot; 0300-0000000 &middot; info@stitchflow.pk</small></div></div>
          <div className="text-end"><h4 className="mb-1">INVOICE</h4><div>#{o.orderNumber}</div><small className="text-muted">Date: {fmtDate(today())}</small></div>
        </div>
        <div className="row mb-4">
          <div className="col-6"><small className="text-muted">BILLED TO</small><div className="fw-semibold">{c?.name}</div><div className="small">{c?.phone}<br />{c?.address}</div></div>
          <div className="col-6 text-end"><small className="text-muted">ORDER</small><div>Order date: {fmtDate(o.orderDate)}</div><div>Delivery: {fmtDate(o.deliveryDate)}</div><StatusBadge status={o.status} /></div>
        </div>
        <table className="table"><thead><tr><th>Garment</th><th>Design</th><th>Instructions</th><th className="text-end">Amount</th></tr></thead>
          <tbody><tr><td>{o.garmentType}</td><td>{d?.name ?? '-'}</td><td>{o.specialInstructions}</td><td className="text-end">{money(o.totalAmount)}</td></tr></tbody></table>
        <div className="row justify-content-end"><div className="col-md-5">
          <div className="d-flex justify-content-between"><span>Total Amount</span><strong>{money(o.totalAmount)}</strong></div>
          <div className="d-flex justify-content-between"><span>Advance / Paid</span><strong>{money(paid(o.id))}</strong></div>
          <hr /><div className="d-flex justify-content-between fs-5"><span>Remaining Balance</span><strong style={{ color: 'var(--navy)' }}>{money(balance(o))}</strong></div>
        </div></div>
        <h6 className="form-section mt-4">Payment History</h6>
        <table className="table table-sm"><thead><tr><th>Date</th><th>Method</th><th>Note</th><th className="text-end">Amount</th></tr></thead><tbody>
          {pays.map((p) => <tr key={p.id}><td>{fmtDate(p.paymentDate)}</td><td>{p.method}</td><td>{p.note}</td><td className="text-end">{money(p.amount)}</td></tr>)}
          {!pays.length && <tr><td colSpan="4" className="text-muted text-center">No payments recorded.</td></tr>}
        </tbody></table>
        <p className="text-center text-muted small mt-4 mb-0">Thank you for choosing StitchFlow Pro. Please bring this invoice at the time of delivery.</p>
      </div>
    </>
  );
}
