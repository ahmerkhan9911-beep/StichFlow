import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, StatCard, StatusBadge, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { fmtDate, matches, METHODS, money, today } from '../utils';

export function InvoiceList() {
  useTitle('Invoices');
  const { api, user } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.listPayments().then(setData).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading />;

  const { orderSummaries } = data;
  return (
    <>
      <div className="page-head">
        <div><h2>{user?.role === 'Customer' ? 'My Invoices' : 'Invoices'}</h2><p className="text-muted mb-0">View and print invoices for every order</p></div>
      </div>
      <div className="card"><div className="table-responsive"><table className="table table-hover">
        <thead><tr><th>Invoice / Order</th>{user?.role === 'Admin' && <th>Customer</th>}<th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th className="text-end">Action</th></tr></thead>
        <tbody>
          {orderSummaries.map((o) => (
            <tr key={o.id}>
              <td className="fw-semibold">{o.orderNumber}</td>
              {user?.role === 'Admin' && <td>{o.customerName}</td>}
              <td>{money(o.totalAmount)}</td>
              <td>{money(o.paidAmount)}</td>
              <td className={o.balance > 0 ? 'text-danger fw-semibold' : 'text-success'}>{money(o.balance)}</td>
              <td><StatusBadge status={o.status} /></td>
              <td className="text-end"><Link className="btn btn-sm btn-gold" to={`/Payments/Invoice/${o.id}`}><i className="bi bi-receipt me-1" />View / Print</Link></td>
            </tr>
          ))}
          {!orderSummaries.length && <tr className="empty-row"><td colSpan="7">No invoices available yet.</td></tr>}
        </tbody></table></div></div>
    </>
  );
}

export function PaymentList() {
  useTitle('Payments');
  const { api, user } = useStore();
  const isAdmin = user?.role === 'Admin';
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ q: '', status: '', from: '', to: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    api.listPayments().then(setData).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading text="Calculating 32-bit payment totals in 8086 Assembly..." />;

  const { payments, orderSummaries, totals } = data;
  const stats = [
    ['bi-cash-stack', money(totals.totalCollected), isAdmin ? 'Total Collected' : 'Total Paid'],
    ['bi-hourglass-split', money(totals.outstandingBalance), 'Outstanding Balance'],
    ['bi-percent', `${totals.progressPercent}%`, 'Payment Progress'],
    ['bi-receipt', totals.ordersWithBalance, 'Orders with Balance'],
  ];

  const rows = payments.filter((r) =>
    matches(f, [fmtDate(r.paymentDate), r.orderNumber, r.customerName, r.method, r.note, money(r.amount)], r.paymentDate, r.method)
  );

  return (
    <>
      <div className="page-head">
        <div><h2>{isAdmin ? 'Payments' : 'My Payments'}</h2><p className="text-muted mb-0">Calculated via 8086 Assembly (ADD/ADC, SUB/SBB, MUL/DIV)</p></div>
        {isAdmin && <Link className="btn btn-gold" to="/Payments/Create"><i className="bi bi-plus-lg me-1" />Add Payment</Link>}
      </div>
      <div className="row g-3 mb-4">
        {stats.map(([icon, value, label]) => <div key={label} className="col-6 col-lg-3"><StatCard icon={icon} value={value} label={label} small /></div>)}
      </div>
      <div className="card mb-3"><div className="card-header">Order Payment Details</div><div className="table-responsive"><table className="table table-hover">
        <thead><tr><th>Order</th>{isAdmin && <th>Customer</th>}<th>Total</th><th>Paid</th><th>Balance</th><th style={{ width: 150 }}>Progress</th><th></th></tr></thead>
        <tbody>
          {orderSummaries.map((o) => (
            <tr key={o.id}>
              <td><Link to={`/Orders/Details/${o.id}`}>{o.orderNumber}</Link></td>
              {isAdmin && <td>{o.customerName}</td>}
              <td>{money(o.totalAmount)}</td>
              <td>{money(o.paidAmount)}</td>
              <td className={o.balance > 0 ? 'text-danger fw-semibold' : 'text-success'}>{money(o.balance)}</td>
              <td><div className="progress" style={{ height: 8 }}><div className="progress-bar" style={{ width: `${o.progressPercent}%`, background: 'var(--gold)' }} /></div></td>
              <td className="text-end text-nowrap">
                <Link className="btn btn-sm btn-light" to={`/Payments/Invoice/${o.id}`} title="Invoice"><i className="bi bi-receipt" /></Link>{' '}
                {isAdmin && o.balance > 0 && o.status !== 'Rejected' && <Link className="btn btn-sm btn-gold" to={`/Payments/Create?orderId=${o.id}`}>Pay</Link>}
              </td>
            </tr>
          ))}
          {!orderSummaries.length && <tr className="empty-row"><td colSpan="7">No orders yet.</td></tr>}
        </tbody></table></div></div>
      <div className="card"><div className="card-header">Payment History</div><div className="card-body">
        <div className="filter-bar">
          <input type="text" className="form-control" placeholder="Search payments..." value={f.q} onChange={set('q')} />
          <select className="form-select" value={f.status} onChange={set('status')}><option value="">All methods</option><Options items={METHODS} /></select>
          <input type="date" className="form-control" value={f.from} onChange={set('from')} />
          <input type="date" className="form-control" value={f.to} onChange={set('to')} />
        </div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Date</th><th>Order</th>{isAdmin && <th>Customer</th>}<th>Method</th><th>Note</th><th className="text-end">Amount</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}><td>{fmtDate(r.paymentDate)}</td><td>{r.orderNumber}</td>{isAdmin && <td>{r.customerName}</td>}<td>{r.method}</td><td>{r.note}</td><td className="text-end fw-semibold">{money(r.amount)}</td></tr>
            ))}
            {!rows.length && <tr className="empty-row"><td colSpan="6">No payment records found.</td></tr>}
          </tbody></table></div>
      </div></div>
    </>
  );
}

export function PaymentCreate() {
  useTitle('Add Payment');
  const { api, loadNotifications } = useStore();
  const [params] = useSearchParams();
  const flash = useFlash();
  const [summaries, setSummaries] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.listPayments().then((r) => setSummaries(r.orderSummaries.filter((o) => o.balance > 0 && o.status !== 'Rejected'))).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!summaries) return <Loading />;

  return <PaymentCreateInner open={summaries} wanted={params.get('orderId')} api={api} flash={flash} loadNotifications={loadNotifications} />;
}

function PaymentCreateInner({ open, wanted, api, flash, loadNotifications }) {
  const { values, bind } = useForm({ orderId: open.some((o) => String(o.id) === wanted) ? wanted : '', amount: '', method: 'Cash', paymentDate: today(), note: '' });
  const selected = open.find((o) => String(o.id) === String(values.orderId));
  const bal = selected ? selected.balance : 0;

  const save = async (setErrors) => {
    try {
      const res = await api.createPayment({
        orderId: Number(values.orderId),
        amount: Number(values.amount),
        method: values.method,
        paymentDate: values.paymentDate || today(),
        note: values.note,
      });
      loadNotifications();
      flash(`/Payments/Invoice/${values.orderId}`, res.message);
    } catch (e) { setErrors([e.message]); }
  };

  return (
    <>
      <div className="page-head"><div><h2>Add Payment</h2><p className="text-muted mb-0">Validated by 8086 Assembly (CMP/JA): cannot exceed remaining balance</p></div><Link className="btn btn-light" to="/Payments">Back</Link></div>
      <div className="card" style={{ maxWidth: 720 }}><div className="card-body">
        <ValidatedForm summary="ModelOnly" onValid={save}>
          <div className="row g-3">
            <div className="col-12"><label className="form-label">Order *</label>
              <select {...bind('orderId')} className="form-select" required><option value="">Select order</option>
                {open.map((o) => <option key={o.id} value={o.id}>{o.orderNumber} - {o.customerName} (balance {money(o.balance)})</option>)}
              </select>
              <div className="form-text">{bal ? `Remaining balance: Rs. ${bal.toLocaleString('en-US')}` : 'Select an order to see its balance.'}</div>
            </div>
            <div className="col-md-4"><label className="form-label">Amount (Rs.) *</label><input {...bind('amount')} type="number" min="1" step="1" className="form-control" required /></div>
            <div className="col-md-4"><label className="form-label">Payment Method</label><select {...bind('method')} className="form-select"><Options items={METHODS} /></select></div>
            <div className="col-md-4"><label className="form-label">Payment Date</label><input {...bind('paymentDate')} type="date" className="form-control" required /></div>
            <div className="col-12"><label className="form-label">Note</label><input {...bind('note')} className="form-control" placeholder="Advance / installment / final payment" /></div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-check-circle me-1" />Record Payment</button></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function Invoice() {
  const { id } = useParams();
  const { api } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.getInvoice(id).then(setData).catch((e) => setErr(e.message));
  }, [id, api]);

  useTitle(`Invoice ${data?.order?.orderNumber ?? ''}`);
  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading />;

  const { order: o, payments, calculation } = data;
  const c = o.customer;
  const d = o.design;

  return (
    <>
      <div className="page-head no-print"><div><h2>Invoice</h2></div>
        <div className="page-actions">
          <button type="button" className="btn btn-navy" onClick={() => window.print()}><i className="bi bi-printer me-1" />Print / Download PDF</button>
          <Link className="btn btn-light" to={`/Orders/Details/${o.id}`}>Back to order</Link>
        </div>
      </div>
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
          <tbody><tr><td>{o.garmentType}</td><td>{d?.name ?? '-'}</td><td>{o.customization || o.specialInstructions || '-'}</td><td className="text-end">{money(o.totalAmount)}</td></tr></tbody></table>
        <div className="row justify-content-end"><div className="col-md-5">
          <div className="d-flex justify-content-between"><span>Total Amount</span><strong>{money(o.totalAmount)}</strong></div>
          <div className="d-flex justify-content-between"><span>Total Paid ({calculation.progressPercent}%)</span><strong>{money(calculation.totalPaid)}</strong></div>
          <hr /><div className="d-flex justify-content-between fs-5"><span>Remaining Balance</span><strong style={{ color: 'var(--navy)' }}>{money(calculation.balance)}</strong></div>
        </div></div>
        <h6 className="form-section mt-4">Payment History</h6>
        <table className="table table-sm"><thead><tr><th>Date</th><th>Method</th><th>Note</th><th className="text-end">Amount</th></tr></thead><tbody>
          {payments.map((p) => <tr key={p.id}><td>{fmtDate(p.paymentDate)}</td><td>{p.method}</td><td>{p.note}</td><td className="text-end">{money(p.amount)}</td></tr>)}
          {!payments.length && <tr><td colSpan="4" className="text-muted text-center">No payments recorded.</td></tr>}
        </tbody></table>
        <p className="text-center text-muted small mt-4 mb-0">Calculated via StitchFlow Pro 8086 Assembly Engine ({calculation.asm.instructionsExecuted} instructions). Thank you!</p>
      </div>
    </>
  );
}
