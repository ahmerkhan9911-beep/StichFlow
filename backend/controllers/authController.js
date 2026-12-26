const { readDb, writeDb, nextId, findById, sanitizeUser } = require('../services/dataStore');
const { createSession, revokeSession } = require('../middleware/auth');
const { notify } = require('../services/notificationService');

// Customer self-registration ONLY (Admin creates Tailors)
function register(req, res) {
  const { fullName, email, password, confirmPassword, phone = '', address = '' } = req.body || {};
  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }
  const db = readDb();
  const normEmail = String(email || '').trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
    return res.status(409).json({ error: 'This email is already registered.' });
  }

  const customer = {
    id: nextId(db.customers),
    userId: null,
    name: String(fullName).trim(),
    email: normEmail,
    phone: String(phone || '0300-0000000').trim(),
    address: String(address || '').trim(),
    registeredOn: new Date().toISOString().slice(0, 10),
    notes: '',
  };
  const user = {
    id: nextId(db.users),
    fullName: customer.name,
    email: normEmail,
    password: String(password),
    role: 'Customer',
    phone: customer.phone,
    customerId: customer.id,
    tailorId: null,
    isActive: true,
  };
  customer.userId = user.id;

  db.customers.push(customer);
  db.users.push(user);
  writeDb(db);

  notify({
    recipientRole: 'Admin',
    category: 'Customer',
    level: 'info',
    title: 'New Customer Registered',
    message: `${user.fullName} (${user.email}) created a customer account.`,
    link: `/Customers/Details/${customer.id}`,
  });

  const token = createSession(user);
  return res.status(201).json({
    message: 'Account created successfully.',
    token,
    user: sanitizeUser(user),
  });
}

function login(req, res) {
  const { email, password } = req.body || {};
  const db = readDb();
  const normEmail = String(email || '').trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normEmail);
  if (!user || user.password !== String(password || '')) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (user.isActive === false) {
    return res.status(403).json({ error: 'Your account has been deactivated. Contact Admin.' });
  }
  const token = createSession(user);
  return res.json({ token, user: sanitizeUser(user) });
}

function logout(req, res) {
  revokeSession(req.sessionToken);
  return res.json({ message: 'Signed out.' });
}

function me(req, res) {
  const db = readDb();
  let profile = null;
  if (req.user.role === 'Customer' && req.user.customerId) {
    profile = findById(db.customers, req.user.customerId);
  } else if (req.user.role === 'Tailor' && req.user.tailorId) {
    profile = findById(db.tailors, req.user.tailorId);
  }
  return res.json({ user: sanitizeUser(req.user), profile });
}

function updateProfile(req, res) {
  const { fullName, phone, address, currentPassword, newPassword } = req.body || {};
  const db = readDb();
  const user = findById(db.users, req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  if (fullName) user.fullName = String(fullName).trim();
  if (phone !== undefined) user.phone = String(phone).trim();

  if (newPassword) {
    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required to set a new password.' });
    }
    if (user.password !== String(currentPassword)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    user.password = String(newPassword);
  }

  if (user.role === 'Customer' && user.customerId) {
    const cust = findById(db.customers, user.customerId);
    if (cust) {
      if (fullName) cust.name = user.fullName;
      if (phone !== undefined) cust.phone = user.phone;
      if (address !== undefined) cust.address = String(address).trim();
    }
  } else if (user.role === 'Tailor' && user.tailorId) {
    const tailor = findById(db.tailors, user.tailorId);
    if (tailor) {
      if (fullName) tailor.name = user.fullName;
      if (phone !== undefined) tailor.phone = user.phone;
    }
  }

  writeDb(db);
  return res.json({ message: 'Profile updated.', user: sanitizeUser(user) });
}

module.exports = { register, login, logout, me, updateProfile };
