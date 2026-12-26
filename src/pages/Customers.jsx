import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, StatusBadge, useConfirm, useFlash, useTitle } from '../components/common';
import { useForm, ValidatedForm } from '../components/form';
import { fmtDate, isEmail, matches, money, today } from '../utils';

export function CustomerList() {
  useTitle('Customers');
  const { api, user } = useStore();
  const isAdmin = user?.role === 'Admin';
  const confirm = useConfirm();
  const flash = useFlash();
  const [customers, setCustomers] = useState(null);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ q: '', from: '', to: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const load = () => api.listCustomers().then((r) => setCustomers(r.customers)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = (c) => confirm(`Delete customer ${c.name}?`, async () => {
    try {
      await api.deleteCustomer(c.id);
      await load();
      flash('/Customers', 'Customer deleted.');
    } catch (e) {
      flash('/Customers', null, e.message);
    }
  });

  if (err) return <ErrorAlert error={err} />;
  if (!customers) return <Loading />;

  return (
    <>
      <div className="page-head">
        <div><h2>{isAdmin ? 'Customers' : 'Assigned Customers'}</h2><p className="text-muted mb-0">{customers.length} {isAdmin ? 'registered customers' : 'customers from your assigned orders'}</p></div>
        {isAdmin && <Link className="btn btn-gold" to="/Customers/Create"><i className="bi bi-person-plus me-1" />Add Customer</Link>}
      </div>
      <div className="card"><div className="card-body">
        <div className="filter-bar">
          <input type="text" className="form-control" placeholder="Search name, phone, email..." value={f.q} onChange={set('q')} />
          <input type="date" className="form-control" title="Registered from" value={f.from} onChange={set('from')} />
          <input type="date" className="form-control" title="Registered to" value={f.to} onChange={set('to')} />
        </div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Registered</th>{isAdmin && <th>Orders</th>}<th className="text-end">Actions</th></tr></thead>
          <tbody>
            {customers.filter((c) => matches(f, [c.name, c.phone, c.email, fmtDate(c.registeredOn)], c.registeredOn)).map((c) => (
              <tr key={c.id}>
                <td><Link to={`/Customers/Details/${c.id}`} className="fw-semibold text-decoration-none">{c.name}</Link></td>
                <td>{c.phone}</td><td>{c.email}</td><td>{fmtDate(c.registeredOn)}</td>
                {isAdmin && <td><span className="badge text-bg-light">{c.orderCount ?? 0}</span></td>}
                <td className="text-end text-nowrap">
                  <Link className="btn btn-sm btn-light" to={`/Customers/Details/${c.id}`} title="View"><i className="bi bi-eye" /></Link>{' '}
                  {isAdmin && (
                    <>
                      <Link className="btn btn-sm btn-light" to={`/Customers/Edit/${c.id}`} title="Edit"><i className="bi bi-pencil" /></Link>{' '}
                      <button type="button" className="btn btn-sm btn-light text-danger" title="Delete" onClick={() => remove(c)}><i className="bi bi-trash" /></button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {!customers.length && <tr className="empty-row"><td colSpan="6">No customers found.</td></tr>}
          </tbody></table></div>
      </div></div>
    </>
  );
}

export function CustomerForm({ edit }) {
  useTitle(edit ? 'Edit Customer' : 'Add Customer');
  const { id } = useParams();
  const { api } = useStore();
  const flash = useFlash();
  const [initial, setInitial] = useState(edit ? null : { name: '', phone: '', email: '', address: '', registeredOn: today(), notes: '', password: '' });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!edit) return;
    api.getCustomer(id).then((r) => setInitial(r.customer)).catch((e) => setErr(e.message));
  }, [edit, id, api]);

  if (err) return <ErrorAlert error={err} />;
  if (!initial) return <Loading />;

  return <CustomerFormInner edit={edit} initial={initial} flash={flash} api={api} />;
}

function CustomerFormInner({ edit, initial, flash, api }) {
  const { values, bind } = useForm(initial);
  const save = async (setErrors) => {
    if (values.email && !isEmail(values.email)) return setErrors(['Enter a valid email address.']);
    try {
      if (edit) {
        await api.updateCustomer(initial.id, values);
        return flash(`/Customers/Details/${initial.id}`, 'Customer updated.');
      }
      const res = await api.createCustomer(values);
      return flash(`/Customers/Details/${res.customer.id}`, `Customer ${values.name} added.`);
    } catch (e) {
      return setErrors([e.message]);
    }
  };
  return (
    <>
      <div className="page-head"><div><h2>{edit ? 'Edit Customer' : 'Add Customer'}</h2><p className="text-muted mb-0">Contact information and notes</p></div><Link className="btn btn-light" to="/Customers"><i className="bi bi-arrow-left me-1" />Back</Link></div>
      <div className="card"><div className="card-body">
        <ValidatedForm summary="ModelOnly" onValid={save}>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Customer Name *</label><input {...bind('name')} className="form-control" maxLength="80" required /><div className="invalid-feedback">Name is required.</div></div>
            <div className="col-md-6"><label className="form-label">Phone Number *</label><input {...bind('phone')} className="form-control" placeholder="0300-1234567" required /><div className="invalid-feedback">Enter a valid phone number.</div></div>
            <div className="col-md-6"><label className="form-label">Email</label><input {...bind('email')} type="email" className="form-control" /></div>
            <div className="col-md-6"><label className="form-label">Registration Date</label><input {...bind('registeredOn')} type="date" className="form-control" /></div>
            {!edit && <div className="col-md-6"><label className="form-label">Login Password (optional)</label><input {...bind('password')} type="password" className="form-control" minLength="6" placeholder="Leave blank if walk-in only" /></div>}
            <div className={edit ? 'col-12' : 'col-md-6'}><label className="form-label">Address</label><input {...bind('address')} className="form-control" /></div>
            <div className="col-12"><label className="form-label">Notes</label><textarea {...bind('notes')} className="form-control" rows="3" /></div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />Save Customer</button> <Link className="btn btn-light" to="/Customers">Cancel</Link></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function CustomerDetails() {
  const { id } = useParams();
  const { api, user } = useStore();
  const isAdmin = user?.role === 'Admin';
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.getCustomer(id).then(setData).catch((e) => setErr(e.message));
  }, [id, api]);

  useTitle(data?.customer?.name ?? 'Customer');
  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading />;

  const { customer: c, orders, measurements } = data;
  const latest = new Map();
  measurements.forEach((m) => {
    if (!latest.has(m.garmentType) || latest.get(m.garmentType).version < m.version) latest.set(m.garmentType, m);
  });
  const meas = [...latest.values()];

  return (
    <>
      <div className="page-head"><div><h2>{c.name}</h2><p className="text-muted mb-0">Customer since {fmtDate(c.registeredOn)}</p></div>
        <div className="page-actions">
          {isAdmin && (
            <>
              <Link className="btn btn-gold" to={`/Orders/Create?customerId=${c.id}`}><i className="bi bi-plus-lg me-1" />New Order</Link>
              <Link className="btn btn-outline-navy" to={`/Measurements/Create?customerId=${c.id}`}><i className="bi bi-rulers me-1" />Add Measurements</Link>
              <Link className="btn btn-light" to={`/Customers/Edit/${c.id}`}><i className="bi bi-pencil me-1" />Edit</Link>
            </>
          )}
          <Link className="btn btn-light" to="/Customers">Back</Link>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-4">
          <div className="card mb-3"><div className="card-header">Contact Information</div><div className="card-body">
            <p><i className="bi bi-telephone text-muted me-2" />{c.phone}</p>
            <p><i className="bi bi-envelope text-muted me-2" />{c.email || '-'}</p>
            <p><i className="bi bi-geo-alt text-muted me-2" />{c.address || '-'}</p>
            <hr /><strong>Notes</strong><p className="text-muted mb-0">{c.notes?.trim() ? c.notes : 'No notes.'}</p>
          </div></div>
          <div className="card"><div className="card-header">Saved Measurements</div><div className="card-body">
            {meas.map((m) => <div key={m.id} className="queue-item"><div>{m.garmentType} <span className="version-tag">v{m.version}</span></div><Link to={`/Measurements/History?customerId=${c.id}&garment=${encodeURIComponent(m.garmentType)}`}>History</Link></div>)}
            {!meas.length && <p className="text-muted mb-0">No measurements yet.</p>}
          </div></div>
        </div>
        <div className="col-lg-8"><div className="card"><div className="card-header">Order History</div>
          <div className="table-responsive"><table className="table table-hover"><thead><tr><th>Order</th><th>Garment</th><th>Delivery</th><th>Total</th><th>Status</th></tr></thead><tbody>
            {orders.map((o) => <tr key={o.id}><td><Link to={`/Orders/Details/${o.id}`}>{o.orderNumber}</Link></td><td>{o.garmentType}</td><td>{fmtDate(o.deliveryDate)}</td><td>{money(o.totalAmount)}</td><td><StatusBadge status={o.status} /></td></tr>)}
            {!orders.length && <tr className="empty-row"><td colSpan="5">No orders yet.</td></tr>}
          </tbody></table></div></div></div>
      </div>
    </>
  );
}
