const { readDb, writeDb, nextId, findById } = require('../services/dataStore');
const { calcOrder, calcPayment } = require('../services/asmService');
const { canTransition, MEAS_FIELDS, toInches } = require('../utils/validation');
const { daysFromToday, today } = require('../utils/dates');
const { notify } = require('../services/notificationService');

function generateOrderNumber(orders) {
  const maxNum = orders.reduce((max, o) => {
    const n = Number(String(o.orderNumber || '').replace(/\D/g, ''));
    return Number.isFinite(n) && n > max ? n : max;
  }, 1000);
  return `ORD-${maxNum + 1}`;
}

function hydrateOrder(db, o) {
  const customer = findById(db.customers, o.customerId);
  const design = findById(db.designs, o.designId);
  const tailor = findById(db.tailors, o.assignedTailorId);
  const measurement = findById(db.measurements, o.measurementId);
  const payments = db.payments.filter((p) => Number(p.orderId) === Number(o.id));
  const paidAmount = payments.reduce((a, p) => a + Number(p.amount || 0), 0);
  const review = db.reviews.find((r) => Number(r.orderId) === Number(o.id)) || null;
  return {
    ...o,
    customer: customer ? { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email, address: customer.address } : null,
    design: design ? { id: design.id, name: design.name, category: design.category, price: design.price, fabric: design.fabric, color: design.color, colorHex: design.colorHex, imageUrl: design.imageUrl } : null,
    tailor: tailor ? { id: tailor.id, name: tailor.name, phone: tailor.phone, email: tailor.email, specialization: tailor.specialization } : null,
    measurement,
    paidAmount,
    balance: Math.max(0, Number(o.totalAmount || 0) - paidAmount),
    review,
  };
}

function listOrders(req, res) {
  const db = readDb();
  let orders = db.orders;
  if (req.user.role === 'Customer') {
    orders = orders.filter((o) => Number(o.customerId) === Number(req.user.customerId));
  } else if (req.user.role === 'Tailor') {
    orders = orders.filter((o) => Number(o.assignedTailorId) === Number(req.user.tailorId));
  }
  if (req.query.status) {
    orders = orders.filter((o) => o.status === req.query.status);
  }
  const hydrated = orders
    .map((o) => hydrateOrder(db, o))
    .sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || '') || b.id - a.id);
  return res.json({ orders: hydrated });
}

function getOrder(req, res) {
  const db = readDb();
  const order = findById(db.orders, req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  if (req.user.role === 'Customer' && Number(order.customerId) !== Number(req.user.customerId)) {
    return res.status(403).json({ error: 'Access denied. Customers can only view their own orders.' });
  }
  if (req.user.role === 'Tailor' && Number(order.assignedTailorId) !== Number(req.user.tailorId)) {
    return res.status(403).json({ error: 'Access denied. Tailors can only view their assigned orders.' });
  }

  const payments = db.payments
    .filter((p) => Number(p.orderId) === Number(order.id))
    .sort((a, b) => (a.paymentDate || '').localeCompare(b.paymentDate || ''));
  const review = db.reviews.find((r) => Number(r.orderId) === Number(order.id)) || null;

  // Genuine 8086 Assembly calculations for this order!
  const asmPayment = calcPayment({
    totalAmount: order.totalAmount,
    existingPayments: payments.map((p) => p.amount),
    newAmount: 0,
  });
  const asmOrder = calcOrder({
    totalAmount: order.totalAmount,
    advancePayment: asmPayment.totalPaid,
    orderDate: order.orderDate,
    deliveryDate: order.deliveryDate,
    status: order.status,
  });

  const hydrated = hydrateOrder(db, order);
  return res.json({
    order: {
      ...hydrated,
      paidAmount: asmPayment.totalPaid,
      balance: asmPayment.balance,
      progressPercent: asmPayment.progressPercent,
    },
    payments,
    review,
    calculation: { ...asmOrder, ...asmPayment },
  });
}

function createOrder(req, res) {
  const db = readDb();
  const isCustomer = req.user.role === 'Customer';
  const customerId = isCustomer ? Number(req.user.customerId) : Number(req.body.customerId);
  const customer = findById(db.customers, customerId);
  if (!customer) return res.status(404).json({ error: 'Customer not found.' });

  const design = req.body.designId ? findById(db.designs, req.body.designId) : null;
  const garmentType = req.body.garmentType || design?.category;
  if (!garmentType) return res.status(400).json({ error: 'Garment type or design is required.' });

  const totalAmount = Number(req.body.totalAmount) || design?.price || 5000;
  const advancePayment = isCustomer ? 0 : (Number(req.body.advancePayment) || 0);
  const orderDate = req.body.orderDate || today();
  const deliveryDate = req.body.deliveryDate || daysFromToday(7);

  // Genuine 8086 Assembly validation & balance calculation (orders.asm)
  const asmCheck = calcOrder({ totalAmount, advancePayment, orderDate, deliveryDate, status: 'Pending' });
  if (!asmCheck.advanceValid) {
    return res.status(400).json({ error: 'Advance cannot exceed the total amount. (Verified by 8086 CMP/JA)' });
  }
  if (!asmCheck.dateValid) {
    return res.status(400).json({ error: 'Delivery date cannot be before order date. (Verified by 8086 CMP/JAE)' });
  }

  let measurementId = req.body.measurementId ? Number(req.body.measurementId) : null;
  const measurementMethod = req.body.measurementMethod === 'New' ? 'New' : 'Existing';
  if (measurementMethod === 'New' && req.body.newMeasurements) {
    const unit = req.body.newMeasurements.inputUnit === 'cm' ? 'cm' : 'in';
    const prevVers = db.measurements
      .filter((m) => Number(m.customerId) === customerId && m.garmentType === garmentType)
      .map((m) => Number(m.version) || 0);
    const newMeas = {
      id: nextId(db.measurements),
      customerId,
      garmentType,
      measurementDate: today(),
      version: Math.max(0, ...prevVers) + 1,
      inputUnit: unit,
      customMeasurements: req.body.newMeasurements.customMeasurements || '',
      notes: req.body.newMeasurements.notes || '',
      createdBy: req.user.id,
      verificationStatus: 'Pending',
      clarificationNote: '',
      verifiedBy: null,
      verifiedAt: null,
    };
    MEAS_FIELDS.forEach((f) => { newMeas[f] = toInches(req.body.newMeasurements[f], unit); });
    db.measurements.push(newMeas);
    measurementId = newMeas.id;
  }

  const order = {
    id: nextId(db.orders),
    orderNumber: generateOrderNumber(db.orders),
    customerId,
    designId: design ? design.id : null,
    measurementId,
    measurementMethod,
    assignedTailorId: isCustomer ? null : (req.body.assignedTailorId ? Number(req.body.assignedTailorId) : null),
    garmentType,
    customization: req.body.customization || '',
    orderDate,
    deliveryDate,
    totalAmount,
    advancePayment,
    status: 'Pending',
    specialInstructions: req.body.specialInstructions || '',
    rejectionReason: '',
    statusHistory: [{
      previousStatus: '',
      newStatus: 'Pending',
      updatedBy: req.user.id,
      updatedByName: req.user.fullName,
      updatedByRole: req.user.role,
      note: isCustomer ? 'Order submitted online by customer' : 'Order created by Admin',
      at: new Date().toISOString(),
    }],
  };
  db.orders.push(order);

  if (advancePayment > 0) {
    db.payments.push({
      id: nextId(db.payments),
      orderId: order.id,
      customerId,
      amount: advancePayment,
      method: req.body.paymentMethod || 'Cash',
      paymentDate: orderDate,
      note: 'Advance',
      recordedBy: req.user.id,
    });
  }
  writeDb(db);

  notify({
    recipientRole: 'Admin',
    category: 'New Order',
    level: 'info',
    title: `New Order ${order.orderNumber}`,
    message: `${customer.name} placed an order for ${garmentType} (Rs. ${totalAmount.toLocaleString('en-US')}).`,
    link: `/Orders/Details/${order.id}`,
  });

  return res.status(201).json({
    order: hydrateOrder(readDb(), order),
    calculation: asmCheck,
    message: `Order ${order.orderNumber} placed successfully.`,
  });
}

function approveOrReject(req, res) {
  const db = readDb();
  const order = findById(db.orders, req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const { action, deliveryDate, rejectionReason = '' } = req.body || {};
  const target = action === 'reject' ? 'Rejected' : 'Approved';
  if (!canTransition('Admin', order.status, target)) {
    return res.status(400).json({ error: `Cannot change status from ${order.status} to ${target}.` });
  }
  const prev = order.status;
  order.status = target;
  if (deliveryDate) order.deliveryDate = deliveryDate;
  if (target === 'Rejected') order.rejectionReason = rejectionReason;
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({
    previousStatus: prev,
    newStatus: target,
    updatedBy: req.user.id,
    updatedByName: req.user.fullName,
    updatedByRole: req.user.role,
    note: target === 'Rejected' ? rejectionReason : 'Order approved by Admin',
    at: new Date().toISOString(),
  });
  writeDb(db);

  const cust = findById(db.customers, order.customerId);
  if (cust?.userId) {
    notify({
      recipientUserId: cust.userId,
      recipientRole: 'Customer',
      category: 'Order Status',
      level: target === 'Approved' ? 'success' : 'danger',
      title: `Order ${order.orderNumber} ${target}`,
      message: target === 'Approved'
        ? `Your order ${order.orderNumber} has been approved! Target delivery: ${order.deliveryDate}.`
        : `Your order ${order.orderNumber} was rejected. ${rejectionReason}`,
      link: `/Orders/Details/${order.id}`,
    });
  }

  return res.json({ order: hydrateOrder(db, order), message: `Order ${order.orderNumber} marked as ${target}.` });
}

function assignTailor(req, res) {
  const db = readDb();
  const order = findById(db.orders, req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const tailor = findById(db.tailors, req.body.tailorId);
  if (!tailor || tailor.isActive === false) {
    return res.status(400).json({ error: 'Select an active tailor.' });
  }
  const prev = order.status;
  order.assignedTailorId = tailor.id;
  if (req.body.deliveryDate) order.deliveryDate = req.body.deliveryDate;
  if (['Pending', 'Approved'].includes(order.status)) order.status = 'Assigned';
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({
    previousStatus: prev,
    newStatus: order.status,
    updatedBy: req.user.id,
    updatedByName: req.user.fullName,
    updatedByRole: req.user.role,
    note: `Assigned to ${tailor.name}`,
    at: new Date().toISOString(),
  });
  writeDb(db);

  if (tailor.userId) {
    notify({
      recipientUserId: tailor.userId,
      recipientRole: 'Tailor',
      category: 'Assignment',
      level: 'info',
      title: `New Assignment: ${order.orderNumber}`,
      message: `You have been assigned ${order.orderNumber} (${order.garmentType}), due ${order.deliveryDate}.`,
      link: `/Orders/Details/${order.id}`,
    });
  }

  return res.json({ order: hydrateOrder(db, order), message: `${order.orderNumber} assigned to ${tailor.name}.` });
}

function updateStatus(req, res) {
  const db = readDb();
  const order = findById(db.orders, req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  if (req.user.role === 'Tailor' && Number(order.assignedTailorId) !== Number(req.user.tailorId)) {
    return res.status(403).json({ error: 'You can only update orders assigned to you.' });
  }
  const { status, note = '' } = req.body || {};
  if (!canTransition(req.user.role, order.status, status)) {
    return res.status(400).json({ error: `Role ${req.user.role} cannot transition order from "${order.status}" to "${status}".` });
  }
  const prev = order.status;
  order.status = status;
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({
    previousStatus: prev,
    newStatus: status,
    updatedBy: req.user.id,
    updatedByName: req.user.fullName,
    updatedByRole: req.user.role,
    note,
    at: new Date().toISOString(),
  });
  writeDb(db);

  const cust = findById(db.customers, order.customerId);
  if (cust?.userId) {
    notify({
      recipientUserId: cust.userId,
      recipientRole: 'Customer',
      category: 'Order Status',
      level: ['Ready for Delivery', 'Delivered', 'Completed'].includes(status) ? 'success' : 'info',
      title: `${order.orderNumber}: ${status}`,
      message: `Your order ${order.orderNumber} moved from ${prev} to ${status}.${note ? ' Note: ' + note : ''}`,
      link: `/Orders/Details/${order.id}`,
    });
  }

  return res.json({ order: hydrateOrder(db, order), message: `${order.orderNumber} moved to ${status}.` });
}

function updateOrder(req, res) {
  const db = readDb();
  const order = findById(db.orders, req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const totalAmount = Number(req.body.totalAmount ?? order.totalAmount);
  const deliveryDate = req.body.deliveryDate ?? order.deliveryDate;
  const orderDate = req.body.orderDate ?? order.orderDate;

  const asmCheck = calcOrder({ totalAmount, advancePayment: order.advancePayment || 0, orderDate, deliveryDate, status: order.status });
  if (!asmCheck.dateValid) {
    return res.status(400).json({ error: 'Delivery date cannot be before order date. (Verified by 8086 CMP/JAE)' });
  }

  order.garmentType = req.body.garmentType ?? order.garmentType;
  order.designId = req.body.designId === '' ? null : (req.body.designId !== undefined ? Number(req.body.designId) : order.designId);
  order.orderDate = orderDate;
  order.deliveryDate = deliveryDate;
  order.totalAmount = totalAmount;
  order.customization = req.body.customization ?? order.customization;
  order.specialInstructions = req.body.specialInstructions ?? order.specialInstructions;
  if (req.body.assignedTailorId !== undefined) {
    order.assignedTailorId = req.body.assignedTailorId ? Number(req.body.assignedTailorId) : null;
  }
  writeDb(db);

  return res.json({ order: hydrateOrder(db, order), calculation: asmCheck, message: 'Order updated.' });
}

function deleteOrder(req, res) {
  const db = readDb();
  const target = Number(req.params.id);
  const before = db.orders.length;
  db.orders = db.orders.filter((o) => Number(o.id) !== target);
  if (db.orders.length === before) return res.status(404).json({ error: 'Order not found.' });
  db.payments = db.payments.filter((p) => Number(p.orderId) !== target);
  db.reviews = db.reviews.filter((r) => Number(r.orderId) !== target);
  writeDb(db);
  return res.json({ message: 'Order and related payments deleted.' });
}

module.exports = { listOrders, getOrder, createOrder, approveOrReject, assignTailor, updateStatus, updateOrder, deleteOrder, hydrateOrder };
