const { readDb, writeDb, resetDb } = require('../services/dataStore');
const { calcOrder, calcPayment, calcProduction, calcReports } = require('../services/asmService');
const { today, nextId } = require('../utils/dates');
const { MEAS_FIELDS, isEmail, badRequest, notFound } = require('../utils/validation');

const TAILORS = ['Master Rashid', 'Imran', 'Salman', 'Nadia'];
const NEXT_STAGE = { Pending: 'Confirmed', Confirmed: 'Cutting', Cutting: 'Stitching', Stitching: 'Fitting', Fitting: 'Ready', Alteration: 'Ready', Ready: 'Delivered' };

function getDb(req, res) {
  try {
    const db = readDb();
    const summary = calcReports(db);
    const production = calcProduction(db.orders);
    res.json({ db, summary, production });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function handleReset(req, res) {
  try {
    const db = resetDb();
    const summary = calcReports(db);
    const production = calcProduction(db.orders);
    res.json({ message: 'Database reset to initial sample data.', db, summary, production });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---- Auth ----
function login(req, res) {
  const { email, password, role } = req.body || {};
  const db = readDb();
  const u = db.users.find(
    (x) => x.email.toLowerCase() === String(email || '').toLowerCase() && x.password === password && x.role === role
  );
  if (!u) return res.status(401).json({ error: 'Invalid email, password or role. Use one of the demo accounts shown below.' });
  return res.json({ user: { name: u.fullName, email: u.email, role: u.role } });
}

function register(req, res) {
  const { fullName, email, password, confirmPassword, role } = req.body || {};
  if (!fullName || !email || !password) return badRequest(res, 'Full name, email, and password are required.');
  if (!isEmail(email)) return badRequest(res, 'The Email field is not a valid e-mail address.');
  if (password.length < 6) return badRequest(res, 'Password must be at least 6 characters.');
  if (confirmPassword !== undefined && password !== confirmPassword) return badRequest(res, 'Passwords do not match.');
  const db = readDb();
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return badRequest(res, 'This email is already registered.');
  }
  const user = { fullName: String(fullName).trim(), email: String(email).trim(), password, role: role || 'Receptionist' };
  db.users.push(user);
  writeDb(db);
  return res.status(201).json({ user: { name: user.fullName, email: user.email, role: user.role }, message: 'Account created.' });
}

// ---- Customers ----
function createCustomer(req, res) {
  const c = req.body || {};
  if (!c.name || !c.phone) return badRequest(res, 'Customer name and phone number are required.');
  if (c.email && !isEmail(c.email)) return badRequest(res, 'The Email field is not a valid e-mail address.');
  const db = readDb();
  const record = {
    id: nextId(db.customers),
    name: String(c.name).trim(),
    phone: String(c.phone).trim(),
    email: c.email || '',
    address: c.address || '',
    registeredOn: c.registeredOn || today(),
    notes: c.notes || '',
  };
  db.customers.push(record);
  writeDb(db);
  res.status(201).json({ customer: record, db });
}

function updateCustomer(req, res) {
  const id = Number(req.params.id);
  const c = req.body || {};
  if (c.email && !isEmail(c.email)) return badRequest(res, 'The Email field is not a valid e-mail address.');
  const db = readDb();
  const existing = db.customers.find((x) => x.id === id);
  if (!existing) return notFound(res, 'Customer not found.');
  Object.assign(existing, {
    name: c.name ?? existing.name,
    phone: c.phone ?? existing.phone,
    email: c.email ?? existing.email,
    address: c.address ?? existing.address,
    registeredOn: c.registeredOn ?? existing.registeredOn,
    notes: c.notes ?? existing.notes,
  });
  writeDb(db);
  res.json({ customer: existing, db });
}

function deleteCustomer(req, res) {
  const id = Number(req.params.id);
  const db = readDb();
  if (db.orders.some((o) => o.customerId === id)) {
    return badRequest(res, 'Cannot delete a customer who has orders.');
  }
  const before = db.customers.length;
  db.customers = db.customers.filter((x) => x.id !== id);
  if (db.customers.length === before) return notFound(res, 'Customer not found.');
  writeDb(db);
  res.json({ message: 'Customer deleted.', db });
}

// ---- Measurements ----
function createMeasurement(req, res) {
  const m = req.body || {};
  const customerId = Number(m.customerId);
  if (!customerId || !m.garmentType) return badRequest(res, 'Customer and garment type are required.');
  const db = readDb();
  const version = Math.max(0, ...db.measurements.filter((x) => x.customerId === customerId && x.garmentType === m.garmentType).map((x) => x.version)) + 1;
  const record = {
    id: nextId(db.measurements),
    customerId,
    garmentType: m.garmentType,
    measurementDate: m.measurementDate || today(),
    version,
    customMeasurements: m.customMeasurements || '',
    notes: m.notes || '',
  };
  MEAS_FIELDS.forEach((f) => { record[f] = Number(m[f]) || 0; });
  db.measurements.push(record);
  writeDb(db);
  res.status(201).json({ measurement: record, version, db });
}

// ---- Designs ----
function createDesign(req, res) {
  const d = req.body || {};
  if (!d.name || !d.category) return badRequest(res, 'Design name and category are required.');
  const db = readDb();
  const record = {
    id: nextId(db.designs),
    name: String(d.name).trim(),
    category: d.category,
    fabric: d.fabric || '',
    color: d.color || '',
    colorHex: d.colorHex || '#18243a',
    styleDescription: d.styleDescription || '',
    specialInstructions: d.specialInstructions || '',
    imageUrl: d.imageUrl || null,
  };
  db.designs.push(record);
  writeDb(db);
  res.status(201).json({ design: record, db });
}

function deleteDesign(req, res) {
  const id = Number(req.params.id);
  const db = readDb();
  db.designs = db.designs.filter((x) => x.id !== id);
  writeDb(db);
  res.json({ message: 'Design deleted.', db });
}

// ---- Orders (validated & calculated in 8086 Assembly!) ----
function createOrder(req, res) {
  try {
    const o = req.body || {};
    const totalAmount = Number(o.totalAmount) || 0;
    const advancePayment = Number(o.advancePayment) || 0;
    if (!o.customerId || !o.garmentType || totalAmount <= 0) {
      return badRequest(res, 'Customer, garment type, and positive total amount are required.');
    }
    const asmCheck = calcOrder({
      totalAmount,
      advancePayment,
      orderDate: o.orderDate || today(),
      deliveryDate: o.deliveryDate || today(),
      status: o.status || 'Pending',
    });
    if (!asmCheck.advanceValid) return badRequest(res, 'Advance cannot exceed the total amount. (Verified by 8086 CMP/JA)');
    if (!asmCheck.dateValid) return badRequest(res, 'Delivery date cannot be before the order date. (Verified by 8086 CMP/JAE)');

    const db = readDb();
    const id = nextId(db.orders);
    const orderNumber = 'ORD-' + (1000 + id);
    const record = {
      id,
      orderNumber,
      customerId: Number(o.customerId),
      garmentType: o.garmentType,
      designId: Number(o.designId) || 0,
      orderDate: o.orderDate || today(),
      deliveryDate: o.deliveryDate || today(),
      totalAmount,
      advancePayment,
      status: o.status || 'Pending',
      assignedTailor: o.assignedTailor || null,
      specialInstructions: o.specialInstructions || '',
    };
    db.orders.push(record);
    if (advancePayment > 0) {
      db.payments.push({
        id: nextId(db.payments),
        orderId: id,
        amount: advancePayment,
        method: 'Cash',
        paymentDate: record.orderDate,
        note: 'Advance',
      });
    }
    writeDb(db);
    res.status(201).json({ order: record, calculation: asmCheck, db });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function updateOrder(req, res) {
  try {
    const id = Number(req.params.id);
    const o = req.body || {};
    const db = readDb();
    const existing = db.orders.find((x) => x.id === id);
    if (!existing) return notFound(res, 'Order not found.');

    const merged = {
      customerId: Number(o.customerId ?? existing.customerId),
      garmentType: o.garmentType ?? existing.garmentType,
      designId: Number(o.designId ?? existing.designId),
      orderDate: o.orderDate ?? existing.orderDate,
      deliveryDate: o.deliveryDate ?? existing.deliveryDate,
      totalAmount: Number(o.totalAmount ?? existing.totalAmount),
      status: o.status ?? existing.status,
      assignedTailor: o.assignedTailor === '' ? null : (o.assignedTailor ?? existing.assignedTailor),
      specialInstructions: o.specialInstructions ?? existing.specialInstructions,
    };

    const asmCheck = calcOrder({
      totalAmount: merged.totalAmount,
      advancePayment: existing.advancePayment || 0,
      orderDate: merged.orderDate,
      deliveryDate: merged.deliveryDate,
      status: merged.status,
    });
    if (!asmCheck.dateValid) return badRequest(res, 'Delivery date cannot be before the order date. (Verified by 8086 CMP/JAE)');

    Object.assign(existing, merged);
    writeDb(db);
    res.json({ order: existing, calculation: asmCheck, db });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function deleteOrder(req, res) {
  const id = Number(req.params.id);
  const db = readDb();
  db.orders = db.orders.filter((x) => x.id !== id);
  db.payments = db.payments.filter((p) => p.orderId !== id);
  writeDb(db);
  res.json({ message: 'Order deleted.', db });
}

// ---- Payments (validated & totaled in 8086 Assembly!) ----
function createPayment(req, res) {
  try {
    const p = req.body || {};
    const orderId = Number(p.orderId);
    const amount = Number(p.amount) || 0;
    const db = readDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) return notFound(res, 'Order not found.');

    const existingAmounts = db.payments.filter((x) => x.orderId === orderId).map((x) => x.amount);
    const asmCheck = calcPayment({ totalAmount: order.totalAmount, existingPayments: existingAmounts, newAmount: amount });
    if (!asmCheck.paymentValid) {
      if (amount <= 0) return badRequest(res, 'Amount must be greater than zero. (Verified by 8086 OR/JZ)');
      return badRequest(res, `Amount cannot exceed Rs. ${asmCheck.balance.toLocaleString('en-US')}. (Verified by 8086 CMP/JA)`);
    }

    const record = {
      id: nextId(db.payments),
      orderId,
      amount,
      method: p.method || 'Cash',
      paymentDate: p.paymentDate || today(),
      note: p.note || '',
    };
    db.payments.push(record);
    writeDb(db);
    const updatedCalc = calcPayment({ totalAmount: order.totalAmount, existingPayments: [...existingAmounts, amount], newAmount: 0 });
    res.status(201).json({ payment: record, calculation: updatedCalc, db });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---- Production ----
function advanceProduction(req, res) {
  try {
    const id = Number(req.params.id);
    const db = readDb();
    const order = db.orders.find((o) => o.id === id);
    if (!order) return notFound(res, 'Order not found.');
    const next = NEXT_STAGE[order.status];
    if (!next) return badRequest(res, `Order ${order.orderNumber} is already at the final stage.`);
    order.status = next;
    if ((next === 'Cutting' || next === 'Stitching') && !order.assignedTailor) {
      order.assignedTailor = TAILORS[0];
    }
    writeDb(db);
    const production = calcProduction(db.orders);
    res.json({ order, production, db });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---- FitFix ----
function createFitFix(req, res) {
  const f = req.body || {};
  const orderId = Number(f.orderId);
  if (!orderId || !f.description) return badRequest(res, 'Order and description are required.');
  const db = readDb();
  const id = nextId(db.fitFixIssues);
  const record = {
    id,
    orderId,
    description: f.description,
    originalMeasurement: f.originalMeasurement || '',
    revisedMeasurement: f.revisedMeasurement || '',
    reason: f.reason || '',
    assignedTailor: f.assignedTailor || TAILORS[0],
    status: 'Reported',
    reportedOn: today(),
    completedOn: null,
  };
  db.fitFixIssues.push(record);
  const order = db.orders.find((o) => o.id === orderId);
  if (order && order.status !== 'Delivered') order.status = 'Alteration';
  writeDb(db);
  res.status(201).json({ issue: record, db });
}

function updateFitFixStatus(req, res) {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!['Reported', 'In Progress', 'Completed'].includes(status)) {
    return badRequest(res, 'Invalid FitFix status.');
  }
  const db = readDb();
  const issue = db.fitFixIssues.find((x) => x.id === id);
  if (!issue) return notFound(res, 'Fitting issue not found.');
  issue.status = status;
  issue.completedOn = status === 'Completed' ? today() : null;
  writeDb(db);
  res.json({ issue, db });
}

module.exports = {
  getDb,
  handleReset,
  login,
  register,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  createMeasurement,
  createDesign,
  deleteDesign,
  createOrder,
  updateOrder,
  deleteOrder,
  createPayment,
  advanceProduction,
  createFitFix,
  updateFitFixStatus,
};
