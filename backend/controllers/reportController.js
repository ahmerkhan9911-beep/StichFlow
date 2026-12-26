const { readDb, findById } = require('../services/dataStore');
const { calcReports, calcProduction } = require('../services/asmService');
const { hydrateOrder } = require('./orderController');

function summary(req, res) {
  const db = readDb();
  // Genuine 8086 Assembly aggregation (reports.asm & production.asm)
  const report = calcReports({
    orders: db.orders,
    payments: db.payments,
    customersCount: db.customers.length,
  });
  const production = calcProduction(db.orders);
  const orders = db.orders.map((o) => hydrateOrder(db, o)).sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''));
  const payments = db.payments
    .map((p) => ({
      ...p,
      orderNumber: findById(db.orders, p.orderId)?.orderNumber || '-',
    }))
    .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));
  const reviews = db.reviews.map((r) => ({
    ...r,
    customerName: findById(db.customers, r.customerId)?.name || 'Customer',
    designName: findById(db.designs, r.designId)?.name || '-',
    orderNumber: findById(db.orders, r.orderId)?.orderNumber || '-',
  }));

  return res.json({
    summary: report,
    production,
    tailorsCount: db.tailors.length,
    customers: db.customers,
    orders,
    payments,
    reviews,
  });
}

module.exports = { summary };
