import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { GARMENTS } from '../data/sampleData';
import { useConfirm, useFlash, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { nextId } from '../utils';

const thumb = (d) => ({ backgroundColor: d.colorHex, ...(d.imageUrl && { backgroundImage: `url('${d.imageUrl}')` }) });

export function DesignList() {
  useTitle('Design Cards');
  const { db, api, applyServerState } = useStore();
  const confirm = useConfirm();
  const flash = useFlash();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const shown = db.designs.filter((d) => [d.name, d.category, d.fabric, d.color, d.styleDescription].join(' ').toLowerCase().includes(search.toLowerCase()) && (!cat || d.category === cat));

  const remove = (d) => confirm(`Delete design ${d.name}?`, async () => {
    try {
      const res = await api.deleteDesign(d.id);
      applyServerState(res);
      flash('/Designs', 'Design deleted.');
    } catch (err) {
      flash('/Designs', null, err.message);
    }
  });

  return (
    <>
      <div className="page-head"><div><h2>Garment Design Cards</h2><p className="text-muted mb-0">Design gallery with fabric, colour and style details</p></div>
        <Link className="btn btn-gold" to="/Designs/Create"><i className="bi bi-plus-lg me-1" />Add Design</Link></div>
      <div className="filter-bar">
        <input type="text" className="form-control" placeholder="Search designs..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="form-select" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option><Options items={[...new Set(db.designs.map((d) => d.category))]} /></select>
      </div>
      <div className="row g-3">
        {shown.map((d) => (
          <div key={d.id} className="col-sm-6 col-xl-4 design-item">
            <div className="card design-card">
              <div className="design-thumb" style={thumb(d)}>{!d.imageUrl && <i className="bi bi-scissors" />}</div>
              <div className="card-body">
                <div className="d-flex justify-content-between"><h5 className="mb-1" style={{ fontFamily: 'Inter' }}>{d.name}</h5><span className="badge text-bg-light">{d.category}</span></div>
                <p className="small text-muted mb-2">{d.fabric} &middot; {d.color}</p>
                <p className="small">{d.styleDescription}</p>
                <Link className="btn btn-sm btn-outline-navy" to={`/Designs/Details/${d.id}`}>View</Link>{' '}
                <Link className="btn btn-sm btn-gold" to="/Orders/Create">Use in order</Link>{' '}
                <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => remove(d)}><i className="bi bi-trash" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function DesignCreate() {
  useTitle('Add Design');
  const { api, applyServerState } = useStore();
  const flash = useFlash();
  const { values, bind } = useForm({ name: '', category: '', fabric: '', color: '', colorHex: '#18243a', styleDescription: '', specialInstructions: '' });
  const [image, setImage] = useState({ url: null, savable: false, error: false });

  const pick = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setImage({ url: null, savable: false, error: true }); return; }
    const savable = /\.(jpe?g|png|webp)$/i.test(file.name) && file.size < 3_000_000;
    const reader = new FileReader();
    reader.onload = () => setImage({ url: reader.result, savable, error: false });
    reader.readAsDataURL(file);
  };

  const save = async (setErrors) => {
    try {
      const res = await api.createDesign({ ...values, imageUrl: image.savable ? image.url : null });
      applyServerState(res);
      flash('/Designs', 'Design added to the gallery.');
    } catch (err) {
      setErrors([err.message]);
    }
  };

  return (
    <>
      <div className="page-head"><div><h2>Add New Design</h2><p className="text-muted mb-0">Create a reusable garment design card</p></div><Link className="btn btn-light" to="/Designs">Back</Link></div>
      <div className="card"><div className="card-body">
        <ValidatedForm onValid={save}>
          <div className="row g-3">
            <div className="col-lg-8"><div className="row g-3">
              <div className="col-md-6"><label className="form-label">Design Name *</label><input {...bind('name')} className="form-control" required /><div className="invalid-feedback">Required.</div></div>
              <div className="col-md-6"><label className="form-label">Garment Category *</label><select {...bind('category')} className="form-select" required><option value="">Select</option><Options items={GARMENTS} /></select><div className="invalid-feedback">Required.</div></div>
              <div className="col-md-5"><label className="form-label">Fabric Details</label><input {...bind('fabric')} className="form-control" /></div>
              <div className="col-md-5"><label className="form-label">Colour Name</label><input {...bind('color')} className="form-control" /></div>
              <div className="col-md-2"><label className="form-label">Swatch</label><input {...bind('colorHex')} type="color" className="form-control form-control-color w-100" /></div>
              <div className="col-12"><label className="form-label">Style Description</label><textarea {...bind('styleDescription')} className="form-control" rows="3" /></div>
              <div className="col-12"><label className="form-label">Special Instructions</label><textarea {...bind('specialInstructions')} className="form-control" rows="2" /></div>
            </div></div>
            <div className="col-lg-4">
              <label className="form-label">Reference Image (JPG/PNG, max 3 MB)</label>
              <input type="file" accept="image/*" className="form-control mb-2" onChange={pick} />
              <div className="border rounded p-2 text-center text-muted small" style={{ minHeight: 160 }}>
                {image.url ? <img src={image.url} className="img-fluid rounded" alt="Preview" />
                  : image.error ? <span className="text-danger small">Please choose an image file.</span> : 'Image preview appears here'}
              </div>
            </div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />Save Design</button></div>
        </ValidatedForm>
      </div></div>
    </>
  );
}

export function DesignDetails() {
  const { id } = useParams();
  const { db, getDesign } = useStore();
  const d = getDesign(id);
  useTitle(d?.name ?? 'Design');
  if (!d) return <Navigate to="/Designs" replace />;
  const used = db.orders.filter((o) => o.designId === d.id);
  return (
    <>
      <div className="page-head"><div><h2>{d.name}</h2><p className="text-muted mb-0">{d.category}</p></div><div className="page-actions"><Link className="btn btn-gold" to="/Orders/Create">Use in new order</Link><Link className="btn btn-light" to="/Designs">Back</Link></div></div>
      <div className="row g-3">
        <div className="col-lg-5"><div className="card design-card"><div className="design-thumb" style={{ height: 320, ...thumb(d) }}>{!d.imageUrl && <i className="bi bi-scissors" />}</div></div></div>
        <div className="col-lg-7"><div className="card"><div className="card-body">
          <dl className="row mb-0">
            <dt className="col-sm-4">Fabric</dt><dd className="col-sm-8">{d.fabric}</dd>
            <dt className="col-sm-4">Colour</dt><dd className="col-sm-8"><span className="badge" style={{ background: d.colorHex }}>&nbsp;&nbsp;</span> {d.color}</dd>
            <dt className="col-sm-4">Style</dt><dd className="col-sm-8">{d.styleDescription}</dd>
            <dt className="col-sm-4">Special instructions</dt><dd className="col-sm-8">{d.specialInstructions?.trim() ? d.specialInstructions : '-'}</dd>
            <dt className="col-sm-4">Orders using it</dt><dd className="col-sm-8">{used.map((o) => <Link key={o.id} to={`/Orders/Details/${o.id}`} className="me-2">{o.orderNumber}</Link>)} {!used.length && <span className="text-muted">None yet</span>}</dd>
          </dl></div></div></div>
      </div>
    </>
  );
}
