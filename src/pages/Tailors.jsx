import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, StatusBadge, useConfirm, useFlash, useTitle } from '../components/common';
import { useForm, ValidatedForm } from '../components/form';
import { fmtDate } from '../utils';

export function TailorList() {
  useTitle('Tailors');
  const { api } = useStore();
  const confirm = useConfirm();
  const flash = useFlash();
  const [tailors, setTailors] = useState(null);
  const [err, setErr] = useState('');

  const load = () => api.listTailors().then((r) => setTailors(r.tailors)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (t) => confirm(`${t.isActive ? 'Deactivate' : 'Activate'} tailor ${t.name}?`, async () => {
    try {
      await api.toggleTailor(t.id);
      await load();
      flash('/Tailors', `Tailor ${t.isActive ? 'deactivated' : 'activated'}.`);
    } catch (e) {
      flash('/Tailors', null, e.message);
    }
  });

  if (err) return <ErrorAlert error={err} />;
  if (!tailors) return <Loading />;

  return (
    <>
      <div className="page-head">
        <div><h2>Tailors</h2><p className="text-muted mb-0">Manage tailors, accounts &amp; workload</p></div>
        <Link className="btn btn-gold" to="/Tailors/Create"><i className="bi bi-person-plus me-1" />Add Tailor</Link>
      </div>
      <div className="card"><div className="table-responsive"><table className="table table-hover">
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Specialization</th><th>Active Load</th><th>Completed</th><th>Status</th><th className="text-end">Actions</th></tr></thead>
        <tbody>
          {tailors.map((t) => (
            <tr key={t.id}>
              <td><Link to={`/Tailors/Details/${t.id}`} className="fw-semibold">{t.name}</Link></td>
              <td>{t.email}</td>
              <td>{t.phone}</td>
              <td>{t.specialization}</td>
              <td><span className="badge text-bg-warning">{t.activeWorkload}</span></td>
              <td><span className="badge text-bg-success">{t.completedCount}</span></td>
              <td><StatusBadge status={t.isActive ? 'Completed' : 'Rejected'} /> <small className="text-muted">{t.isActive ? 'Active' : 'Inactive'}</small></td>
              <td className="text-end text-nowrap">
                <Link className="btn btn-sm btn-light" to={`/Tailors/Details/${t.id}`}><i className="bi bi-eye" /></Link>{' '}
                <Link className="btn btn-sm btn-light" to={`/Tailors/Edit/${t.id}`}><i className="bi bi-pencil" /></Link>{' '}
                <button type="button" className="btn btn-sm btn-light" onClick={() => toggle(t)} title={t.isActive ? 'Deactivate' : 'Activate'}>
                  <i className={`bi ${t.isActive ? 'bi-pause-circle text-danger' : 'bi-play-circle text-success'}`} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div></div>
    </>
  );
}

export function TailorForm({ edit }) {
  useTitle(edit ? 'Edit Tailor' : 'Add Tailor');
  const { id } = useParams();
  const { api } = useStore();
  const flash = useFlash();
  const [initial, setInitial] = useState(edit ? null : { name: '', phone: '', email: '', password: '', specialization: 'General Tailoring', experienceYears: 2, notes: '' });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!edit) return;
    api.getTailor(id).then((r) => setInitial(r.tailor)).catch((e) => setErr(e.message));
  }, [edit, id, api]);

  if (err) return <ErrorAlert error={err} />;
  if (!initial) return <Loading />;
  return <TailorFormInner edit={edit} initial={initial} api={api} flash={flash} />;
}

function TailorFormInner({ edit, initial, api, flash }) {
  const { values, bind } = useForm(initial);
  const save = async (setErrors) => {
    try {
      if (edit) {
        await api.updateTailor(initial.id, values);
        return flash(`/Tailors/Details/${initial.id}`, 'Tailor updated.');
      }
      const res = await api.createTailor({ ...values, password: values.password || 'Tailor@123' });
      return flash(`/Tailors/Details/${res.tailor.id}`, res.message);
    } catch (e) {
      return setErrors([e.message]);
    }
  };
  return (
    <>
      <div className="page-head"><div><h2>{edit ? 'Edit Tailor' : 'Add New Tailor'}</h2><p className="text-muted mb-0">Creates a tailor profile and login account</p></div><Link className="btn btn-light" to="/Tailors">Back</Link></div>
      <div className="card"><div className="card-body">
        <ValidatedForm summary="ModelOnly" onValid={save}>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Full Name *</label><input {...bind('name')} className="form-control" required /></div>
            <div className="col-md-6"><label className="form-label">Phone *</label><input {...bind('phone')} className="form-control" required /></div>
            <div className="col-md-6"><label className="form-label">Email *</label><input {...bind('email')} type="email" className="form-control" required disabled={edit} /></div>
            {!edit && <div className="col-md-6"><label className="form-label">Password (default Tailor@123)</label><input {...bind('password')} type="password" className="form-control" minLength="6" /></div>}
            <div className="col-md-6"><label className="form-label">Specialization</label><input {...bind('specialization')} className="form-control" /></div>
            <div className="col-md-6"><label className="form-label">Experience (Years)</label><input {...bind('experienceYears')} type="number" min="0" className="form-control" /></div>
            <div className="col-12"><label className="form-label">Notes</label><textarea {...bind('notes')} className="form-control" rows="2" /></div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />Save Tailor</button></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function TailorDetails() {
  const { id } = useParams();
  const { api } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.getTailor(id).then(setData).catch((e) => setErr(e.message));
  }, [id, api]);

  useTitle(data?.tailor?.name ?? 'Tailor');
  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading />;
  const { tailor: t, orders } = data;

  return (
    <>
      <div className="page-head">
        <div><h2>{t.name}</h2><p className="text-muted mb-0">{t.specialization} &middot; {t.experienceYears} years experience</p></div>
        <div className="page-actions">
          <Link className="btn btn-gold" to={`/Tailors/Edit/${t.id}`}><i className="bi bi-pencil me-1" />Edit</Link>
          <Link className="btn btn-light" to="/Tailors">Back</Link>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-4"><div className="card"><div className="card-header">Tailor Info</div><div className="card-body">
          <p><i className="bi bi-envelope text-muted me-2" />{t.email}</p>
          <p><i className="bi bi-telephone text-muted me-2" />{t.phone}</p>
          <p><strong>Status:</strong> {t.isActive ? 'Active' : 'Inactive'}</p>
          <p className="mb-0 text-muted">{t.notes || 'No notes.'}</p>
        </div></div></div>
        <div className="col-lg-8"><div className="card"><div className="card-header">Assigned Orders ({orders.length})</div>
          <div className="table-responsive"><table className="table table-hover">
            <thead><tr><th>Order</th><th>Customer</th><th>Garment</th><th>Deadline</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((o) => <tr key={o.id}><td><Link to={`/Orders/Details/${o.id}`}>{o.orderNumber}</Link></td><td>{o.customer?.name}</td><td>{o.garmentType}</td><td>{fmtDate(o.deliveryDate)}</td><td><StatusBadge status={o.status} /></td></tr>)}
              {!orders.length && <tr className="empty-row"><td colSpan="5">No orders assigned.</td></tr>}
            </tbody></table></div></div></div>
      </div>
    </>
  );
}
