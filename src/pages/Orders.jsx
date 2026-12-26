import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, OrderTimeline, StatusBadge, useConfirm, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { ADMIN_NEXT, daysFromToday, fmtDate, fmtDateTime, GARMENTS, matches, MEAS_FIELDS, money, ORDER_STATUSES, spaced, TAILOR_NEXT, today, toUnit } from '../utils';

export function OrderTracking() {
  useTitle('Order Tracking');
  const { api } = useStore();
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.listOrders().then((r) => setOrders(r.orders)).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!orders) return <Loading />;

  const active = orders.filter((o) => o.status !== 'Completed');
  return (
    <>
      <div className="page-head">
        <div><h2>Order Tracking</h2><p className="text-muted mb-0">Live stage-by-stage progress of your orders</p></div>
        <Link className="btn btn-gold" to="/Orders/Create"><i className="bi bi-plus-lg me-1" />Place Order</Link>
      </div>
      {active.map((o) => (
        <div key={o.id} className="card mb-3">
          <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link> &middot; {o.garmentType}</div>
            <div><small className="text-muted me-2">Target delivery: {fmtDate(o.deliveryDate)}</small><StatusBadge status={o.status} /></div>
          </div>
          <div className="card-body"><OrderTimeline order={o} /></div>
        </div>
      ))}
      {!active.length && <div className="card"><div className="card-body text-center text-muted py-5">No active orders to track right now.</div></div>}
    </>
  );
}

export function OrderList() {
  useTitle('Orders');
  const { api, user } = useStore();
  const isAdmin = user?.role === 'Admin';
  const isCustomer = user?.role === 'Customer';
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const flash = useFlash();
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');

  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [text, setText] = useState(q);
  const [range, setRange] = useState({ from: '', to: '' });

  const load = () => api.listOrders().then((r) => setOrders(r.orders)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = (s) => navigate(`/Orders?${new URLSearchParams({ q: text, status: s })}`);

  const remove = (o) => confirm(`Delete order ${o.orderNumber} and its payments?`, async () => {
    try {
      await api.deleteOrder(o.id);
      await load();
      flash('/Orders', 'Order deleted.');
    } catch (e) { flash('/Orders', null, e.message); }
  });

  if (err) return <ErrorAlert error={err} />;
  if (!orders) return <Loading />;

  const rows = orders
    .filter((o) => !q.trim() || [o.orderNumber, o.customer?.name || '', o.garmentType].some((v) => v.toLowerCase().includes(q.toLowerCase())))
    .filter((o) => !status || o.status === status)
    .filter((o) => matches(range, [], o.deliveryDate));

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{user?.role === 'Tailor' ? 'Assigned Orders' : isCustomer ? 'My Orders' : 'Orders'}</h2>
          <p className="text-muted mb-0">{isCustomer ? 'Track all your tailoring orders from booking to delivery' : user?.role === 'Tailor' ? 'Orders assigned to you' : 'Manage, approve, assign & track every order'}</p>
        </div>
        {(isAdmin || isCustomer) && <Link className="btn btn-gold" to="/Orders/Create"><i className="bi bi-plus-lg me-1" />{isCustomer ? 'Place Order' : 'New Order'}</Link>}
      </div>
      <div className="card"><div className="card-body">
        <form className="filter-bar" onSubmit={(e) => { e.preventDefault(); apply(status); }}>
          <input type="text" className="form-control" placeholder="Search order no. or customer..." value={text} onChange={(e) => setText(e.target.value)} />
          <select className="form-select" value={status} onChange={(e) => apply(e.target.value)}><option value="">All statuses</option><Options items={ORDER_STATUSES} /></select>
          <input type="date" className="form-control" title="Delivery from" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <input type="date" className="form-control" title="Delivery to" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
          <button className="btn btn-navy" type="submit"><i className="bi bi-search" /></button>
          <Link className="btn btn-light" to="/Orders">Reset</Link>
        </form>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Order #</th>{!isCustomer && <th>Customer</th>}<th>Garment</th><th>Tailor</th><th>Delivery</th>{user?.role !== 'Tailor' && <><th>Total</th><th>Balance</th></>}<th>Status</th><th className="text-end">Actions</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td><Link to={`/Orders/Details/${o.id}`} className="fw-semibold">{o.orderNumber}</Link></td>
                {!isCustomer && <td>{o.customer?.name || '-'}</td>}
                <td>{o.garmentType}</td>
                <td>{o.tailor?.name || 'Unassigned'}</td>
                <td>{fmtDate(o.deliveryDate)}</td>
                {user?.role !== 'Tailor' && <><td>{money(o.totalAmount)}</td><td>{money(o.balance)}</td></>}
                <td><StatusBadge status={o.status} /></td>
                <td className="text-end text-nowrap">
                  <Link className="btn btn-sm btn-light" to={`/Orders/Details/${o.id}`}><i className="bi bi-eye" /></Link>{' '}
                  {isAdmin && (
                    <>
                      <Link className="btn btn-sm btn-light" to={`/Orders/Edit/${o.id}`}><i className="bi bi-pencil" /></Link>{' '}
                      <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => remove(o)}><i className="bi bi-trash" /></button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr className="empty-row"><td colSpan="9">No orders match your filters.</td></tr>}
          </tbody></table></div>
      </div></div>
    </>
  );
}

export function OrderCreate() {
  useTitle('Place Order');
  const { api, user, loadNotifications } = useStore();
  const isAdmin = user?.role === 'Admin';
  const [params] = useSearchParams();
  const flash = useFlash();
  const [designs, setDesigns] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [savedMeas, setSavedMeas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    const jobs = [api.listDesigns(), api.listMeasurements()];
    if (isAdmin) jobs.push(api.listCustomers());
    Promise.all(jobs)
      .then(([dRes, mRes, cRes]) => {
        setDesigns(dRes.designs || []);
        setSavedMeas(mRes.measurements || []);
        if (cRes) setCustomers(cRes.customers || []);
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [api, isAdmin]);

  if (err) return <ErrorAlert error={err} />;
  if (loading) return <Loading />;

  return (
    <OrderCreateForm
      user={user}
      isAdmin={isAdmin}
      designs={designs}
      customers={customers}
      savedMeas={savedMeas}
      preDesignId={params.get('designId') || ''}
      preCustomerId={params.get('customerId') || (user?.customerId ? String(user.customerId) : '')}
      api={api}
      flash={flash}
      loadNotifications={loadNotifications}
    />
  );
}

function OrderCreateForm({ user, isAdmin, designs, customers, savedMeas, preDesignId, preCustomerId, api, flash, loadNotifications }) {
  const preDesign = designs.find((d) => String(d.id) === String(preDesignId));
  const { values, bind } = useForm({
    customerId: preCustomerId,
    designId: preDesignId,
    garmentType: preDesign?.category || '',
    orderDate: today(),
    deliveryDate: daysFromToday(10),
    totalAmount: preDesign?.price || 6500,
    advancePayment: 0,
    customization: '',
    specialInstructions: '',
    measurementMethod: savedMeas.length ? 'Existing' : 'New',
    measurementId: savedMeas[0]?.id ? String(savedMeas[0].id) : '',
  });
  const [unit, setUnit] = useState('in');
  const [newM, setNewM] = useState({ ...Object.fromEntries(MEAS_FIELDS.map((f) => [f, ''])), notes: '' });
  const [asmBal, setAsmBal] = useState(Math.max((Number(values.totalAmount) || 0) - (Number(values.advancePayment) || 0), 0));

  const selectedDesign = designs.find((d) => String(d.id) === String(values.designId));
  const effectiveTotal = Number(values.totalAmount) || selectedDesign?.price || 0;
  const effectiveAdvance = isAdmin ? (Number(values.advancePayment) || 0) : 0;

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      api.calcOrder({ totalAmount: effectiveTotal, advancePayment: effectiveAdvance, orderDate: values.orderDate, deliveryDate: values.deliveryDate })
        .then((r) => { if (active) setAsmBal(r.balance); })
        .catch(() => {});
    }, 200);
    return () => { active = false; clearTimeout(t); };
  }, [effectiveTotal, effectiveAdvance, values.orderDate, values.deliveryDate, api]);

  const customerMeasurements = savedMeas.filter((m) =>
    !isAdmin || !values.customerId || String(m.customerId) === String(values.customerId)
  );

  const save = async (setErrors) => {
    try {
      const payload = {
        customerId: isAdmin ? Number(values.customerId) : user.customerId,
        designId: values.designId ? Number(values.designId) : null,
        garmentType: values.garmentType || selectedDesign?.category,
        orderDate: values.orderDate,
        deliveryDate: values.deliveryDate,
        totalAmount: effectiveTotal,
        advancePayment: effectiveAdvance,
        customization: values.customization,
        specialInstructions: values.specialInstructions,
        measurementMethod: values.measurementMethod,
        measurementId: values.measurementMethod === 'Existing' ? (values.measurementId ? Number(values.measurementId) : null) : null,
        newMeasurements: values.measurementMethod === 'New' ? { ...newM, inputUnit: unit } : null,
      };
      const res = await api.createOrder(payload);
      loadNotifications();
      flash(`/Orders/Details/${res.order.id}`, `${res.message} (8086 balance: ${money(res.calculation.balance)})`);
    } catch (e) { setErrors([e.message]); }
  };

  return (
    <>
      <div className="page-head"><div><h2>{isAdmin ? 'Create New Order' : 'Place Custom Order'}</h2><p className="text-muted mb-0">Choose a design, customization &amp; measurement method</p></div><Link className="btn btn-light" to="/Orders">Back</Link></div>
      <div className="card"><div className="card-body">
        <ValidatedForm summary="ModelOnly" onValid={save}>
          <div className="row g-3">
            {isAdmin && (
              <div className="col-md-4"><label className="form-label">Customer *</label>
                <select {...bind('customerId')} className="form-select" required><option value="">Select customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </div>
            )}
            <div className="col-md-4"><label className="form-label">Design</label>
              <select {...bind('designId')} className="form-select">
                <option value="">Custom / No design</option>
                {designs.map((d) => <option key={d.id} value={d.id}>{d.name} ({money(d.price)})</option>)}
              </select>
            </div>
            <div className="col-md-4"><label className="form-label">Garment Type *</label>
              <select {...bind('garmentType')} className="form-select" required><option value="">Select garment</option><Options items={GARMENTS} /></select>
            </div>
            <div className="col-md-3"><label className="form-label">Order Date</label><input {...bind('orderDate')} type="date" className="form-control" required /></div>
            <div className="col-md-3"><label className="form-label">Preferred Delivery *</label><input {...bind('deliveryDate')} type="date" className="form-control" required /></div>
            <div className="col-md-3"><label className="form-label">Total Amount (Rs.) *</label><input {...bind('totalAmount')} type="number" min="1" step="1" className="form-control" required readOnly={!isAdmin && !!selectedDesign} /></div>
            {isAdmin ? (
              <>
                <div className="col-md-3"><label className="form-label">Advance Payment (Rs.)</label><input {...bind('advancePayment')} type="number" min="0" step="1" className="form-control" /></div>
                <div className="col-md-4"><label className="form-label">8086 Remaining Balance</label><div className="form-control bg-light fw-semibold">{money(asmBal)}</div></div>
              </>
            ) : (
              <div className="col-md-3"><label className="form-label">Estimated Total</label><div className="form-control bg-light fw-semibold">{money(effectiveTotal)}</div></div>
            )}
            <div className="col-12"><label className="form-label">Customization Options</label><input {...bind('customization')} className="form-control" placeholder="e.g. Collar style, cuff buttons, embroidery preference" /></div>
            <div className="col-12"><label className="form-label">Special Instructions</label><textarea {...bind('specialInstructions')} className="form-control" rows="2" /></div>
          </div>

          <h5 className="form-section">Measurements</h5>
          <div className="d-flex gap-3 mb-3">
            <div className="form-check">
              <input className="form-check-input" type="radio" id="mExist" checked={values.measurementMethod === 'Existing'} onChange={() => bind('measurementMethod').onChange({ target: { value: 'Existing' } })} />
              <label className="form-check-label" htmlFor="mExist"><strong>Existing Saved Measurements</strong></label>
            </div>
            <div className="form-check">
              <input className="form-check-input" type="radio" id="mNew" checked={values.measurementMethod === 'New'} onChange={() => bind('measurementMethod').onChange({ target: { value: 'New' } })} />
              <label className="form-check-label" htmlFor="mNew"><strong>Enter New Measurements</strong></label>
            </div>
          </div>

          {values.measurementMethod === 'Existing' ? (
            <div className="row g-3">
              <div className="col-md-6">
                <select {...bind('measurementId')} className="form-select">
                  <option value="">Select saved measurement</option>
                  {customerMeasurements.map((m) => (
                    <option key={m.id} value={m.id}>{m.garmentType} v{m.version} ({fmtDate(m.measurementDate)}) — Chest {m.Chest}&quot;, Waist {m.Waist}&quot;</option>
                  ))}
                </select>
                {!customerMeasurements.length && <div className="form-text text-warning">No saved measurements found. Choose &ldquo;Enter New Measurements&rdquo;.</div>}
              </div>
            </div>
          ) : (
            <>
              <div className="mb-2 d-flex justify-content-between align-items-center">
                <small className="text-muted">Need help? See the <Link to="/Measurements/Guide" target="_blank">Measurement Guide</Link>.</small>
                <div className="btn-group">
                  <button type="button" className={`btn btn-sm ${unit === 'in' ? 'btn-navy' : 'btn-outline-navy'}`} onClick={() => setUnit('in')}>Inches</button>
                  <button type="button" className={`btn btn-sm ${unit === 'cm' ? 'btn-navy' : 'btn-outline-navy'}`} onClick={() => setUnit('cm')}>CM</button>
                </div>
              </div>
              <div className="row g-3">
                {MEAS_FIELDS.map((f) => (
                  <div key={f} className="col-6 col-md-3">
                    <label className="form-label">{spaced(f)} ({unit})</label>
                    <input type="number" step="0.25" min="0" className="form-control" value={newM[f]} onChange={(e) => setNewM({ ...newM, [f]: e.target.value })} />
                  </div>
                ))}
                <div className="col-12"><label className="form-label">Measurement Notes</label><input className="form-control" value={newM.notes} onChange={(e) => setNewM({ ...newM, notes: e.target.value })} placeholder="Fit preference (loose / slim / relaxed)" /></div>
              </div>
            </>
          )}

          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-check-circle me-1" />{isAdmin ? 'Create Order' : 'Submit Order'}</button></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function OrderEdit() {
  useTitle('Edit Order');
  const { id } = useParams();
  const { api } = useStore();
  const flash = useFlash();
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.getOrder(id).then((r) => setOrder(r.order)).catch((e) => setErr(e.message));
  }, [id, api]);

  if (err) return <ErrorAlert error={err} />;
  if (!order) return <Loading />;
  return <OrderEditInner order={order} api={api} flash={flash} />;
}

function OrderEditInner({ order, api, flash }) {
  const { values, bind } = useForm({
    garmentType: order.garmentType,
    orderDate: order.orderDate,
    deliveryDate: order.deliveryDate,
    totalAmount: order.totalAmount,
    customization: order.customization || '',
    specialInstructions: order.specialInstructions || '',
  });
  const save = async (setErrors) => {
    try {
      await api.updateOrder(order.id, { ...values, totalAmount: Number(values.totalAmount) });
      flash(`/Orders/Details/${order.id}`, 'Order updated.');
    } catch (e) { setErrors([e.message]); }
  };
  return (
    <>
      <div className="page-head"><div><h2>Edit {order.orderNumber}</h2><p className="text-muted mb-0">Payments and status transitions are managed from order details</p></div><Link className="btn btn-light" to={`/Orders/Details/${order.id}`}>Back</Link></div>
      <div className="card"><div className="card-body">
        <ValidatedForm summary="ModelOnly" onValid={save}>
          <div className="row g-3">
            <div className="col-md-4"><label className="form-label">Garment Type</label><select {...bind('garmentType')} className="form-select"><Options items={GARMENTS} /></select></div>
            <div className="col-md-4"><label className="form-label">Order Date</label><input {...bind('orderDate')} type="date" className="form-control" /></div>
            <div className="col-md-4"><label className="form-label">Delivery Date</label><input {...bind('deliveryDate')} type="date" className="form-control" /></div>
            <div className="col-md-4"><label className="form-label">Total Amount (Rs.)</label><input {...bind('totalAmount')} type="number" min="1" className="form-control" /></div>
            <div className="col-md-8"><label className="form-label">Customization</label><input {...bind('customization')} className="form-control" /></div>
            <div className="col-12"><label className="form-label">Special Instructions</label><textarea {...bind('specialInstructions')} className="form-control" rows="2" /></div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />Update Order</button></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function OrderDetails() {
  const { id } = useParams();
  const { api, user, loadNotifications } = useStore();
  const flash = useFlash();
  const isAdmin = user?.role === 'Admin';
  const isTailor = user?.role === 'Tailor';
  const isCustomer = user?.role === 'Customer';

  const [data, setData] = useState(null);
  const [tailors, setTailors] = useState([]);
  const [assignId, setAssignId] = useState('');
  const [delivDate, setDelivDate] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const res = await api.getOrder(id);
      setData(res);
      setAssignId(res.order.assignedTailorId ? String(res.order.assignedTailorId) : '');
      setDelivDate(res.order.deliveryDate || '');
      if (isAdmin) {
        const t = await api.listTailors();
        setTailors(t.tailors.filter((x) => x.isActive));
      }
    } catch (e) { setErr(e.message); }
  };
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useTitle(data?.order?.orderNumber ?? 'Order');
  if (err && !data) return <ErrorAlert error={err} />;
  if (!data) return <Loading />;

  const { order: o, payments, review, calculation } = data;
  const allowedNext = isAdmin ? (ADMIN_NEXT[o.status] || []) : isTailor ? (TAILOR_NEXT[o.status] || []) : [];

  const doApprove = async (action) => {
    try {
      await api.reviewOrder(o.id, { action, deliveryDate: delivDate, rejectionReason: rejectReason });
      await load(); loadNotifications();
      flash(`/Orders/Details/${o.id}`, `Order ${action === 'reject' ? 'rejected' : 'approved'}.`);
    } catch (e) { setErr(e.message); }
  };

  const doAssign = async () => {
    try {
      await api.assignTailor(o.id, { tailorId: Number(assignId), deliveryDate: delivDate });
      await load(); loadNotifications();
      flash(`/Orders/Details/${o.id}`, 'Tailor assigned.');
    } catch (e) { setErr(e.message); }
  };

  const doStatus = async (status) => {
    try {
      await api.updateOrderStatus(o.id, { status, note: statusNote });
      setStatusNote('');
      await load(); loadNotifications();
      flash(`/Orders/Details/${o.id}`, `Moved to ${status}.`);
    } catch (e) { setErr(e.message); }
  };

  const doReview = async (e) => {
    e.preventDefault();
    try {
      await api.createReview({ orderId: o.id, rating: Number(rating), comment });
      await load(); loadNotifications();
      flash(`/Orders/Details/${o.id}`, 'Thank you for your review!');
    } catch (ex) { setErr(ex.message); }
  };

  return (
    <>
      <div className="page-head">
        <div><h2>{o.orderNumber} <StatusBadge status={o.status} /></h2><p className="text-muted mb-0">{o.customer?.name} - {o.garmentType}</p></div>
        <div className="page-actions">
          {!isTailor && <Link className="btn btn-outline-navy" to={`/Payments/Invoice/${o.id}`}><i className="bi bi-receipt me-1" />Invoice</Link>}
          {isAdmin && <Link className="btn btn-gold" to={`/Orders/Edit/${o.id}`}><i className="bi bi-pencil me-1" />Edit</Link>}
          <Link className="btn btn-light" to="/Orders">Back</Link>
        </div>
      </div>

      <ErrorAlert error={err} />

      <div className="card mb-3"><div className="card-header">Order Tracking</div><div className="card-body"><OrderTimeline order={o} /></div></div>

      {(isAdmin || isTailor) && (
        <div className="card mb-3"><div className="card-header">Workflow Actions ({user.role})</div><div className="card-body">
          {isAdmin && o.status === 'Pending' && (
            <div className="row g-2 align-items-end mb-3 pb-3 border-bottom">
              <div className="col-md-3"><label className="form-label small">Target Delivery Date</label><input type="date" className="form-control" value={delivDate} onChange={(e) => setDelivDate(e.target.value)} /></div>
              <div className="col-md-5"><label className="form-label small">Rejection Reason (if rejecting)</label><input className="form-control" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Optional reason" /></div>
              <div className="col-md-4 d-flex gap-2">
                <button type="button" className="btn btn-gold" onClick={() => doApprove('approve')}><i className="bi bi-check-lg me-1" />Approve</button>
                <button type="button" className="btn btn-outline-danger" onClick={() => doApprove('reject')}><i className="bi bi-x-lg me-1" />Reject</button>
              </div>
            </div>
          )}
          {isAdmin && ['Approved', 'Assigned', 'Measurements Review'].includes(o.status) && (
            <div className="row g-2 align-items-end mb-3 pb-3 border-bottom">
              <div className="col-md-4"><label className="form-label small">Assign Tailor</label>
                <select className="form-select" value={assignId} onChange={(e) => setAssignId(e.target.value)}>
                  <option value="">Select active tailor</option>
                  {tailors.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.activeWorkload} active)</option>)}
                </select>
              </div>
              <div className="col-md-3"><label className="form-label small">Delivery Date</label><input type="date" className="form-control" value={delivDate} onChange={(e) => setDelivDate(e.target.value)} /></div>
              <div className="col-md-3"><button type="button" className="btn btn-navy" onClick={doAssign}><i className="bi bi-person-check me-1" />Assign Tailor</button></div>
            </div>
          )}
          {allowedNext.length > 0 && (
            <div className="row g-2 align-items-end">
              <div className="col-md-6"><label className="form-label small">Status Update Note</label><input className="form-control" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Optional progress note" /></div>
              <div className="col-md-6 d-flex flex-wrap gap-2">
                {allowedNext.filter((s) => !(isAdmin && o.status === 'Pending' && (s === 'Approved' || s === 'Rejected'))).map((s) => (
                  <button key={s} type="button" className="btn btn-gold" onClick={() => doStatus(s)}>Move to {s}</button>
                ))}
              </div>
            </div>
          )}
          {!allowedNext.length && <p className="text-muted mb-0">No further transitions available for {user.role} at status <strong>{o.status}</strong>.</p>}
        </div></div>
      )}

      <div className="row g-3 mb-3">
        <div className="col-lg-6"><div className="card h-100"><div className="card-header">Order Information</div><div className="card-body"><dl className="row mb-0">
          <dt className="col-5">Customer</dt><dd className="col-7">{isCustomer ? o.customer?.name : <Link to={`/Customers/Details/${o.customer?.id}`}>{o.customer?.name}</Link>}</dd>
          <dt className="col-5">Design</dt><dd className="col-7">{o.design ? <Link to={`/Designs/Details/${o.design.id}`}>{o.design.name}</Link> : '-'}</dd>
          <dt className="col-5">Tailor</dt><dd className="col-7">{o.tailor?.name || 'Unassigned'}</dd>
          <dt className="col-5">Order date</dt><dd className="col-7">{fmtDate(o.orderDate)}</dd>
          <dt className="col-5">Delivery date</dt><dd className="col-7">{fmtDate(o.deliveryDate)}</dd>
          <dt className="col-5">Customization</dt><dd className="col-7">{o.customization || '-'}</dd>
          <dt className="col-5">Instructions</dt><dd className="col-7">{o.specialInstructions || '-'}</dd>
        </dl></div></div></div>

        {!isTailor ? (
          <div className="col-lg-6"><div className="card h-100"><div className="card-header d-flex justify-content-between">Payment Summary {isAdmin && calculation.balance > 0 && <Link to={`/Payments/Create?orderId=${o.id}`} className="small">Add payment</Link>}</div><div className="card-body">
            <div className="d-flex justify-content-between"><span>Total</span><strong>{money(o.totalAmount)}</strong></div>
            <div className="d-flex justify-content-between"><span>Paid ({calculation.progressPercent}%)</span><strong className="text-success">{money(calculation.totalPaid)}</strong></div>
            <div className="d-flex justify-content-between mb-3"><span>Balance (8086)</span><strong className="text-danger">{money(calculation.balance)}</strong></div>
            {payments.map((p) => <div key={p.id} className="queue-item"><div>{p.note || 'Payment'}<div className="small text-muted">{fmtDate(p.paymentDate)} - {p.method}</div></div><span>{money(p.amount)}</span></div>)}
            {!payments.length && <p className="text-muted small mb-0">No payments recorded yet.</p>}
          </div></div></div>
        ) : (
          <div className="col-lg-6"><div className="card h-100"><div className="card-header d-flex justify-content-between">Measurements {o.measurement && <Link to={`/Measurements/Details/${o.measurement.id}`} className="small">Verify / Request Clarification</Link>}</div><div className="card-body">
            {o.measurement ? (
              <>
                <div className="mb-2"><span className="version-tag me-2">v{o.measurement.version}</span><StatusBadge status={o.measurement.verificationStatus} /></div>
                <div className="meas-grid">
                  {MEAS_FIELDS.slice(0, 6).map((f) => <div key={f} className="meas-tile"><b>{toUnit(o.measurement[f], 'in')}&quot;</b><small>{spaced(f)}</small></div>)}
                </div>
              </>
            ) : <p className="text-muted mb-0">No measurement attached.</p>}
          </div></div></div>
        )}
      </div>

      <div className="card mb-3"><div className="card-header">Status History</div><div className="table-responsive"><table className="table table-sm">
        <thead><tr><th>From</th><th>To</th><th>Updated By</th><th>Role</th><th>Note</th><th>Date &amp; Time</th></tr></thead>
        <tbody>
          {(o.statusHistory || []).map((h, idx) => (
            <tr key={idx}>
              <td>{h.previousStatus || '-'}</td>
              <td><StatusBadge status={h.newStatus} /></td>
              <td>{h.updatedByName}</td>
              <td>{h.updatedByRole}</td>
              <td>{h.note || '-'}</td>
              <td className="small text-muted">{fmtDateTime(h.at)}</td>
            </tr>
          ))}
        </tbody></table></div></div>

      {isCustomer && ['Delivered', 'Completed'].includes(o.status) && (
        <div className="card"><div className="card-header">Order Review</div><div className="card-body">
          {review ? (
            <div><span className="text-warning fs-5">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span><p className="mb-0 mt-1">{review.comment || 'No comment.'}</p></div>
          ) : (
            <form onSubmit={doReview}>
              <div className="row g-2 align-items-end">
                <div className="col-md-3"><label className="form-label">Rating</label>
                  <select className="form-select" value={rating} onChange={(e) => setRating(e.target.value)}>
                    <option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Average</option><option value="2">2 - Fair</option><option value="1">1 - Poor</option>
                  </select>
                </div>
                <div className="col-md-7"><label className="form-label">Comment</label><input className="form-control" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share your experience..." /></div>
                <div className="col-md-2"><button type="submit" className="btn btn-gold w-100">Submit</button></div>
              </div>
            </form>
          )}
        </div></div>
      )}
    </>
  );
}
