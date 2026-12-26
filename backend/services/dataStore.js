// Safe JSON File Database Service (uses Node.js built-in fs + path only)
// Stores all StitchFlow Pro data in backend/data/db.json with atomic temp-file writes.
const fs = require('fs');
const path = require('path');
const { daysFromToday: d } = require('../utils/dates');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const COLLECTIONS = [
  'users',
  'customers',
  'tailors',
  'designs',
  'orders',
  'measurements',
  'payments',
  'notifications',
  'reviews',
];

function createEmptyDb() {
  return {
    users: [],
    customers: [],
    tailors: [],
    designs: [],
    orders: [],
    measurements: [],
    payments: [],
    notifications: [],
    reviews: [],
  };
}

function normalizeDb(raw) {
  const db = createEmptyDb();
  for (const key of COLLECTIONS) {
    db[key] = Array.isArray(raw?.[key]) ? raw[key] : [];
  }
  return db;
}

function readDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const seeded = createSeed();
    writeDb(seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return normalizeDb(JSON.parse(raw));
  } catch (err) {
    throw new Error(`Failed to read db.json: ${err.message}`);
  }
}

// Atomic safe write: write to temp file first, then rename over db.json
function writeDb(db) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const clean = normalizeDb(db);
  const tmpFile = path.join(DATA_DIR, `db.${Date.now()}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(clean, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  return clean;
}

function nextId(list) {
  if (!Array.isArray(list) || list.length === 0) return 1;
  return Math.max(0, ...list.map((item) => Number(item.id) || 0)) + 1;
}

function findById(list, id) {
  const target = Number(id);
  return list.find((item) => Number(item.id) === target) || null;
}

function insert(collection, record) {
  const db = readDb();
  const id = nextId(db[collection]);
  const created = { id, ...record };
  db[collection].push(created);
  writeDb(db);
  return created;
}

function updateById(collection, id, patch) {
  const db = readDb();
  const item = findById(db[collection], id);
  if (!item) return null;
  Object.assign(item, patch, { id: item.id });
  writeDb(db);
  return item;
}

function deleteById(collection, id) {
  const db = readDb();
  const target = Number(id);
  const before = db[collection].length;
  db[collection] = db[collection].filter((item) => Number(item.id) !== target);
  if (db[collection].length === before) return false;
  writeDb(db);
  return true;
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.fullName,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    phone: u.phone || '',
    customerId: u.customerId ?? null,
    tailorId: u.tailorId ?? null,
    isActive: u.isActive !== false,
  };
}

function createSeed() {
  const hist = (prev, next, by, byName, role, note = '') => ({
    previousStatus: prev,
    newStatus: next,
    updatedBy: by,
    updatedByName: byName,
    updatedByRole: role,
    note,
    at: new Date().toISOString(),
  });

  const users = [
    { id: 1, fullName: 'Hamza Rafiq', email: 'admin@stitchflow.pk', password: 'Admin@123', role: 'Admin', phone: '0300-0000000', customerId: null, tailorId: null, isActive: true },
    { id: 2, fullName: 'Master Rashid', email: 'rashid@stitchflow.pk', password: 'Tailor@123', role: 'Tailor', phone: '0301-1112233', customerId: null, tailorId: 1, isActive: true },
    { id: 3, fullName: 'Imran Khan', email: 'imran@stitchflow.pk', password: 'Tailor@123', role: 'Tailor', phone: '0302-2223344', customerId: null, tailorId: 2, isActive: true },
    { id: 4, fullName: 'Salman Butt', email: 'salman@stitchflow.pk', password: 'Tailor@123', role: 'Tailor', phone: '0303-3334455', customerId: null, tailorId: 3, isActive: true },
    { id: 5, fullName: 'Nadia Tariq', email: 'nadia@stitchflow.pk', password: 'Tailor@123', role: 'Tailor', phone: '0304-4445566', customerId: null, tailorId: 4, isActive: true },
    { id: 6, fullName: 'Ali Raza', email: 'ali.raza@example.com', password: 'Customer@123', role: 'Customer', phone: '0300-1234567', customerId: 1, tailorId: null, isActive: true },
    { id: 7, fullName: 'Fatima Noor', email: 'fatima.noor@example.com', password: 'Customer@123', role: 'Customer', phone: '0321-7654321', customerId: 2, tailorId: null, isActive: true },
    { id: 8, fullName: 'Usman Tariq', email: 'usman.tariq@example.com', password: 'Customer@123', role: 'Customer', phone: '0333-9988776', customerId: 3, tailorId: null, isActive: true },
    { id: 9, fullName: 'Sana Malik', email: 'sana.malik@example.com', password: 'Customer@123', role: 'Customer', phone: '0345-1122334', customerId: 4, tailorId: null, isActive: true },
    { id: 10, fullName: 'Bilal Ahmed', email: 'bilal.ahmed@example.com', password: 'Customer@123', role: 'Customer', phone: '0301-5566778', customerId: 5, tailorId: null, isActive: true },
    { id: 11, fullName: 'Hira Shahid', email: 'hira.shahid@example.com', password: 'Customer@123', role: 'Customer', phone: '0312-4455667', customerId: 6, tailorId: null, isActive: true },
    { id: 12, fullName: 'Zain Abbas', email: 'zain.abbas@example.com', password: 'Customer@123', role: 'Customer', phone: '0322-8899001', customerId: 7, tailorId: null, isActive: true },
    { id: 13, fullName: 'Maryam Khan', email: 'maryam.khan@example.com', password: 'Customer@123', role: 'Customer', phone: '0310-2233445', customerId: 8, tailorId: null, isActive: true },
    { id: 14, fullName: 'Junaid Saeed', email: 'junaid@gmail.com', password: 'Customer@123', role: 'Customer', phone: '031245789076', customerId: 9, tailorId: null, isActive: true },
  ];

  const tailors = [
    { id: 1, userId: 2, name: 'Master Rashid', phone: '0301-1112233', email: 'rashid@stitchflow.pk', specialization: 'Sherwani & Business Suits', experienceYears: 14, isActive: true, notes: '' },
    { id: 2, userId: 3, name: 'Imran Khan', phone: '0302-2223344', email: 'imran@stitchflow.pk', specialization: 'Shalwar Kameez & Kurta', experienceYears: 8, isActive: true, notes: '' },
    { id: 3, userId: 4, name: 'Salman Butt', phone: '0303-3334455', email: 'salman@stitchflow.pk', specialization: 'Waistcoats & Formal Wear', experienceYears: 6, isActive: true, notes: '' },
    { id: 4, userId: 5, name: 'Nadia Tariq', phone: '0304-4445566', email: 'nadia@stitchflow.pk', specialization: 'Bridal & Ladies Suits', experienceYears: 10, isActive: true, notes: '' },
  ];

  const customers = [
    { id: 1, userId: 6, name: 'Ali Raza', phone: '0300-1234567', email: 'ali.raza@example.com', address: 'House 12, Gulberg III, Lahore', registeredOn: '2026-05-17', notes: 'Prefers loose fit. Regular customer.' },
    { id: 2, userId: 7, name: 'Fatima Noor', phone: '0321-7654321', email: 'fatima.noor@example.com', address: '45-B, DHA Phase 5, Lahore', registeredOn: '2026-06-26', notes: 'Likes embroidered necklines.' },
    { id: 3, userId: 8, name: 'Usman Tariq', phone: '0333-9988776', email: 'usman.tariq@example.com', address: 'Street 7, Model Town, Lahore', registeredOn: '2026-07-26', notes: 'Wedding sherwani order.' },
    { id: 4, userId: 9, name: 'Sana Malik', phone: '0345-1122334', email: 'sana.malik@example.com', address: 'Block C, Johar Town, Lahore', registeredOn: '2026-08-25', notes: '' },
    { id: 5, userId: 10, name: 'Bilal Ahmed', phone: '0301-5566778', email: 'bilal.ahmed@example.com', address: 'Main Boulevard, Bahria Town, Lahore', registeredOn: '2026-09-19', notes: 'Corporate client - business suits.' },
    { id: 6, userId: 11, name: 'Hira Shahid', phone: '0312-4455667', email: 'hira.shahid@example.com', address: 'Askari 10, Lahore Cantt', registeredOn: '2026-10-14', notes: 'Bridal outfits.' },
    { id: 7, userId: 12, name: 'Zain Abbas', phone: '0322-8899001', email: 'zain.abbas@example.com', address: 'Wapda Town, Lahore', registeredOn: '2026-11-13', notes: '' },
    { id: 8, userId: 13, name: 'Maryam Khan', phone: '0310-2233445', email: 'maryam.khan@example.com', address: 'Faisal Town, Lahore', registeredOn: '2026-12-08', notes: 'Referred by Fatima Noor.' },
    { id: 9, userId: 14, name: 'Junaid Saeed', phone: '031245789076', email: 'junaid@gmail.com', address: 'shahdara lahore', registeredOn: '2026-12-23', notes: 'stich my suit for eid' },
  ];

  const designs = [
    { id: 1, name: 'Classic Shalwar Kameez', category: 'Shalwar Kameez', fabric: 'Wash & Wear', color: 'Off White', colorHex: '#E9E2D3', price: 6500, styleDescription: 'Straight cut, collar with cuff buttons.', specialInstructions: 'Double stitched seams.', imageUrl: null, isActive: true },
    { id: 2, name: 'Embroidered Lawn Three-Piece', category: 'Three-Piece Suit', fabric: 'Lawn', color: 'Sage Green', colorHex: '#8FA58B', price: 12000, styleDescription: 'Embroidered neckline with chiffon dupatta.', specialInstructions: 'Match thread to dupatta border.', imageUrl: null, isActive: true },
    { id: 3, name: 'Royal Wedding Sherwani', category: 'Sherwani', fabric: 'Jamawar', color: 'Deep Maroon', colorHex: '#6E1F2E', price: 45000, styleDescription: 'High collar, gold buttons, contrast piping.', specialInstructions: 'Lining in silk.', imageUrl: null, isActive: true },
    { id: 4, name: 'Formal Waistcoat', category: 'Waistcoat', fabric: 'Wool Blend', color: 'Charcoal', colorHex: '#3A3F4B', price: 8500, styleDescription: 'Five button, notch lapel.', specialInstructions: '', imageUrl: null, isActive: true },
    { id: 5, name: 'Bridal Lehenga', category: 'Lehenga', fabric: 'Raw Silk', color: 'Rose Gold', colorHex: '#C98F86', price: 55000, styleDescription: 'Heavy zardozi work, flared skirt.', specialInstructions: 'Two fittings required.', imageUrl: null, isActive: true },
    { id: 6, name: 'Slim Fit Business Suit', category: 'Business Suit', fabric: 'Italian Wool', color: 'Navy', colorHex: '#18243A', price: 28000, styleDescription: 'Two-button slim fit jacket and tapered trouser.', specialInstructions: 'Peak lapel.', imageUrl: null, isActive: true },
  ];

  const measurements = [
    { id: 1, customerId: 1, garmentType: 'Shalwar Kameez', measurementDate: '2026-06-06', version: 1, inputUnit: 'in', Shoulder: 18, Chest: 40, Waist: 34, Hips: 40, SleeveLength: 24, ShirtLength: 42, TrouserLength: 40, Neck: 15.5, Armhole: 20, customMeasurements: '', notes: 'First measurement.', createdBy: 6, verificationStatus: 'Verified', clarificationNote: '', verifiedBy: 3, verifiedAt: '2026-06-07T10:00:00.000Z' },
    { id: 2, customerId: 1, garmentType: 'Shalwar Kameez', measurementDate: '2026-12-11', version: 2, inputUnit: 'in', Shoulder: 18.5, Chest: 41, Waist: 35.5, Hips: 41, SleeveLength: 24, ShirtLength: 42, TrouserLength: 40, Neck: 15.5, Armhole: 20.5, customMeasurements: '', notes: 'Gained a little weight - waist updated.', createdBy: 6, verificationStatus: 'Verified', clarificationNote: '', verifiedBy: 3, verifiedAt: '2026-12-11T12:00:00.000Z' },
    { id: 3, customerId: 2, garmentType: 'Three-Piece Suit', measurementDate: '2026-07-26', version: 1, inputUnit: 'in', Shoulder: 15, Chest: 36, Waist: 30, Hips: 38, SleeveLength: 22, ShirtLength: 38, TrouserLength: 38, Neck: 13, Armhole: 17, customMeasurements: '', notes: '', createdBy: 7, verificationStatus: 'Pending', clarificationNote: '', verifiedBy: null, verifiedAt: null },
    { id: 4, customerId: 3, garmentType: 'Sherwani', measurementDate: '2026-09-24', version: 1, inputUnit: 'in', Shoulder: 19, Chest: 42, Waist: 36, Hips: 42, SleeveLength: 25, ShirtLength: 44, TrouserLength: 41, Neck: 16, Armhole: 21, customMeasurements: '', notes: 'Wedding fit - slightly relaxed.', createdBy: 8, verificationStatus: 'Verified', clarificationNote: '', verifiedBy: 2, verifiedAt: '2026-09-25T10:00:00.000Z' },
    { id: 5, customerId: 4, garmentType: 'Waistcoat', measurementDate: '2026-10-24', version: 1, inputUnit: 'in', Shoulder: 16, Chest: 37, Waist: 31, Hips: 39, SleeveLength: 0, ShirtLength: 25, TrouserLength: 0, Neck: 14, Armhole: 18, customMeasurements: '', notes: '', createdBy: 9, verificationStatus: 'Pending', clarificationNote: '', verifiedBy: null, verifiedAt: null },
    { id: 6, customerId: 5, garmentType: 'Business Suit', measurementDate: '2026-10-04', version: 1, inputUnit: 'in', Shoulder: 18, Chest: 41, Waist: 36, Hips: 41, SleeveLength: 25, ShirtLength: 30, TrouserLength: 42, Neck: 16, Armhole: 21, customMeasurements: '', notes: '', createdBy: 10, verificationStatus: 'Verified', clarificationNote: '', verifiedBy: 2, verifiedAt: '2026-10-05T10:00:00.000Z' },
  ];

  const orders = [
    { id: 1, orderNumber: 'ORD-1001', customerId: 1, garmentType: 'Shalwar Kameez', designId: 1, measurementId: 2, measurementMethod: 'Existing', assignedTailorId: 2, customization: 'Collar extra stiffening', orderDate: '2026-12-11', deliveryDate: d(-1), totalAmount: 6500, advancePayment: 3000, status: 'Stitching', specialInstructions: 'Collar needs extra stiffening.', rejectionReason: '', statusHistory: [hist('', 'Pending', 6, 'Ali Raza', 'Customer', 'Order placed'), hist('Pending', 'Approved', 1, 'Hamza Rafiq', 'Admin'), hist('Approved', 'Assigned', 1, 'Hamza Rafiq', 'Admin', 'Assigned to Imran Khan'), hist('Assigned', 'Stitching', 3, 'Imran Khan', 'Tailor', 'Stitching started')] },
    { id: 2, orderNumber: 'ORD-1002', customerId: 2, garmentType: 'Three-Piece Suit', designId: 2, measurementId: 3, measurementMethod: 'New', assignedTailorId: 4, customization: 'Match thread to dupatta', orderDate: '2026-12-14', deliveryDate: d(1), totalAmount: 12000, advancePayment: 6000, status: 'Fitting', specialInstructions: 'Trial scheduled tomorrow.', rejectionReason: '', statusHistory: [hist('', 'Pending', 7, 'Fatima Noor', 'Customer', 'Order placed'), hist('Pending', 'Approved', 1, 'Hamza Rafiq', 'Admin'), hist('Approved', 'Assigned', 1, 'Hamza Rafiq', 'Admin', 'Assigned to Nadia Tariq'), hist('Assigned', 'Fitting', 5, 'Nadia Tariq', 'Tailor', 'Ready for fitting')] },
    { id: 3, orderNumber: 'ORD-1003', customerId: 3, garmentType: 'Sherwani', designId: 3, measurementId: 4, measurementMethod: 'Existing', assignedTailorId: 1, customization: 'Silk lining, gold buttons', orderDate: '2026-12-03', deliveryDate: d(10), totalAmount: 45000, advancePayment: 20000, status: 'Cutting', specialInstructions: 'Wedding on the 25th.', rejectionReason: '', statusHistory: [hist('', 'Pending', 8, 'Usman Tariq', 'Customer', 'Order placed'), hist('Pending', 'Assigned', 1, 'Hamza Rafiq', 'Admin', 'Assigned to Master Rashid'), hist('Assigned', 'Cutting', 2, 'Master Rashid', 'Tailor', 'Cutting started')] },
    { id: 4, orderNumber: 'ORD-1004', customerId: 4, garmentType: 'Waistcoat', designId: 4, measurementId: 5, measurementMethod: 'New', assignedTailorId: 3, customization: 'Notch lapel', orderDate: '2026-12-17', deliveryDate: d(5), totalAmount: 8500, advancePayment: 4000, status: 'Assigned', specialInstructions: '', rejectionReason: '', statusHistory: [hist('', 'Pending', 9, 'Sana Malik', 'Customer', 'Order placed'), hist('Pending', 'Approved', 1, 'Hamza Rafiq', 'Admin'), hist('Approved', 'Assigned', 1, 'Hamza Rafiq', 'Admin', 'Assigned to Salman Butt')] },
    { id: 5, orderNumber: 'ORD-1005', customerId: 5, garmentType: 'Business Suit', designId: 6, measurementId: 6, measurementMethod: 'Existing', assignedTailorId: 1, customization: 'Peak lapel', orderDate: '2026-12-08', deliveryDate: d(0), totalAmount: 28000, advancePayment: 15000, status: 'Ready for Delivery', specialInstructions: 'Deliver before noon.', rejectionReason: '', statusHistory: [hist('', 'Pending', 10, 'Bilal Ahmed', 'Customer', 'Order placed'), hist('Quality Check', 'Ready for Delivery', 2, 'Master Rashid', 'Tailor', 'QC passed')] },
    { id: 6, orderNumber: 'ORD-1006', customerId: 6, garmentType: 'Lehenga', designId: 5, measurementId: null, measurementMethod: 'New', assignedTailorId: 4, customization: 'Heavy zardozi border', orderDate: '2026-11-28', deliveryDate: d(-3), totalAmount: 55000, advancePayment: 25000, status: 'Completed', specialInstructions: '', rejectionReason: '', statusHistory: [hist('', 'Pending', 11, 'Hira Shahid', 'Customer', 'Order placed'), hist('Delivered', 'Completed', 1, 'Hamza Rafiq', 'Admin', 'Completed')] },
    { id: 7, orderNumber: 'ORD-1007', customerId: 7, garmentType: 'Kurta', designId: 1, measurementId: null, measurementMethod: 'New', assignedTailorId: null, customization: 'Standard fit', orderDate: '2026-12-20', deliveryDate: d(7), totalAmount: 4500, advancePayment: 1500, status: 'Pending', specialInstructions: '', rejectionReason: '', statusHistory: [hist('', 'Pending', 12, 'Zain Abbas', 'Customer', 'Awaiting approval')] },
    { id: 8, orderNumber: 'ORD-1008', customerId: 8, garmentType: 'Shalwar Kameez', designId: 1, measurementId: null, measurementMethod: 'Existing', assignedTailorId: 2, customization: 'Straight cut', orderDate: '2026-12-05', deliveryDate: d(-8), totalAmount: 7000, advancePayment: 3000, status: 'Delivered', specialInstructions: '', rejectionReason: '', statusHistory: [hist('', 'Pending', 13, 'Maryam Khan', 'Customer', 'Order placed'), hist('Ready for Delivery', 'Delivered', 1, 'Hamza Rafiq', 'Admin')] },
    { id: 9, orderNumber: 'ORD-1009', customerId: 1, garmentType: 'Waistcoat', designId: 4, measurementId: 2, measurementMethod: 'Existing', assignedTailorId: 3, customization: 'Waist loosened', orderDate: '2026-12-13', deliveryDate: d(2), totalAmount: 9000, advancePayment: 5000, status: 'Fitting', specialInstructions: 'Waist loosened after fitting.', rejectionReason: '', statusHistory: [hist('', 'Pending', 6, 'Ali Raza', 'Customer', 'Order placed'), hist('Stitching', 'Fitting', 4, 'Salman Butt', 'Tailor', 'Waist loosened')] },
    { id: 10, orderNumber: 'ORD-1010', customerId: 2, garmentType: 'Kurta', designId: 2, measurementId: 3, measurementMethod: 'Existing', assignedTailorId: 2, customization: 'Light embroidery', orderDate: '2026-11-23', deliveryDate: d(-15), totalAmount: 5000, advancePayment: 2000, status: 'Delivered', specialInstructions: '', rejectionReason: '', statusHistory: [hist('', 'Pending', 7, 'Fatima Noor', 'Customer', 'Order placed'), hist('Ready for Delivery', 'Delivered', 1, 'Hamza Rafiq', 'Admin')] },
  ];

  const payments = [
    { id: 1, orderId: 1, customerId: 1, amount: 3000, method: 'Cash', paymentDate: '2026-12-11', note: 'Advance', recordedBy: 1 },
    { id: 2, orderId: 2, customerId: 2, amount: 6000, method: 'JazzCash', paymentDate: '2026-12-14', note: 'Advance', recordedBy: 1 },
    { id: 3, orderId: 3, customerId: 3, amount: 20000, method: 'Bank Transfer', paymentDate: '2026-12-03', note: 'Advance', recordedBy: 1 },
    { id: 4, orderId: 4, customerId: 4, amount: 4000, method: 'Cash', paymentDate: '2026-12-17', note: 'Advance', recordedBy: 1 },
    { id: 5, orderId: 5, customerId: 5, amount: 15000, method: 'Card', paymentDate: '2026-12-08', note: 'Advance', recordedBy: 1 },
    { id: 6, orderId: 5, customerId: 5, amount: 8000, method: 'Cash', paymentDate: '2026-12-19', note: 'Second installment', recordedBy: 1 },
    { id: 7, orderId: 6, customerId: 6, amount: 25000, method: 'Bank Transfer', paymentDate: '2026-11-28', note: 'Advance', recordedBy: 1 },
    { id: 8, orderId: 6, customerId: 6, amount: 30000, method: 'Bank Transfer', paymentDate: '2026-12-20', note: 'Final payment', recordedBy: 1 },
    { id: 9, orderId: 7, customerId: 7, amount: 1500, method: 'Easypaisa', paymentDate: '2026-12-20', note: 'Advance', recordedBy: 1 },
    { id: 10, orderId: 8, customerId: 8, amount: 3000, method: 'Cash', paymentDate: '2026-12-05', note: 'Advance', recordedBy: 1 },
    { id: 11, orderId: 8, customerId: 8, amount: 4000, method: 'Cash', paymentDate: '2026-12-15', note: 'Final payment', recordedBy: 1 },
    { id: 12, orderId: 9, customerId: 1, amount: 5000, method: 'Cash', paymentDate: '2026-12-13', note: 'Advance', recordedBy: 1 },
    { id: 13, orderId: 10, customerId: 2, amount: 2000, method: 'Cash', paymentDate: '2026-11-23', note: 'Advance', recordedBy: 1 },
    { id: 14, orderId: 10, customerId: 2, amount: 3000, method: 'Cash', paymentDate: '2026-12-08', note: 'Final payment', recordedBy: 1 },
  ];

  const notifications = [
    { id: 1, recipientUserId: null, recipientRole: 'Admin', category: 'New Order', level: 'info', title: 'New Order ORD-1007', message: 'Zain Abbas placed a Kurta order awaiting approval.', link: '/Orders/Details/7', isRead: false, createdAt: new Date().toISOString() },
    { id: 2, recipientUserId: 3, recipientRole: 'Tailor', category: 'Deadline', level: 'warning', title: 'Order ORD-1001 Overdue', message: 'ORD-1001 (Shalwar Kameez) is past its delivery deadline.', link: '/Orders/Details/1', isRead: false, createdAt: new Date().toISOString() },
    { id: 3, recipientUserId: 10, recipientRole: 'Customer', category: 'Order Ready', level: 'success', title: 'ORD-1005 Ready for Delivery', message: 'Your Business Suit passed quality check and is ready!', link: '/Orders/Details/5', isRead: false, createdAt: new Date().toISOString() },
  ];

  const reviews = [
    { id: 1, orderId: 6, customerId: 6, designId: 5, tailorId: 4, rating: 5, comment: 'Exceptional bridal stitching and zardozi finishing!', createdAt: new Date().toISOString() },
  ];

  return { users, customers, tailors, designs, orders, measurements, payments, notifications, reviews };
}

function resetDb() {
  return writeDb(createSeed());
}

module.exports = {
  readDb,
  writeDb,
  resetDb,
  createSeed,
  nextId,
  findById,
  insert,
  updateById,
  deleteById,
  sanitizeUser,
  DB_FILE,
};
