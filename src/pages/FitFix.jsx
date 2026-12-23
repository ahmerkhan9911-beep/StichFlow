import { useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { TAILORS } from '../data/sampleData';
import { StatCard, StatusBadge, useConfirm, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { dayMonth, fmtDate, matches, nextId, today } from '../utils';

const STATES = ['Reported', 'In Progress', 'Completed'];

export function FitFixList() {
  useTitle('FitFix');
  const { db, getOrder, customerName } = useStore();
  const [f, setF] = useState({ q: '', status: '' });
  const issues = [...db.fitFixIssues].sort((a, b) => b.reportedOn.localeCompare(a.reportedOn));
  const rows = issues.map((i) => { const o = getOrder(i.orderId); return { ...i, orderNumber: o?.orderNumber, customer: o ? customerName(o.customerId) : '-' }; })
    .filter((r) => matches(f, [r.orderNumber, r.customer, r.description, r.originalMeasurement, r.revisedMeasurement, r.assignedTailor, r.status], null, r.status));

  return (
    <>
      <div className="page-head"><div><h2>FitFix <small className="text-muted fs-6">Alteration Management</small></h2><p className="text-muted mb-0">Fitting issues, revised measurements and alteration history</p></div>
        <Link className="btn btn-gold" to="/FitFix/Create"><i className="bi bi-plus-lg me-1" />Add Fitting Issue</Link></div>
      <div className="row g-3 mb-4">
        {STATES.map((s) => <div key={s} className="col-md-4"><StatCard icon="bi-wrench-adjustable" value={issues.filter((i) => i.status === s).length} label={s} /></div>)}
      </div>
      <div className="card"><div className="card-body">
        <div className="filter-bar">
          <input type="text" className="form-control" placeholder="Search issues..." value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <select className="form-select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option><Options items={STATES} /></select>
        </div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Order</th><th>Customer</th><th>Issue</th><th>Original</th><th>Revised</th><th>Tailor</th><th>Status</th><th></th></tr></thead><tbody>
            {rows.map((r) => <tr key={r.id}><td>{r.orderNumber}</td><td>{r.customer}</td><td>{r.description}</td><td>{r.originalMeasurement}</td><td>{r.revisedMeasurement}</td><td>{r.assignedTailor}</td><td><StatusBadge status={r.status} /></td><td><Link className="btn btn-sm btn-light" to={`/FitFix/Details/${r.id}`}><i className="bi bi-eye" /></Link></td></tr>)}
          </tbody></table></div>
      </div></div>
    </>
  );
}

export function FitFixCreate() {
  useTitle('Add Fitting Issue');
  const { db, api, applyServerState, refreshAsm, customerName } = useStore();
  const [params] = useSearchParams();
  const flash = useFlash();
  const open = db.orders.filter((o) => o.status !== 'Delivered');
  const wanted = params.get('orderId');
  const { values, bind } = useForm({
    orderId: open.some((o) => String(o.id) === wanted) ? wanted : '', assignedTailor: TAILORS[0],
    description: '', originalMeasurement: '', revisedMeasurement: '', reason: '',
  });

  const save = async (setErrors) => {
    try {
      const res = await api.createFitFix({ ...values, orderId: Number(values.orderId) });
      applyServerState(res);
      refreshAsm();
      flash(`/FitFix/Details/${res.issue.id}`, 'Fitting issue reported. Order moved to Alteration.');
    } catch (err) {
      setErrors([err.message]);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>Add Fitting Issue</h2><p className="text-muted mb-0">The related order will be moved to the Alteration stage</p></div><Link className="btn btn-light" to="/FitFix">Back</Link></div>
      <div className="card"><div className="card-body"><ValidatedForm onValid={save}>
        <div className="row g-3">
          <div className="col-md-8"><label className="form-label">Related Order (customer shown) *</label><select {...bind('orderId')} className="form-select" required><option value="">Select order</option>{open.map((o) => <option key={o.id} value={o.id}>{o.orderNumber} - {customerName(o.customerId)} ({o.garmentType})</option>)}</select><div className="invalid-feedback">Choose an order.</div></div>
          <div className="col-md-4"><label className="form-label">Assigned Tailor</label><select {...bind('assignedTailor')} className="form-select"><Options items={TAILORS} /></select></div>
          <div className="col-12"><label className="form-label">Issue Description *</label><textarea {...bind('description')} className="form-control" rows="3" required /><div className="invalid-feedback">Describe the issue.</div></div>
          <div className="col-md-4"><label className="form-label">Original Measurement</label><input {...bind('originalMeasurement')} className="form-control" placeholder="Waist 31 in" /></div>
          <div className="col-md-4"><label className="form-label">Revised Measurement</label><input {...bind('revisedMeasurement')} className="form-control" placeholder="Waist 32.5 in" /></div>
          <div className="col-md-4"><label className="form-label">Reason for Alteration</label><input {...bind('reason')} className="form-control" placeholder="Customer preference / stitching error" /></div>
        </div>
        <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />Report Issue</button></div>
      </ValidatedForm></div></div>
    </>
  );
}

export function FitFixDetails() {
  useTitle('Fitting Issue');
  const { id } = useParams();
  const { db, api, applyServerState, getOrder, customerName } = useStore();
  const confirm = useConfirm();
  const flash = useFlash();
  const issue = db.fitFixIssues.find((x) => x.id === Number(id));
  if (!issue) return <Navigate to="/FitFix" replace />;
  const o = getOrder(issue.orderId);
  const history = db.fitFixIssues.filter((f) => f.orderId === issue.orderId).sort((a, b) => a.reportedOn.localeCompare(b.reportedOn));

  const setStatus = async (status) => {
    try {
      const res = await api.updateFitFixStatus(issue.id, status);
      applyServerState(res);
      flash(`/FitFix/Details/${issue.id}`, `Alteration marked as ${status}.`);
    } catch (err) {
      flash(`/FitFix/Details/${issue.id}`, null, err.message);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>Fitting Issue #{issue.id} <StatusBadge status={issue.status} /></h2><p className="text-muted mb-0">{o?.orderNumber} - {o ? customerName(o.customerId) : ''}</p></div>
        <div className="page-actions">
          {issue.status === 'Reported' && <button type="button" className="btn btn-gold" onClick={() => setStatus('In Progress')}>Start Alteration</button>}
          {issue.status !== 'Completed' && <button type="button" className="btn btn-navy" onClick={() => confirm('Mark this alteration as completed?', () => setStatus('Completed'))}>Mark Completed</button>}
          <Link className="btn btn-light" to="/FitFix">Back</Link></div></div>
      <div className="row g-3">
        <div className="col-lg-7"><div className="card h-100"><div className="card-header">Alteration Details</div><div className="card-body"><dl className="row mb-0">
          <dt className="col-4">Issue</dt><dd className="col-8">{issue.description}</dd>
          <dt className="col-4">Original</dt><dd className="col-8">{issue.originalMeasurement}</dd>
          <dt className="col-4">Revised</dt><dd className="col-8 fw-semibold text-success">{issue.revisedMeasurement}</dd>
          <dt className="col-4">Reason</dt><dd className="col-8">{issue.reason}</dd>
          <dt className="col-4">Tailor</dt><dd className="col-8">{issue.assignedTailor}</dd>
          <dt className="col-4">Reported</dt><dd className="col-8">{fmtDate(issue.reportedOn)}</dd>
          <dt className="col-4">Completed</dt><dd className="col-8">{issue.completedOn ? fmtDate(issue.completedOn) : '-'}</dd></dl></div></div></div>
        <div className="col-lg-5"><div className="card h-100"><div className="card-header">Alteration History (this order)</div><div className="card-body">
          {history.map((h) => <div key={h.id} className="history-line mb-3"><div className="d-flex justify-content-between"><strong>#{h.id}</strong><StatusBadge status={h.status} /></div><div className="small">{h.description}</div><small className="text-muted">{fmtDate(h.reportedOn)}{h.completedOn ? ` - done ${dayMonth(h.completedOn)}` : ''}</small></div>)}
        </div></div></div>
      </div>
    </>
  );
}
