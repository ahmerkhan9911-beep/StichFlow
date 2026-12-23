import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { GARMENTS, STATUSES, TAILORS } from '../data/sampleData';
import { DueBadge, OrderTimeline, StatusBadge, useConfirm, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { daysFromToday, fmtDate, matches, money, nextId, today } from '../utils';

export function OrderList() {
  useTitle('Orders');
  const { db, api, applyServerState, refreshAsm, customerName, balance, isOverdue, isDue48 } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const flash = useFlash();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [text, setText] = useState(q);
  const [range, setRange] = useState({ from: '', to: '' });

  const apply = (s) => navigate(`/Orders?${new URLSearchParams({ q: text, status: s })}`);
  const rows = db.orders
    .filter((o) => !q.trim() || [o.orderNumber, customerName(o.customerId)].some((v) => v.toLowerCase().includes(q.toLowerCase())))
    .filter((o) => !status || o.status === status)
    .sort((a, b) => b.orderDate.localeCompare(a.orderDate));

  const remove = (o) => confirm(`Delete order ${o.orderNumber} and its payments?`, async () => {
    try {
      const res = await api.deleteOrder(o.id);
      applyServerState(res);
      refreshAsm();
      flash('/Orders', 'Order deleted.');
    } catch (err) {
      flash('/Orders', null, err.message);
    }
  });

  return (
    <>
      <div className="page-head"><div><h2>Orders</h2><p className="text-muted mb-0">Track every tailoring order from booking to delivery</p></div>
        <Link className="btn btn-gold" to="/Orders/Create"><i className="bi bi-plus-lg me-1" />New Order</Link></div>
      <div className="card"><div className="card-body">
        <form className="filter-bar" onSubmit={(e) => { e.preventDefault(); apply(status); }}>
          <input type="text" className="form-control" placeholder="Search order no. or customer..." value={text} onChange={(e) => setText(e.target.value)} />
          <select className="form-select" value={status} onChange={(e) => apply(e.target.value)}><option value="">All statuses</option><Options items={STATUSES} /></select>
          <input type="date" className="form-control" title="Delivery from" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <input type="date" className="form-control" title="Delivery to" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
          <button className="btn btn-navy" type="submit"><i className="bi bi-search" /></button>
          <Link className="btn btn-light" to="/Orders">Reset</Link>
        </form>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Order #</th><th>Customer</th><th>Garment</th><th>Delivery</th><th>Total</th><th>Balance</th><th>Status</th><th className="text-end">Actions</th></tr></thead><tbody>
            {rows.filter((o) => matches(range, [], o.deliveryDate)).map((o) => (
              <tr key={o.id}>
                <td><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link></td>
                <td>{customerName(o.customerId)}</td><td>{o.garmentType}</td>
                <td>{fmtDate(o.deliveryDate)} <DueBadge overdue={isOverdue(o)} due48={isDue48(o)} /></td>
                <td>{money(o.totalAmount)}</td><td>{money(balance(o))}</td><td><StatusBadge status={o.status} /></td>
                <td className="text-end text-nowrap"><Link className="btn btn-sm btn-light" to={`/Orders/Details/${o.id}`}><i className="bi bi-eye" /></Link>{' '}
                  <Link className="btn btn-sm btn-light" to={`/Orders/Edit/${o.id}`}><i className="bi bi-pencil" /></Link>{' '}
                  <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => remove(o)}><i className="bi bi-trash" /></button></td>
              </tr>
            ))}
            {!rows.length && <tr className="empty-row"><td colSpan="8">No orders match your filters.</td></tr>}
          </tbody></table></div>
      </div></div>
    </>
  );
}

// Shared by create and edit (was _OrderForm.cshtml)
function OrderForm({ initial, submitLabel, onSave }) {
  const { db, api } = useStore();
  const { values, bind } = useForm(initial);
  const isEdit = !!initial.id;
  const total = Number(values.totalAmount) || 0;
  const advance = Number(values.advancePayment) || 0;
  const [asmBal, setAsmBal] = useState(Math.max(total - advance, 0));

  useEffect(() => {
    if (isEdit) return undefined;
    let active = true;
    const t = setTimeout(() => {
      api.calcOrder({ totalAmount: total, advancePayment: advance, orderDate: values.orderDate, deliveryDate: values.deliveryDate, status: values.status })
        .then((r) => { if (active) setAsmBal(r.balance); })
        .catch(() => { if (active) setAsmBal(Math.max(total - advance, 0)); });
    }, 150);
    return () => { active = false; clearTimeout(t); };
  }, [isEdit, total, advance, values.orderDate, values.deliveryDate, values.status, api]);

  const save = (setErrors) => {
    const errors = [];
    if (!isEdit && advance > total) errors.push('Advance cannot exceed the total amount.');
    if (values.deliveryDate < values.orderDate) errors.push('Delivery date cannot be before the order date.');
    if (errors.length) return setErrors(errors);
    return onSave({ ...values, customerId: Number(values.customerId), designId: Number(values.designId), totalAmount: total, advancePayment: advance, assignedTailor: values.assignedTailor || null }, setErrors);
  };

  return (
    <ValidatedForm onValid={save}>
      <div className="row g-3">
        <div className="col-md-4"><label className="form-label">Customer *</label><select {...bind('customerId')} className="form-select" required><option value="">Select customer</option>{db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><div className="invalid-feedback">Choose a customer.</div></div>
        <div className="col-md-4"><label className="form-label">Garment Type *</label><select {...bind('garmentType')} className="form-select" required><option value="">Select garment</option><Options items={GARMENTS} /></select><div className="invalid-feedback">Choose a garment.</div></div>
        <div className="col-md-4"><label className="form-label">Design</label><select {...bind('designId')} className="form-select"><option value="0">No design</option>{db.designs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div className="col-md-3"><label className="form-label">Order Date</label><input {...bind('orderDate')} type="date" className="form-control" required /></div>
        <div className="col-md-3"><label className="form-label">Delivery Date *</label><input {...bind('deliveryDate')} type="date" className="form-control" required /></div>
        <div className="col-md-3"><label className="form-label">Assigned Tailor</label><select {...bind('assignedTailor')} className="form-select"><option value="">Unassigned</option><Options items={TAILORS} /></select></div>
        <div className="col-md-3"><label className="form-label">Status</label><select {...bind('status')} className="form-select"><Options items={STATUSES} /></select></div>
        <div className="col-md-4"><label className="form-label">Total Amount (Rs.) *</label><input {...bind('totalAmount')} type="number" step="1" min="1" className="form-control" required /><div className="invalid-feedback">Enter a total amount.</div></div>
        {!isEdit && (
          <>
            <div className="col-md-4"><label className="form-label">Advance Payment (Rs.)</label>
              <input {...bind('advancePayment')} type="number" step="1" min="0" className="form-control" ref={(el) => el?.setCustomValidity(advance > total ? 'Advance exceeds total' : '')} />
              <div className="invalid-feedback">Advance cannot exceed the total.</div></div>
            <div className="col-md-4"><label className="form-label">Remaining Balance</label><div className="form-control bg-light fw-semibold">Rs. {asmBal.toLocaleString('en-US')}</div></div>
          </>
        )}
        <div className="col-12"><label className="form-label">Special Instructions</label><textarea {...bind('specialInstructions')} className="form-control" rows="3" /></div>
      </div>
      <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />{submitLabel}</button></div>
    </ValidatedForm>
  );
}

export function OrderCreate() {
  useTitle('New Order');
  const { api, applyServerState, refreshAsm } = useStore();
  const [params] = useSearchParams();
  const flash = useFlash();
  const initial = { customerId: params.get('customerId') ?? '', garmentType: '', designId: 0, orderDate: today(), deliveryDate: daysFromToday(7), assignedTailor: '', status: 'Pending', totalAmount: 0, advancePayment: 0, specialInstructions: '' };

  const save = async (o, setErrors) => {
    try {
      const res = await api.createOrder(o);
      applyServerState(res);
      refreshAsm();
      flash(`/Orders/Details/${res.order.id}`, `Order ${res.order.orderNumber} created (8086 balance: Rs. ${res.calculation.balance.toLocaleString('en-US')}).`);
    } catch (err) {
      setErrors([err.message]);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>Create New Order</h2><p className="text-muted mb-0">Order number is generated automatically</p></div><Link className="btn btn-light" to="/Orders">Back</Link></div>
      <div className="card"><div className="card-body"><OrderForm initial={initial} submitLabel="Create Order" onSave={save} /></div></div>
    </>
  );
}

export function OrderEdit() {
  useTitle('Edit Order');
  const { id } = useParams();
  const { getOrder, api, applyServerState, refreshAsm } = useStore();
  const flash = useFlash();
  const order = getOrder(id);
  if (!order) return <Navigate to="/Orders" replace />;

  const save = async ({ advancePayment, ...o }, setErrors) => {
    try {
      const res = await api.updateOrder(o.id, o);
      applyServerState(res);
      refreshAsm();
      flash(`/Orders/Details/${o.id}`, 'Order updated.');
    } catch (err) {
      setErrors([err.message]);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>Edit {order.orderNumber}</h2><p className="text-muted mb-0">Payments are managed from the Payments module</p></div><Link className="btn btn-light" to={`/Orders/Details/${order.id}`}>Back</Link></div>
      <div className="card"><div className="card-body"><OrderForm initial={{ ...order, assignedTailor: order.assignedTailor ?? '' }} submitLabel="Update Order" onSave={save} /></div></div>
    </>
  );
}

export function OrderDetails() {
  const { id } = useParams();
  const { db, getOrder, getDesign, customerName, paid, balance } = useStore();
  const o = getOrder(id);
  useTitle(o?.orderNumber ?? 'Order');
  if (!o) return <Navigate to="/Orders" replace />;
  const design = getDesign(o.designId);
  const pays = db.payments.filter((p) => p.orderId === o.id).sort((a, b) => a.paymentDate.localeCompare(b.paymentDate));
  const fits = db.fitFixIssues.filter((f) => f.orderId === o.id);

  return (
    <>
      <div className="page-head"><div><h2>{o.orderNumber} <StatusBadge status={o.status} /></h2><p className="text-muted mb-0">{customerName(o.customerId)} - {o.garmentType}</p></div>
        <div className="page-actions"><Link className="btn btn-outline-navy" to={`/Payments/Invoice/${o.id}`}><i className="bi bi-receipt me-1" />Invoice</Link>
          <Link className="btn btn-outline-navy" to={`/FitFix/Create?orderId=${o.id}`}><i className="bi bi-wrench-adjustable me-1" />Report Fitting Issue</Link>
          <Link className="btn btn-gold" to={`/Orders/Edit/${o.id}`}><i className="bi bi-pencil me-1" />Edit</Link></div></div>
      <div className="card mb-3"><div className="card-header">Order Tracking</div><div className="card-body"><OrderTimeline order={o} /></div></div>
      <div className="row g-3">
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Order Information</div><div className="card-body"><dl className="row mb-0">
          <dt className="col-5">Customer</dt><dd className="col-7"><Link to={`/Customers/Details/${o.customerId}`}>{customerName(o.customerId)}</Link></dd>
          <dt className="col-5">Design</dt><dd className="col-7">{design ? <Link to={`/Designs/Details/${design.id}`}>{design.name}</Link> : <span>-</span>}</dd>
          <dt className="col-5">Order date</dt><dd className="col-7">{fmtDate(o.orderDate)}</dd>
          <dt className="col-5">Delivery date</dt><dd className="col-7">{fmtDate(o.deliveryDate)}</dd>
          <dt className="col-5">Tailor</dt><dd className="col-7">{o.assignedTailor ?? 'Unassigned'}</dd>
          <dt className="col-5">Instructions</dt><dd className="col-7">{o.specialInstructions?.trim() ? o.specialInstructions : '-'}</dd></dl></div></div></div>
        <div className="col-lg-6"><div className="card h-100"><div className="card-header d-flex justify-content-between">Payment Summary <Link to={`/Payments/Create?orderId=${o.id}`} className="small">Add payment</Link></div><div className="card-body">
          <div className="d-flex justify-content-between"><span>Total</span><strong>{money(o.totalAmount)}</strong></div>
          <div className="d-flex justify-content-between"><span>Paid</span><strong className="text-success">{money(paid(o.id))}</strong></div>
          <div className="d-flex justify-content-between mb-3"><span>Balance</span><strong className="text-danger">{money(balance(o))}</strong></div>
          {pays.map((p) => <div key={p.id} className="queue-item"><div>{p.note}<div className="small text-muted">{fmtDate(p.paymentDate)} - {p.method}</div></div><span>{money(p.amount)}</span></div>)}
        </div></div></div>
        {fits.length > 0 && (
          <div className="col-12"><div className="card"><div className="card-header">FitFix Alterations</div><div className="card-body">
            {fits.map((f) => <div key={f.id} className="queue-item"><div><Link to={`/FitFix/Details/${f.id}`}>{f.description}</Link><div className="small text-muted">{f.originalMeasurement} to {f.revisedMeasurement}</div></div><StatusBadge status={f.status} /></div>)}
          </div></div></div>
        )}
      </div>
    </>
  );
}
