const { readDb, writeDb, nextId, findById } = require('../services/dataStore');

function listTailors(req, res) {
  const db = readDb();
  const tailors = db.tailors.map((t) => {
    const assigned = db.orders.filter((o) => Number(o.assignedTailorId) === Number(t.id));
    const activeWorkload = assigned.filter((o) => !['Delivered', 'Completed', 'Rejected'].includes(o.status)).length;
    const completedCount = assigned.filter((o) => ['Delivered', 'Completed'].includes(o.status)).length;
    return { ...t, totalAssigned: assigned.length, activeWorkload, completedCount };
  });
  return res.json({ tailors });
}

function getTailor(req, res) {
  const db = readDb();
  const tailor = findById(db.tailors, req.params.id);
  if (!tailor) return res.status(404).json({ error: 'Tailor not found.' });
  const orders = db.orders
    .filter((o) => Number(o.assignedTailorId) === Number(tailor.id))
    .map((o) => ({
      ...o,
      customer: findById(db.customers, o.customerId),
      design: findById(db.designs, o.designId),
    }))
    .sort((a, b) => (a.deliveryDate || '').localeCompare(b.deliveryDate || ''));
  return res.json({ tailor, orders });
}

function createTailor(req, res) {
  const { name, phone, email, password = 'Tailor@123', specialization = 'General Tailoring', experienceYears = 1, notes = '' } = req.body || {};
  const db = readDb();
  const normEmail = String(email || '').trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
    return res.status(409).json({ error: 'Email already registered.' });
  }
  const tailor = {
    id: nextId(db.tailors),
    userId: null,
    name: String(name).trim(),
    phone: String(phone).trim(),
    email: normEmail,
    specialization,
    experienceYears: Number(experienceYears) || 1,
    isActive: true,
    notes: String(notes || ''),
  };
  const user = {
    id: nextId(db.users),
    fullName: tailor.name,
    email: normEmail,
    password: String(password || 'Tailor@123'),
    role: 'Tailor',
    phone: tailor.phone,
    customerId: null,
    tailorId: tailor.id,
    isActive: true,
  };
  tailor.userId = user.id;
  db.tailors.push(tailor);
  db.users.push(user);
  writeDb(db);
  return res.status(201).json({ tailor, message: `Tailor ${tailor.name} created with login account.` });
}

function updateTailor(req, res) {
  const db = readDb();
  const tailor = findById(db.tailors, req.params.id);
  if (!tailor) return res.status(404).json({ error: 'Tailor not found.' });

  const { name, phone, specialization, experienceYears, isActive, notes } = req.body || {};
  if (name !== undefined) tailor.name = String(name).trim();
  if (phone !== undefined) tailor.phone = String(phone).trim();
  if (specialization !== undefined) tailor.specialization = specialization;
  if (experienceYears !== undefined) tailor.experienceYears = Number(experienceYears) || 0;
  if (typeof isActive === 'boolean') tailor.isActive = isActive;
  if (notes !== undefined) tailor.notes = String(notes);

  if (tailor.userId) {
    const user = findById(db.users, tailor.userId);
    if (user) {
      user.fullName = tailor.name;
      user.phone = tailor.phone;
      user.isActive = tailor.isActive;
    }
  }
  writeDb(db);
  return res.json({ tailor, message: 'Tailor updated.' });
}

function toggleTailorStatus(req, res) {
  const db = readDb();
  const tailor = findById(db.tailors, req.params.id);
  if (!tailor) return res.status(404).json({ error: 'Tailor not found.' });
  tailor.isActive = !tailor.isActive;
  if (tailor.userId) {
    const user = findById(db.users, tailor.userId);
    if (user) user.isActive = tailor.isActive;
  }
  writeDb(db);
  return res.json({ tailor, message: `Tailor ${tailor.isActive ? 'activated' : 'deactivated'}.` });
}

module.exports = { listTailors, getTailor, createTailor, updateTailor, toggleTailorStatus };
