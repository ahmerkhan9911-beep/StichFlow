const { readDb, writeDb, nextId, findById } = require('../services/dataStore');
const { MEAS_FIELDS, toInches } = require('../utils/validation');
const { compareMeasurements } = require('../services/asmService');
const { notify } = require('../services/notificationService');

function hydrate(db, m) {
  const cust = findById(db.customers, m.customerId);
  return {
    ...m,
    customerName: cust?.name || 'Unknown',
    customer: cust ? { id: cust.id, name: cust.name, phone: cust.phone, email: cust.email } : null,
  };
}

function listMeasurements(req, res) {
  const db = readDb();
  let items = db.measurements;

  if (req.user.role === 'Customer') {
    items = items.filter((m) => Number(m.customerId) === Number(req.user.customerId));
  } else if (req.user.role === 'Tailor') {
    const assigned = db.orders.filter((o) => Number(o.assignedTailorId) === Number(req.user.tailorId));
    const mIds = new Set(assigned.map((o) => Number(o.measurementId)).filter(Boolean));
    const cIds = new Set(assigned.map((o) => Number(o.customerId)));
    items = items.filter((m) => mIds.has(Number(m.id)) || cIds.has(Number(m.customerId)));
  } else if (req.query.customerId) {
    items = items.filter((m) => Number(m.customerId) === Number(req.query.customerId));
  }
  if (req.query.garmentType) {
    items = items.filter((m) => m.garmentType === req.query.garmentType);
  }

  return res.json({
    measurements: items.map((m) => hydrate(db, m)).sort((a, b) => (b.measurementDate || '').localeCompare(a.measurementDate || '') || b.version - a.version),
  });
}

function getMeasurement(req, res) {
  const db = readDb();
  const m = findById(db.measurements, req.params.id);
  if (!m) return res.status(404).json({ error: 'Measurement not found.' });

  if (req.user.role === 'Customer' && Number(req.user.customerId) !== Number(m.customerId)) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (req.user.role === 'Tailor') {
    const allowed = db.orders.some(
      (o) => Number(o.assignedTailorId) === Number(req.user.tailorId) &&
        (Number(o.measurementId) === Number(m.id) || Number(o.customerId) === Number(m.customerId))
    );
    if (!allowed) return res.status(403).json({ error: 'Access denied.' });
  }
  return res.json({ measurement: hydrate(db, m) });
}

function createMeasurement(req, res) {
  const db = readDb();
  const unit = req.body.inputUnit === 'cm' ? 'cm' : 'in';
  const customerId = req.user.role === 'Customer' ? Number(req.user.customerId) : Number(req.body.customerId);
  if (!customerId) return res.status(400).json({ error: 'Customer is required.' });
  const garmentType = req.body.garmentType;
  if (!garmentType) return res.status(400).json({ error: 'Garment type is required.' });

  const prevVersions = db.measurements
    .filter((x) => Number(x.customerId) === customerId && x.garmentType === garmentType)
    .map((x) => Number(x.version) || 0);
  const version = Math.max(0, ...prevVersions) + 1;

  const measurement = {
    id: nextId(db.measurements),
    customerId,
    garmentType,
    measurementDate: req.body.measurementDate || new Date().toISOString().slice(0, 10),
    version,
    inputUnit: unit,
    customMeasurements: req.body.customMeasurements || '',
    notes: req.body.notes || '',
    createdBy: req.user.id,
    verificationStatus: 'Pending',
    clarificationNote: '',
    verifiedBy: null,
    verifiedAt: null,
  };
  MEAS_FIELDS.forEach((f) => { measurement[f] = toInches(req.body[f], unit); });

  db.measurements.push(measurement);
  writeDb(db);

  if (req.user.role === 'Customer') {
    notify({
      recipientRole: 'Admin',
      category: 'Measurements',
      level: 'info',
      title: `Measurements Updated (v${version})`,
      message: `${req.user.fullName} submitted ${garmentType} measurements (v${version}).`,
      link: `/Measurements/Details/${measurement.id}`,
    });
    const activeOrders = db.orders.filter((o) => Number(o.customerId) === customerId && o.garmentType === garmentType && o.assignedTailorId);
    for (const ord of activeOrders) {
      const tailor = findById(db.tailors, ord.assignedTailorId);
      if (tailor?.userId) {
        notify({
          recipientUserId: tailor.userId,
          recipientRole: 'Tailor',
          category: 'Measurements',
          level: 'info',
          title: `Updated Measurements for ${ord.orderNumber}`,
          message: `${req.user.fullName} submitted revised ${garmentType} measurements (v${version}).`,
          link: `/Measurements/Details/${measurement.id}`,
        });
      }
    }
  }

  return res.status(201).json({
    measurement: hydrate(readDb(), measurement),
    version,
    message: `Saved as version ${version}. Previous versions are preserved.`,
  });
}

function verifyMeasurement(req, res) {
  const db = readDb();
  const m = findById(db.measurements, req.params.id);
  if (!m) return res.status(404).json({ error: 'Measurement not found.' });

  if (req.user.role === 'Tailor') {
    const allowed = db.orders.some(
      (o) => Number(o.assignedTailorId) === Number(req.user.tailorId) &&
        (Number(o.measurementId) === Number(m.id) || Number(o.customerId) === Number(m.customerId))
    );
    if (!allowed) {
      return res.status(403).json({ error: 'You can only verify measurements for your assigned orders.' });
    }
  }

  const { status, clarificationNote = '' } = req.body || {};
  if (!['Verified', 'Clarification Requested'].includes(status)) {
    return res.status(400).json({ error: 'Status must be Verified or Clarification Requested.' });
  }
  m.verificationStatus = status;
  m.clarificationNote = status === 'Clarification Requested' ? clarificationNote : '';
  m.verifiedBy = req.user.id;
  m.verifiedAt = new Date().toISOString();
  writeDb(db);

  const cust = findById(db.customers, m.customerId);
  if (cust?.userId) {
    notify({
      recipientUserId: cust.userId,
      recipientRole: 'Customer',
      category: 'Measurements',
      level: status === 'Verified' ? 'success' : 'warning',
      title: status === 'Verified' ? 'Measurements Verified' : 'Measurement Clarification Requested',
      message: status === 'Verified'
        ? `Your ${m.garmentType} (v${m.version}) measurements have been verified.`
        : `Action needed on ${m.garmentType} (v${m.version}): ${clarificationNote || 'Please review and submit an updated version.'}`,
      link: `/Measurements/History?customerId=${m.customerId}&garment=${encodeURIComponent(m.garmentType)}`,
    });
  }

  return res.json({ measurement: hydrate(db, m), message: `Measurement marked as ${status}.` });
}

// Genuine 8086 Assembly comparison (measurements.asm)
function compare(req, res) {
  try {
    const { fromId, toId, from, to } = req.body || {};
    let fromObj = from;
    let toObj = to;
    if (fromId && toId) {
      const db = readDb();
      const a = findById(db.measurements, fromId);
      const b = findById(db.measurements, toId);
      if (!a || !b) return res.status(404).json({ error: 'Measurement version not found.' });
      if (req.user.role === 'Customer' && Number(a.customerId) !== Number(req.user.customerId)) {
        return res.status(403).json({ error: 'Access denied.' });
      }
      fromObj = a;
      toObj = b;
    }
    return res.json(compareMeasurements(fromObj || {}, toObj || {}));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

module.exports = { listMeasurements, getMeasurement, createMeasurement, verifyMeasurement, compare };
