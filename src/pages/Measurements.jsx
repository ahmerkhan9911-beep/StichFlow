import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, StatusBadge, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { fmtDate, GARMENTS, matches, MEAS_FIELDS, shortDate, spaced, today, toUnit } from '../utils';

const qLink = (m) => `customerId=${m.customerId}&garment=${encodeURIComponent(m.garmentType)}`;

export function MeasurementGuide() {
  useTitle('Measurement Guide');
  const tips = [
    ['Shoulder', 'Measure across the back from the edge of one shoulder seam to the other.'],
    ['Chest', 'Wrap the tape around the fullest part of your chest, keeping it horizontal and comfortable.'],
    ['Waist', 'Measure around your natural waistline, keeping one finger loose inside the tape.'],
    ['Hips', 'Stand with feet together and measure around the fullest part of your hips.'],
    ['Sleeve Length', 'Measure from the shoulder seam straight down to your wrist bone with your arm relaxed.'],
    ['Shirt Length', 'Measure from the highest point of the shoulder down to your desired shirt/kameez hem.'],
    ['Trouser Length', 'Measure from the waist straight down the outside of your leg to your ankle.'],
    ['Neck', 'Measure comfortably around the base of your neck where the collar sits.'],
    ['Armhole', 'Wrap the tape around the shoulder joint under your armpit without pulling tight.'],
  ];
  return (
    <>
      <div className="page-head">
        <div><h2>Measurement Guide</h2><p className="text-muted mb-0">Step-by-step instructions to measure yourself accurately in inches or cm</p></div>
        <Link className="btn btn-gold" to="/Measurements/Create"><i className="bi bi-plus-lg me-1" />Enter Measurements</Link>
      </div>
      <div className="alert-card info mb-3">
        <div><strong>Tip:</strong> Use a soft measuring tape and stand straight in natural posture. You can enter values in either <strong>inches</strong> or <strong>centimeters</strong>—StitchFlow Pro automatically stores canonical inches for 8086 Assembly comparisons.</div>
      </div>
      <div className="row g-3">
        {tips.map(([name, desc], i) => (
          <div key={name} className="col-md-6 col-xl-4">
            <div className="card h-100"><div className="card-body">
              <div className="d-flex align-items-center gap-2 mb-2">
                <span className="version-tag">{i + 1}</span>
                <strong style={{ color: 'var(--navy)' }}>{name}</strong>
              </div>
              <p className="small text-muted mb-0">{desc}</p>
            </div></div>
          </div>
        ))}
      </div>
    </>
  );
}

export function MeasurementList() {
  useTitle('Measurements');
  const { api, user } = useStore();
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [search, setSearch] = useState('');
  const [unit, setUnit] = useState('in');

  useEffect(() => {
    api.listMeasurements().then((r) => setList(r.measurements)).catch((e) => setErr(e.message));
  }, [api]);

  if (err) return <ErrorAlert error={err} />;
  if (!list) return <Loading />;

  const latest = new Map();
  list.forEach((m) => {
    const k = `${m.customerId}|${m.garmentType}`;
    if (!latest.has(k) || latest.get(k).version < m.version) latest.set(k, m);
  });
  const rows = [...latest.values()]
    .sort((a, b) => (b.measurementDate || '').localeCompare(a.measurementDate || ''))
    .filter((m) => matches({ q: search }, [m.customerName || '', m.garmentType, `v${m.version}`, m.verificationStatus]));

  return (
    <>
      <div className="page-head">
        <div><h2>{user?.role === 'Customer' ? 'My Measurements' : 'Measurements'}</h2><p className="text-muted mb-0">Latest version per customer and garment (all earlier versions preserved)</p></div>
        <div className="page-actions">
          <div className="btn-group">
            <button type="button" className={`btn btn-sm ${unit === 'in' ? 'btn-navy' : 'btn-outline-navy'}`} onClick={() => setUnit('in')}>Inches</button>
            <button type="button" className={`btn btn-sm ${unit === 'cm' ? 'btn-navy' : 'btn-outline-navy'}`} onClick={() => setUnit('cm')}>CM</button>
          </div>
          {(user?.role === 'Customer' || user?.role === 'Admin') && (
            <Link className="btn btn-gold" to="/Measurements/Create"><i className="bi bi-plus-lg me-1" />New Measurement</Link>
          )}
        </div>
      </div>
      <div className="card"><div className="card-body">
        <div className="filter-bar"><input type="text" className="form-control" placeholder="Search customer, garment or status..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="table-responsive"><table className="table table-hover">
          <thead><tr><th>Customer</th><th>Garment</th><th>Version</th><th>Date</th><th>Chest</th><th>Waist</th><th>Hips</th><th>Status</th><th className="text-end">Actions</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="fw-semibold">{m.customerName || '-'}</td>
                <td>{m.garmentType}</td>
                <td><span className="version-tag">v{m.version}</span></td>
                <td>{fmtDate(m.measurementDate)}</td>
                <td>{toUnit(m.Chest, unit)} {unit === 'cm' ? 'cm' : '"'}</td>
                <td>{toUnit(m.Waist, unit)} {unit === 'cm' ? 'cm' : '"'}</td>
                <td>{toUnit(m.Hips, unit)} {unit === 'cm' ? 'cm' : '"'}</td>
                <td><StatusBadge status={m.verificationStatus || 'Pending'} /></td>
                <td className="text-end text-nowrap">
                  <Link className="btn btn-sm btn-light" to={`/Measurements/Details/${m.id}`}><i className="bi bi-eye" /></Link>{' '}
                  <Link className="btn btn-sm btn-light" to={`/Measurements/History?${qLink(m)}`} title="History & 8086 Compare"><i className="bi bi-clock-history" /></Link>{' '}
                  {(user?.role === 'Customer' || user?.role === 'Admin') && (
                    <Link className="btn btn-sm btn-light" to={`/Measurements/Create?${qLink(m)}`} title="New version"><i className="bi bi-plus-circle" /></Link>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr className="empty-row"><td colSpan="9">No measurements recorded yet.</td></tr>}
          </tbody></table></div>
      </div></div>
    </>
  );
}

export function MeasurementCreate() {
  useTitle('New Measurement');
  const { api, user } = useStore();
  const flash = useFlash();
  const [params] = useSearchParams();
  const [customers, setCustomers] = useState([]);
  const [unit, setUnit] = useState('in');

  useEffect(() => {
    if (user?.role === 'Admin') api.listCustomers().then((r) => setCustomers(r.customers)).catch(() => {});
  }, [api, user]);

  const { values, bind } = useForm({
    customerId: params.get('customerId') ?? (user?.customerId || ''),
    garmentType: params.get('garment') ?? '',
    measurementDate: today(),
    ...Object.fromEntries(MEAS_FIELDS.map((f) => [f, ''])),
    customMeasurements: '',
    notes: '',
  });

  const save = async (setErrors) => {
    const payload = {
      ...values,
      inputUnit: unit,
      customerId: user?.role === 'Customer' ? user.customerId : Number(values.customerId),
      measurementDate: values.measurementDate || today(),
    };
    MEAS_FIELDS.forEach((f) => { payload[f] = Number(values[f]) || 0; });
    try {
      const res = await api.createMeasurement(payload);
      flash(`/Measurements/History?customerId=${res.measurement.customerId}&garment=${encodeURIComponent(payload.garmentType)}`, res.message);
    } catch (e) {
      setErrors([e.message]);
    }
  };

  return (
    <>
      <div className="page-head">
        <div><h2>Record Measurements</h2><p className="text-muted mb-0">Every save creates a new version and keeps earlier history.</p></div>
        <div className="page-actions">
          <Link className="btn btn-outline-navy" to="/Measurements/Guide"><i className="bi bi-book me-1" />Guide</Link>
          <Link className="btn btn-light" to="/Measurements"><i className="bi bi-arrow-left me-1" />Back</Link>
        </div>
      </div>
      <div className="card"><div className="card-body">
        <ValidatedForm summary="ModelOnly" onValid={save}>
          <div className="row g-3">
            {user?.role === 'Admin' && (
              <div className="col-md-4"><label className="form-label">Customer *</label>
                <select {...bind('customerId')} className="form-select" required><option value="">Select customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </div>
            )}
            <div className="col-md-4"><label className="form-label">Garment Type *</label><select {...bind('garmentType')} className="form-select" required><option value="">Select garment</option><Options items={GARMENTS} /></select></div>
            <div className="col-md-2"><label className="form-label">Unit</label>
              <select className="form-select" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="in">Inches (in)</option><option value="cm">Centimeters (cm)</option></select>
            </div>
            <div className="col-md-2"><label className="form-label">Date</label><input {...bind('measurementDate')} type="date" className="form-control" /></div>
          </div>
          <h5 className="form-section">Body Measurements ({unit === 'cm' ? 'cm' : 'inches'})</h5>
          <div className="row g-3">
            {MEAS_FIELDS.map((f) => (
              <div key={f} className="col-6 col-md-3">
                <label className="form-label">{spaced(f)}</label>
                <input {...bind(f)} type="number" step="0.25" min="0" max={unit === 'cm' ? 220 : 85} className="form-control" placeholder="0" />
              </div>
            ))}
          </div>
          <h5 className="form-section">Other</h5>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Custom Measurements</label><textarea {...bind('customMeasurements')} className="form-control" rows="2" placeholder="e.g. Ankle: 9, Bicep: 13" /></div>
            <div className="col-md-6"><label className="form-label">Measurement Notes</label><textarea {...bind('notes')} className="form-control" rows="2" /></div>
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
  const { api, user, loadNotifications } = useStore();
  const flash = useFlash();
  const [m, setM] = useState(null);
  const [err, setErr] = useState('');
  const [unit, setUnit] = useState('in');
  const [note, setNote] = useState('');

  const load = () => api.getMeasurement(id).then((r) => setM(r.measurement)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateVerification = async (status) => {
    try {
      await api.verifyMeasurement(m.id, { status, clarificationNote: note });
      await load();
      loadNotifications();
      flash(`/Measurements/Details/${m.id}`, `Marked as ${status}.`);
    } catch (e) { setErr(e.message); }
  };

  if (err) return <ErrorAlert error={err} />;
  if (!m) return <Loading />;

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{m.customerName} - {m.garmentType} <span className="version-tag">v{m.version}</span> <StatusBadge status={m.verificationStatus || 'Pending'} /></h2>
          <p className="text-muted mb-0">Measured on {fmtDate(m.measurementDate)} &middot; Entered in {m.inputUnit === 'cm' ? 'cm' : 'inches'}</p>
        </div>
        <div className="page-actions">
          <div className="btn-group">
            <button type="button" className={`btn btn-sm ${unit === 'in' ? 'btn-navy' : 'btn-outline-navy'}`} onClick={() => setUnit('in')}>in</button>
            <button type="button" className={`btn btn-sm ${unit === 'cm' ? 'btn-navy' : 'btn-outline-navy'}`} onClick={() => setUnit('cm')}>cm</button>
          </div>
          <Link className="btn btn-outline-navy" to={`/Measurements/History?${qLink(m)}`}><i className="bi bi-clock-history me-1" />History</Link>
          {(user?.role === 'Customer' || user?.role === 'Admin') && (
            <Link className="btn btn-gold" to={`/Measurements/Create?${qLink(m)}`}><i className="bi bi-plus-circle me-1" />New Version</Link>
          )}
          <button type="button" className="btn btn-light" onClick={() => window.print()}><i className="bi bi-printer me-1" />Print</button>
        </div>
      </div>

      {m.verificationStatus === 'Clarification Requested' && (
        <div className="alert-card warning mb-3">
          <div>
            <strong>Clarification Requested:</strong> {m.clarificationNote || 'Please double-check and submit an updated version.'}
            {user?.role === 'Customer' && <div className="mt-2"><Link className="btn btn-sm btn-gold" to={`/Measurements/Create?${qLink(m)}`}>Update Measurements</Link></div>}
          </div>
        </div>
      )}

      <div className="card mb-3"><div className="card-body">
        <div className="meas-grid">
          {MEAS_FIELDS.map((f) => <div key={f} className="meas-tile"><b>{toUnit(m[f], unit)}{unit === 'cm' ? ' cm' : '"'}</b><small>{spaced(f)}</small></div>)}
        </div>
        <hr />
        <p><strong>Custom:</strong> {m.customMeasurements?.trim() ? m.customMeasurements : '-'}</p>
        <p className="mb-0"><strong>Notes:</strong> {m.notes?.trim() ? m.notes : '-'}</p>
      </div></div>

      {(user?.role === 'Tailor' || user?.role === 'Admin') && (
        <div className="card"><div className="card-header">Measurement Verification ({user.role})</div><div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-md-7">
              <label className="form-label">Clarification Note (if requesting update)</label>
              <input className="form-control" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please re-measure sleeve length" />
            </div>
            <div className="col-md-5 d-flex gap-2">
              <button type="button" className="btn btn-navy" onClick={() => updateVerification('Verified')}><i className="bi bi-check-circle me-1" />Verify</button>
              <button type="button" className="btn btn-outline-navy" onClick={() => updateVerification('Clarification Requested')}><i className="bi bi-question-circle me-1" />Request Clarification</button>
            </div>
          </div>
        </div></div>
      )}
    </>
  );
}

function Compare({ list }) {
  const { api } = useStore();
  const byDate = [...list].sort((a, b) => (a.measurementDate || '').localeCompare(b.measurementDate || '') || a.version - b.version);
  const desc = [...byDate].reverse();
  const [a, setA] = useState(byDate[0]?.id ?? '');
  const [b, setB] = useState(desc[0]?.id ?? '');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!a || !b) return undefined;
    let active = true;
    api.compareMeasurements({ fromId: a, toId: b })
      .then((res) => { if (active) setResult(res); })
      .catch(() => { if (active) setResult(null); });
    return () => { active = false; };
  }, [a, b, api]);

  const select = (value, set, items) => (
    <select className="form-select" value={value} onChange={(e) => set(e.target.value)}>
      {items.map((m) => <option key={m.id} value={m.id}>{m.garmentType} v{m.version} ({shortDate(m.measurementDate)})</option>)}
    </select>
  );

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Compare Versions</span>
        <span className="badge text-bg-light">8086 Assembly</span>
      </div>
      <div className="card-body">
        <div className="row g-2 mb-3">
          <div className="col-6"><label className="form-label small">From</label>{select(a, setA, byDate)}</div>
          <div className="col-6"><label className="form-label small">To</label>{select(b, setB, desc)}</div>
        </div>
        {result && (
          <div className="small text-muted mb-2">
            Changed: <strong>{result.changedCount}</strong> &middot; Increased: <strong className="text-success">{result.increasedCount}</strong> &middot; Decreased: <strong className="text-danger">{result.decreasedCount}</strong>
          </div>
        )}
        <table className="table table-sm">
          <thead><tr><th>Measurement</th><th>From</th><th>To</th><th>Change (in)</th></tr></thead>
          <tbody>
            {result?.differences?.map((row) => (
              <tr key={row.field}>
                <td>{spaced(row.field)}</td>
                <td>{row.from}</td>
                <td>{row.to}</td>
                <td className={row.diff > 0 ? 'delta-up' : row.diff < 0 ? 'delta-down' : 'text-muted'}>
                  {row.diff > 0 ? '+' : ''}{row.diff.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MeasurementHistory() {
  useTitle('Measurement History');
  const [params] = useSearchParams();
  const garment = params.get('garment');
  const customerId = params.get('customerId');
  const { api, user } = useStore();
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const q = new URLSearchParams();
    if (customerId) q.set('customerId', customerId);
    if (garment) q.set('garmentType', garment);
    api.listMeasurements(q.toString()).then((r) => setList(r.measurements)).catch((e) => setErr(e.message));
  }, [api, customerId, garment]);

  if (err) return <ErrorAlert error={err} />;
  if (!list) return <Loading />;

  const sorted = [...list].sort((a, b) => b.version - a.version);
  const custName = sorted[0]?.customerName || 'Customer';

  return (
    <>
      <div className="page-head">
        <div><h2>Measurement History</h2><p className="text-muted mb-0">{custName} {garment ? `- ${garment}` : ''}</p></div>
        <div className="page-actions">
          {(user?.role === 'Customer' || user?.role === 'Admin') && (
            <Link className="btn btn-gold" to={`/Measurements/Create?customerId=${customerId || ''}${garment ? `&garment=${encodeURIComponent(garment)}` : ''}`}><i className="bi bi-plus-circle me-1" />New Version</Link>
          )}
          <Link className="btn btn-light" to="/Measurements">Back</Link>
        </div>
      </div>
      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card"><div className="card-header">Versions ({sorted.length})</div><div className="card-body">
            {sorted.map((m) => (
              <div key={m.id} className="history-line mb-4">
                <div className="d-flex justify-content-between align-items-center">
                  <div><span className="version-tag">v{m.version}</span> <strong>{m.garmentType}</strong> <StatusBadge status={m.verificationStatus || 'Pending'} /></div>
                  <small className="text-muted">{fmtDate(m.measurementDate)}</small>
                </div>
                <div className="meas-grid mt-2">
                  {MEAS_FIELDS.slice(0, 6).map((f) => <div key={f} className="meas-tile"><b>{m[f]}&quot;</b><small>{spaced(f)}</small></div>)}
                </div>
                {m.notes?.trim() && <p className="small text-muted mt-2 mb-0"><i className="bi bi-sticky me-1" />{m.notes}</p>}
                <Link to={`/Measurements/Details/${m.id}`} className="small">Full details</Link>
              </div>
            ))}
            {!sorted.length && <p className="text-muted mb-0">No history available.</p>}
          </div></div>
        </div>
        <div className="col-lg-5">{sorted.length > 0 && <Compare list={sorted} />}</div>
      </div>
    </>
  );
}
