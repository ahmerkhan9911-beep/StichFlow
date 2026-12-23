import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { GARMENTS } from '../data/sampleData';
import { useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { fmtDate, matches, MEAS_FIELDS, nextId, shortDate, spaced, today } from '../utils';

const q = (m) => `customerId=${m.customerId}&garment=${encodeURIComponent(m.garmentType)}`;

export function MeasurementList() {
  useTitle('Measurements');
  const { db, customerName } = useStore();
  const [search, setSearch] = useState('');
  const latest = new Map();
  db.measurements.forEach((m) => {
    const k = `${m.customerId}|${m.garmentType}`;
    if (!latest.has(k) || latest.get(k).version < m.version) latest.set(k, m);
  });
  const rows = [...latest.values()].sort((a, b) => b.measurementDate.localeCompare(a.measurementDate))
    .filter((m) => matches({ q: search }, [customerName(m.customerId), m.garmentType, `v${m.version}`, fmtDate(m.measurementDate), m.Chest, m.Waist, m.Hips]));

  return (
    <>
      <div className="page-head"><div><h2>Measurements</h2><p className="text-muted mb-0">Latest version per customer and garment (all earlier versions are preserved)</p></div>
        <Link className="btn btn-gold" to="/Measurements/Create"><i className="bi bi-plus-lg me-1" />New Measurement</Link></div>
      <div className="card"><div className="card-body">
        <div className="filter-bar"><input type="text" className="form-control" placeholder="Search customer or garment..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Customer</th><th>Garment</th><th>Version</th><th>Date</th><th>Chest</th><th>Waist</th><th>Hips</th><th className="text-end">Actions</th></tr></thead><tbody>
            {rows.map((m) => (
              <tr key={m.id}><td className="fw-semibold">{customerName(m.customerId)}</td><td>{m.garmentType}</td><td><span className="version-tag">v{m.version}</span></td><td>{fmtDate(m.measurementDate)}</td><td>{m.Chest}&quot;</td><td>{m.Waist}&quot;</td><td>{m.Hips}&quot;</td>
                <td className="text-end text-nowrap"><Link className="btn btn-sm btn-light" to={`/Measurements/Details/${m.id}`}><i className="bi bi-eye" /></Link>{' '}
                  <Link className="btn btn-sm btn-light" to={`/Measurements/History?${q(m)}`} title="History"><i className="bi bi-clock-history" /></Link>{' '}
                  <Link className="btn btn-sm btn-light" to={`/Measurements/Create?${q(m)}`} title="New version"><i className="bi bi-plus-circle" /></Link></td></tr>
            ))}
          </tbody></table></div>
      </div></div>
    </>
  );
}

export function MeasurementCreate() {
  useTitle('New Measurement');
  const { db, api, applyServerState } = useStore();
  const flash = useFlash();
  const [params] = useSearchParams();
  const { values, bind } = useForm({
    customerId: params.get('customerId') ?? '', garmentType: params.get('garment') ?? '', measurementDate: today(),
    ...Object.fromEntries(MEAS_FIELDS.map((f) => [f, 0])), customMeasurements: '', notes: '',
  });

  const save = async (setErrors) => {
    const m = { ...values, customerId: Number(values.customerId), measurementDate: values.measurementDate || today() };
    MEAS_FIELDS.forEach((f) => { m[f] = Number(m[f]) || 0; });
    try {
      const res = await api.createMeasurement(m);
      applyServerState(res);
      flash(`/Measurements/History?${q(m)}`, res.version === 1 ? 'Measurements saved.' : `Saved as version ${res.version}. Previous versions are preserved.`);
    } catch (err) {
      setErrors([err.message]);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>Record Measurements</h2><p className="text-muted mb-0">Saving for an existing customer + garment creates a new version; previous values are kept. All values in inches.</p></div><Link className="btn btn-light" to="/Measurements"><i className="bi bi-arrow-left me-1" />Back</Link></div>
      <div className="card"><div className="card-body">
        <ValidatedForm onValid={save}>
          <div className="row g-3">
            <div className="col-md-4"><label className="form-label">Customer *</label><select {...bind('customerId')} className="form-select" required><option value="">Select customer</option>{db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><div className="invalid-feedback">Choose a customer.</div></div>
            <div className="col-md-4"><label className="form-label">Garment Type *</label><select {...bind('garmentType')} className="form-select" required><option value="">Select garment</option><Options items={GARMENTS} /></select><div className="invalid-feedback">Choose a garment type.</div></div>
            <div className="col-md-4"><label className="form-label">Measurement Date</label><input {...bind('measurementDate')} type="date" className="form-control" /></div>
          </div>
          <h5 className="form-section">Body Measurements (inches)</h5>
          <div className="row g-3">
            {MEAS_FIELDS.map((f) => (
              <div key={f} className="col-6 col-md-3"><label className="form-label">{spaced(f)}</label>
                <input {...bind(f)} type="number" step="0.25" min="0" max="80" className="form-control" /><div className="invalid-feedback">0 - 80 inches.</div></div>
            ))}
          </div>
          <h5 className="form-section">Other</h5>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Other Custom Measurements</label><textarea {...bind('customMeasurements')} className="form-control" rows="3" placeholder="e.g. Ankle: 9, Bicep: 13" /></div>
            <div className="col-md-6"><label className="form-label">Measurement Notes</label><textarea {...bind('notes')} className="form-control" rows="3" /></div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />Save Measurements</button> <Link className="btn btn-light" to="/Measurements">Cancel</Link></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function MeasurementDetails() {
  useTitle('Measurement Details');
  const { id } = useParams();
  const { db, customerName } = useStore();
  const m = db.measurements.find((x) => x.id === Number(id));
  if (!m) return <Navigate to="/Measurements" replace />;
  return (
    <>
      <div className="page-head"><div><h2>{customerName(m.customerId)} - {m.garmentType} <span className="version-tag">v{m.version}</span></h2><p className="text-muted mb-0">Measured on {fmtDate(m.measurementDate)}</p></div>
        <div className="page-actions"><Link className="btn btn-outline-navy" to={`/Measurements/History?${q(m)}`}><i className="bi bi-clock-history me-1" />History</Link>
          <Link className="btn btn-gold" to={`/Measurements/Create?${q(m)}`}><i className="bi bi-plus-circle me-1" />New Version</Link>
          <button type="button" className="btn btn-light" onClick={() => window.print()}><i className="bi bi-printer me-1" />Print</button></div></div>
      <div className="card"><div className="card-body">
        <div className="meas-grid">
          {MEAS_FIELDS.map((f) => <div key={f} className="meas-tile"><b>{m[f]}&quot;</b><small>{spaced(f)}</small></div>)}
        </div>
        <hr /><p><strong>Custom:</strong> {m.customMeasurements?.trim() ? m.customMeasurements : '-'}</p>
        <p className="mb-0"><strong>Notes:</strong> {m.notes?.trim() ? m.notes : '-'}</p>
      </div></div>
    </>
  );
}

function Compare({ list }) {
  const { api } = useStore();
  const byDate = [...list].sort((a, b) => a.measurementDate.localeCompare(b.measurementDate));
  const desc = [...list].sort((a, b) => b.measurementDate.localeCompare(a.measurementDate));
  const [a, setA] = useState(byDate[0]?.id ?? '');
  const [b, setB] = useState(desc[0]?.id ?? '');
  const x = list.find((m) => m.id === Number(a));
  const y = list.find((m) => m.id === Number(b));
  const [asmDiffs, setAsmDiffs] = useState(null);

  useEffect(() => {
    if (!x || !y) return undefined;
    let active = true;
    api.compareMeasurements({ fromId: x.id, toId: y.id })
      .then((res) => {
        if (!active) return;
        const map = {};
        res.differences.forEach((row) => { map[row.field] = row.diff; });
        setAsmDiffs(map);
      })
      .catch(() => { if (active) setAsmDiffs(null); });
    return () => { active = false; };
  }, [x, y, api]);

  const select = (value, set, items) => (
    <select className="form-select" value={value} onChange={(e) => set(e.target.value)}>
      {items.map((m) => <option key={m.id} value={m.id}>{m.garmentType} v{m.version} ({shortDate(m.measurementDate)})</option>)}
    </select>
  );
  return (
    <div className="card"><div className="card-header">Compare Versions</div><div className="card-body">
      <div className="row g-2 mb-3">
        <div className="col-6"><label className="form-label small">From</label>{select(a, setA, byDate)}</div>
        <div className="col-6"><label className="form-label small">To</label>{select(b, setB, desc)}</div>
      </div>
      <table className="table table-sm"><thead><tr><th>Measurement</th><th>From</th><th>To</th><th>Change</th></tr></thead><tbody>
        {x && y && MEAS_FIELDS.map((k) => {
          const d = asmDiffs && asmDiffs[k] !== undefined ? asmDiffs[k] : (y[k] - x[k]);
          return <tr key={k}><td>{spaced(k)}</td><td>{x[k]}</td><td>{y[k]}</td><td className={d > 0 ? 'delta-up' : d < 0 ? 'delta-down' : 'text-muted'}>{d > 0 ? '+' : ''}{d.toFixed(2)}</td></tr>;
        })}
      </tbody></table>
    </div></div>
  );
}

export function MeasurementHistory() {
  useTitle('Measurement History');
  const [params] = useSearchParams();
  const garment = params.get('garment');
  const { db, getCustomer } = useStore();
  const c = getCustomer(params.get('customerId'));
  if (!c) return <Navigate to="/Measurements" replace />;
  const list = db.measurements.filter((m) => m.customerId === c.id && (!garment || m.garmentType === garment))
    .sort((a, b) => b.measurementDate.localeCompare(a.measurementDate) || b.version - a.version);

  return (
    <>
      <div className="page-head"><div><h2>Measurement History</h2><p className="text-muted mb-0">{c.name} {garment ? `- ${garment}` : ''}</p></div>
        <div className="page-actions"><Link className="btn btn-gold" to={`/Measurements/Create?customerId=${c.id}${garment ? `&garment=${encodeURIComponent(garment)}` : ''}`}><i className="bi bi-plus-circle me-1" />New Version</Link><Link className="btn btn-light" to="/Measurements">Back</Link></div></div>
      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card"><div className="card-header">Versions</div><div className="card-body">
            {list.map((m) => {
              const older = list.filter((x) => x.garmentType === m.garmentType && x.version < m.version).sort((a, b) => b.version - a.version)[0];
              return (
                <div key={m.id} className="history-line mb-4">
                  <div className="d-flex justify-content-between"><div><span className="version-tag">v{m.version}</span> <strong>{m.garmentType}</strong></div><small className="text-muted">{fmtDate(m.measurementDate)}</small></div>
                  <div className="meas-grid mt-2">
                    {MEAS_FIELDS.slice(0, 6).map((f) => {
                      const diff = older ? m[f] - older[f] : 0;
                      return (
                        <div key={f} className="meas-tile"><b>{m[f]}&quot;</b><small>{spaced(f)}</small>
                          {diff !== 0 && <div className={`${diff > 0 ? 'delta-up' : 'delta-down'} small`}>{diff > 0 ? '+' : ''}{diff}</div>}</div>
                      );
                    })}
                  </div>
                  {m.notes?.trim() && <p className="small text-muted mt-2 mb-0"><i className="bi bi-sticky me-1" />{m.notes}</p>}
                  <Link to={`/Measurements/Details/${m.id}`} className="small">Full details</Link>
                </div>
              );
            })}
          </div></div>
        </div>
        <div className="col-lg-5"><Compare list={list} /></div>
      </div>
    </>
  );
}
