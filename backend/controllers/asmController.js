const { readDb } = require('../services/dataStore');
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
    service: 'StitchFlow Pro 8086 Assembly Backend',
    engine: getEngineStatus(),
    timestamp: new Date().toISOString(),
  });
}

function dashboard(req, res) {
  try {
    const db = readDb();
    const summary = calcReports(db);
    const production = calcProduction(db.orders);
    res.json({ summary, production });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function orderCalculate(req, res) {
  try {
    const result = calcOrder(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function paymentCalculate(req, res) {
  try {
    const { orderId, totalAmount, existingPayments, newAmount = 0 } = req.body || {};
    let total = totalAmount;
    let existing = existingPayments;
    if (orderId) {
      const db = readDb();
      const order = db.orders.find((o) => o.id === Number(orderId));
      if (!order) return res.status(404).json({ error: 'Order not found.' });
      total = order.totalAmount;
      existing = db.payments.filter((p) => p.orderId === order.id).map((p) => p.amount);
    }
    const result = calcPayment({ totalAmount: total, existingPayments: existing || [], newAmount });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function measurementCompare(req, res) {
  try {
    const { fromId, toId, from, to } = req.body || {};
    let fromObj = from;
    let toObj = to;
    if (fromId && toId) {
      const db = readDb();
      fromObj = db.measurements.find((m) => m.id === Number(fromId));
      toObj = db.measurements.find((m) => m.id === Number(toId));
      if (!fromObj || !toObj) return res.status(404).json({ error: 'Measurement version not found.' });
    }
    const result = compareMeasurements(fromObj || {}, toObj || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function productionSummary(req, res) {
  try {
    const db = readDb();
    res.json(calcProduction(db.orders));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function demoModule(req, res) {
  try {
    const result = runDemoModule(req.params.module, req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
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
