const { readDb, findById } = require('../services/dataStore');
const { getEngineStatus } = require('../emulator/runner');
const {
  calcOrder,
  calcPayment,
  compareMeasurements,
  calcProduction,
  calcReports,
  runDemoModule,
} = require('../services/asmService');

function health(req, res) {
  res.json({
    status: 'ok',
    service: 'StitchFlow Pro JSON + 8086 Assembly Backend',
    database: 'backend/data/db.json',
    engine: getEngineStatus(),
    timestamp: new Date().toISOString(),
  });
}

function dashboard(req, res) {
  try {
    const db = readDb();
    const isCust = req.user.role === 'Customer';
    const isTailor = req.user.role === 'Tailor';
    const orders = isCust
      ? db.orders.filter((o) => Number(o.customerId) === Number(req.user.customerId))
      : isTailor
        ? db.orders.filter((o) => Number(o.assignedTailorId) === Number(req.user.tailorId))
        : db.orders;
    const payments = isTailor
      ? []
      : isCust
        ? db.payments.filter((p) => Number(p.customerId) === Number(req.user.customerId))
        : db.payments;
    const customersCount = req.user.role === 'Admin' ? db.customers.length : 0;

    const summary = calcReports({ orders, payments, customersCount });
    const production = calcProduction(orders);
    return res.json({ summary, production });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function orderCalculate(req, res) {
  try {
    return res.json(calcOrder(req.body || {}));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function paymentCalculate(req, res) {
  try {
    const { orderId, totalAmount, existingPayments, newAmount = 0 } = req.body || {};
    let total = totalAmount;
    let existing = existingPayments;
    if (orderId) {
      const db = readDb();
      const order = findById(db.orders, orderId);
      if (!order) return res.status(404).json({ error: 'Order not found.' });
      if (req.user.role === 'Customer' && Number(order.customerId) !== Number(req.user.customerId)) {
        return res.status(403).json({ error: 'Access denied.' });
      }
      total = order.totalAmount;
      existing = db.payments.filter((p) => Number(p.orderId) === Number(order.id)).map((p) => p.amount);
    }
    return res.json(calcPayment({ totalAmount: total, existingPayments: existing || [], newAmount }));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function measurementCompare(req, res) {
  try {
    const { fromId, toId, from, to } = req.body || {};
    let fromObj = from;
    let toObj = to;
    if (fromId && toId) {
      const db = readDb();
      const a = findById(db.measurements, fromId);
      const b = findById(db.measurements, toId);
      if (!a || !b) return res.status(404).json({ error: 'Measurement version not found.' });
      fromObj = a;
      toObj = b;
    }
    return res.json(compareMeasurements(fromObj || {}, toObj || {}));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function productionSummary(req, res) {
  try {
    const db = readDb();
    const orders = req.user.role === 'Tailor'
      ? db.orders.filter((o) => Number(o.assignedTailorId) === Number(req.user.tailorId))
      : db.orders;
    return res.json(calcProduction(orders));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

function demoModule(req, res) {
  try {
    return res.json(runDemoModule(req.params.module, req.body || {}));
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

module.exports = {
  health,
  dashboard,
  orderCalculate,
  paymentCalculate,
  measurementCompare,
  productionSummary,
  demoModule,
};
