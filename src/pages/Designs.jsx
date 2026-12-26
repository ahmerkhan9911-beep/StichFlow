import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, useConfirm, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { GARMENTS, mediaUrl, money } from '../utils';

const thumb = (d) => {
  const url = mediaUrl(d.imageUrl);
  return { backgroundColor: d.colorHex || '#18243A', ...(url && { backgroundImage: `url('${url}')` }) };
};

export function DesignList() {
  useTitle('Designs');
  const { api, user } = useStore();
  const isAdmin = user?.role === 'Admin';
  const confirm = useConfirm();
  const flash = useFlash();
  const [designs, setDesigns] = useState(null);
  const [err, setErr] = useState('');
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');

  const load = () => api.listDesigns().then((r) => setDesigns(r.designs)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = (d) => confirm(`Delete design ${d.name}?`, async () => {
    try {
      await api.deleteDesign(d.id);
      await load();
      flash('/Designs', 'Design deleted.');
    } catch (e) {
      flash('/Designs', null, e.message);
    }
  });

  if (err) return <ErrorAlert error={err} />;
  if (!designs) return <Loading />;

  const shown = designs.filter((d) =>
    [d.name, d.category, d.fabric, d.color, d.styleDescription].join(' ').toLowerCase().includes(search.toLowerCase()) &&
    (!cat || d.category === cat)
  );

  return (
    <>
      <div className="page-head">
        <div><h2>Garment Design Cards</h2><p className="text-muted mb-0">Design gallery with fabric, colour, price &amp; style details</p></div>
        {isAdmin && <Link className="btn btn-gold" to="/Designs/Create"><i className="bi bi-plus-lg me-1" />Add Design</Link>}
      </div>
      <div className="filter-bar">
        <input type="text" className="form-control" placeholder="Search designs..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="form-select" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option><Options items={[...new Set(designs.map((d) => d.category))]} /></select>
      </div>
      <div className="row g-3">
        {shown.map((d) => (
          <div key={d.id} className="col-sm-6 col-xl-4 design-item">
            <div className="card design-card">
              <div className="design-thumb" style={thumb(d)}>{!d.imageUrl && <i className="bi bi-scissors" />}</div>
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <h5 className="mb-1" style={{ fontFamily: 'Inter' }}>{d.name}</h5>
                  <span className="badge text-bg-light">{d.category}</span>
                </div>
                <p className="small text-muted mb-1">{d.fabric} &middot; {d.color}</p>
                <p className="fw-semibold mb-2" style={{ color: 'var(--navy)' }}>
                  {money(d.price)}
                  {d.avgRating && <span className="ms-2 small text-warning"><i className="bi bi-star-fill" /> {d.avgRating} ({d.reviewCount})</span>}
                </p>
                <p className="small">{d.styleDescription}</p>
                <Link className="btn btn-sm btn-outline-navy" to={`/Designs/Details/${d.id}`}>View</Link>{' '}
                {(isAdmin || user?.role === 'Customer') && <Link className="btn btn-sm btn-gold" to={`/Orders/Create?designId=${d.id}`}>Order This Design</Link>}{' '}
                {isAdmin && (
                  <>
                    <Link className="btn btn-sm btn-light" to={`/Designs/Edit/${d.id}`} title="Edit"><i className="bi bi-pencil" /></Link>{' '}
                    <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => remove(d)} title="Delete"><i className="bi bi-trash" /></button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
        {!shown.length && <div className="col-12"><div className="card"><div className="card-body text-center text-muted py-5">No designs match your filters.</div></div></div>}
      </div>
    </>
  );
}

export function DesignCreate({ edit }) {
  useTitle(edit ? 'Edit Design' : 'Add Design');
  const { id } = useParams();
  const { api } = useStore();
  const flash = useFlash();
  const [initial, setInitial] = useState(edit ? null : { name: '', category: '', fabric: '', color: '', colorHex: '#18243A', price: 6500, styleDescription: '', specialInstructions: '', imageUrl: null });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!edit) return;
    api.getDesign(id).then((r) => setInitial(r.design)).catch((e) => setErr(e.message));
  }, [edit, id, api]);

  if (err) return <ErrorAlert error={err} />;
  if (!initial) return <Loading />;
  return <DesignFormInner edit={edit} initial={initial} api={api} flash={flash} />;
}

function DesignFormInner({ edit, initial, api, flash }) {
  const { values, bind } = useForm(initial);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl || null);
  const [fileErr, setFileErr] = useState('');

  const pick = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setFileErr('Please select a JPG, PNG, or WEBP image.'); return; }
    if (f.size > 3 * 1024 * 1024) { setFileErr('Image must be smaller than 3 MB.'); return; }
    setFileErr('');
    const reader = new FileReader();
    reader.onload = () => setImageUrl(reader.result);
    reader.readAsDataURL(f);
  };

  const save = async (setErrors) => {
    try {
      const payload = { ...values, price: Number(values.price) || 0, imageUrl };
      if (edit) {
        await api.updateDesign(initial.id, payload);
        return flash(`/Designs/Details/${initial.id}`, 'Design updated.');
      }
      const res = await api.createDesign(payload);
      return flash(`/Designs/Details/${res.design.id}`, 'Design added to gallery.');
    } catch (e) {
      return setErrors([e.message]);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>{edit ? 'Edit Design' : 'Add New Design'}</h2><p className="text-muted mb-0">Create a reusable garment design card</p></div><Link className="btn btn-light" to="/Designs">Back</Link></div>
      <div className="card"><div className="card-body">
        <ValidatedForm summary="ModelOnly" onValid={save}>
          <div className="row g-3">
            <div className="col-lg-8"><div className="row g-3">
              <div className="col-md-6"><label className="form-label">Design Name *</label><input {...bind('name')} className="form-control" required /></div>
              <div className="col-md-6"><label className="form-label">Garment Category *</label><select {...bind('category')} className="form-select" required><option value="">Select</option><Options items={GARMENTS} /></select></div>
              <div className="col-md-4"><label className="form-label">Fabric Details</label><input {...bind('fabric')} className="form-control" /></div>
              <div className="col-md-3"><label className="form-label">Colour Name</label><input {...bind('color')} className="form-control" /></div>
              <div className="col-md-2"><label className="form-label">Swatch</label><input {...bind('colorHex')} type="color" className="form-control form-control-color w-100" /></div>
              <div className="col-md-3"><label className="form-label">Price (Rs.) *</label><input {...bind('price')} type="number" min="1" step="1" className="form-control" required /></div>
              <div className="col-12"><label className="form-label">Style Description</label><textarea {...bind('styleDescription')} className="form-control" rows="3" /></div>
              <div className="col-12"><label className="form-label">Special Instructions</label><textarea {...bind('specialInstructions')} className="form-control" rows="2" /></div>
            </div></div>
            <div className="col-lg-4">
              <label className="form-label">Reference Image (JPG/PNG/WEBP, max 3 MB)</label>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="form-control mb-2" onChange={pick} />
              <div className="border rounded p-2 text-center text-muted small" style={{ minHeight: 160 }}>
                {imageUrl ? <img src={mediaUrl(imageUrl)} className="img-fluid rounded" alt="Preview" /> : fileErr ? <span className="text-danger">{fileErr}</span> : 'Image preview appears here'}
              </div>
              {fileErr && imageUrl && <div className="text-danger small mt-1">{fileErr}</div>}
            </div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />{edit ? 'Update Design' : 'Save Design'}</button></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function DesignDetails() {
  const { id } = useParams();
  const { api, user } = useStore();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.getDesign(id).then(setData).catch((e) => setErr(e.message));
  }, [id, api]);

  useTitle(data?.design?.name ?? 'Design');
  if (err) return <ErrorAlert error={err} />;
  if (!data) return <Loading />;

  const { design: d, orders, reviews } = data;

  return (
    <>
      <div className="page-head">
        <div><h2>{d.name}</h2><p className="text-muted mb-0">{d.category} &middot; {money(d.price)}</p></div>
        <div className="page-actions">
          {(user?.role === 'Admin' || user?.role === 'Customer') && <Link className="btn btn-gold" to={`/Orders/Create?designId=${d.id}`}>Order This Design</Link>}
          {user?.role === 'Admin' && <Link className="btn btn-outline-navy" to={`/Designs/Edit/${d.id}`}><i className="bi bi-pencil me-1" />Edit</Link>}
          <Link className="btn btn-light" to="/Designs">Back</Link>
        </div>
      </div>
      <div className="row g-3 mb-3">
        <div className="col-lg-5"><div className="card design-card"><div className="design-thumb" style={{ height: 320, ...thumb(d) }}>{!d.imageUrl && <i className="bi bi-scissors" />}</div></div></div>
        <div className="col-lg-7"><div className="card h-100"><div className="card-body">
          <dl className="row mb-0">
            <dt className="col-sm-4">Price</dt><dd className="col-sm-8 fw-bold" style={{ color: 'var(--navy)' }}>{money(d.price)}</dd>
            <dt className="col-sm-4">Fabric</dt><dd className="col-sm-8">{d.fabric}</dd>
            <dt className="col-sm-4">Colour</dt><dd className="col-sm-8"><span className="badge" style={{ background: d.colorHex }}>&nbsp;&nbsp;</span> {d.color}</dd>
            <dt className="col-sm-4">Style</dt><dd className="col-sm-8">{d.styleDescription}</dd>
            <dt className="col-sm-4">Special instructions</dt><dd className="col-sm-8">{d.specialInstructions?.trim() ? d.specialInstructions : '-'}</dd>
            {user?.role === 'Admin' && (
              <>
                <dt className="col-sm-4">Orders using it</dt>
                <dd className="col-sm-8">{orders.map((o) => <Link key={o.id} to={`/Orders/Details/${o.id}`} className="me-2">{o.orderNumber}</Link>)}{!orders.length && <span className="text-muted">None yet</span>}</dd>
              </>
            )}
          </dl>
        </div></div></div>
      </div>
      <div className="card"><div className="card-header">Customer Reviews ({reviews.length})</div><div className="card-body">
        {reviews.map((r) => (
          <div key={r.id} className="queue-item align-items-start">
            <div>
              <strong>{r.customerName || 'Customer'}</strong>
              <span className="ms-2 text-warning">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
              <div className="small text-muted">{r.comment || 'No comment.'}</div>
            </div>
          </div>
        ))}
        {!reviews.length && <p className="text-muted mb-0">No reviews yet for this design.</p>}
      </div></div>
    </>
  );
}
