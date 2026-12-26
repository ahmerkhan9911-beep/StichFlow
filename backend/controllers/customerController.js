const { readDb, writeDb, nextId, findById } = require('../services/dataStore');

function listCustomers(req, res) {
  const db = readDb();
  if (req.user.role === 'Tailor') {
    const assignedCustomerIds = new Set(
      db.orders
        .filter((o) => Number(o.assignedTailorId) === Number(req.user.tailorId))
        .map((o) => Number(o.customerId))
    );
    const customers = db.customers.filter((c) => assignedCustomerIds.has(Number(c.id)));
    return res.json({ customers });
  }
  const customers = db.customers.map((c) => ({
    ...c,
    orderCount: db.orders.filter((o) => Number(o.customerId) === Number(c.id)).length,
  }));
  return res.json({ customers });
}

function getCustomer(req, res) {
  const db = readDb();
  const c = findById(db.customers, req.params.id);
  if (!c) return res.status(404).json({ error: 'Customer not found.' });

  if (req.user.role === 'Customer' && Number(req.user.customerId) !== Number(c.id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (req.user.role === 'Tailor') {
    const hasAssigned = db.orders.some(
      (o) => Number(o.assignedTailorId) === Number(req.user.tailorId) && Number(o.customerId) === Number(c.id)
    );
    if (!hasAssigned) {
      return res.status(403).json({ error: 'Tailors can only view customers from assigned orders.' });
    }
  }

  const orders = db.orders
    .filter((o) => Number(o.customerId) === Number(c.id) && (req.user.role !== 'Tailor' || Number(o.assignedTailorId) === Number(req.user.tailorId)))
    .map((o) => ({
      ...o,
      design: findById(db.designs, o.designId),
      tailor: findById(db.tailors, o.assignedTailorId),
    }));
  const measurements = db.measurements
    .filter((m) => Number(m.customerId) === Number(c.id))
    .sort((a, b) => b.version - a.version);

  return res.json({ customer: c, orders, measurements });
}

function createCustomer(req, res) {
  const { name, phone, email = '', address = '', registeredOn, notes = '', password } = req.body || {};
  const db = readDb();
  const customer = {
    id: nextId(db.customers),
    userId: null,
    name: String(name).trim(),
    phone: String(phone).trim(),
    email: String(email || '').trim().toLowerCase(),
    address: String(address || '').trim(),
    registeredOn: registeredOn || new Date().toISOString().slice(0, 10),
    notes: String(notes || ''),
  };

  if (customer.email && password) {
    if (!db.users.some((u) => u.email.toLowerCase() === customer.email)) {
      const user = {
        id: nextId(db.users),
        fullName: customer.name,
        email: customer.email,
        password: String(password),
        role: 'Customer',
        phone: customer.phone,
        customerId: customer.id,
        tailorId: null,
        isActive: true,
      };
      customer.userId = user.id;
      db.users.push(user);
    }
  }

  db.customers.push(customer);
  writeDb(db);
  return res.status(201).json({ customer, message: 'Customer added.' });
}

function updateCustomer(req, res) {
  const db = readDb();
  const customer = findById(db.customers, req.params.id);
  if (!customer) return res.status(404).json({ error: 'Customer not found.' });

  const { name, phone, email, address, registeredOn, notes } = req.body || {};
  if (name !== undefined) customer.name = String(name).trim();
  if (phone !== undefined) customer.phone = String(phone).trim();
  if (email !== undefined) customer.email = String(email).trim().toLowerCase();
  if (address !== undefined) customer.address = String(address).trim();
  if (registeredOn !== undefined) customer.registeredOn = registeredOn;
  if (notes !== undefined) customer.notes = String(notes);

  if (customer.userId) {
    const user = findById(db.users, customer.userId);
    if (user) {
      user.fullName = customer.name;
      user.phone = customer.phone;
    }
  }

  writeDb(db);
  return res.json({ customer, message: 'Customer updated.' });
}

function deleteCustomer(req, res) {
  const db = readDb();
  const target = Number(req.params.id);
  const customer = findById(db.customers, target);
  if (!customer) return res.status(404).json({ error: 'Customer not found.' });

  if (db.orders.some((o) => Number(o.customerId) === target)) {
    return res.status(400).json({ error: 'Cannot delete a customer who has existing orders.' });
  }
  db.customers = db.customers.filter((c) => Number(c.id) !== target);
  db.measurements = db.measurements.filter((m) => Number(m.customerId) !== target);
  if (customer.userId) {
    db.users = db.users.filter((u) => Number(u.id) !== Number(customer.userId));
  }
  writeDb(db);
  return res.json({ message: 'Customer deleted.' });
}

module.exports = { listCustomers, getCustomer, createCustomer, updateCustomer, deleteCustomer };
