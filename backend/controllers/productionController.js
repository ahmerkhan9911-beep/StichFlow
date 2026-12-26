const { readDb } = require('../services/dataStore');
const { calcProduction } = require('../services/asmService');
const { hydrateOrder } = require('./orderController');

function summary(req, res) {
  const db = readDb();
  const filtered = req.user.role === 'Tailor'
    ? db.orders.filter((o) => Number(o.assignedTailorId) === Number(req.user.tailorId))
    : db.orders;
  const orders = filtered
    .map((o) => hydrateOrder(db, o))
    .sort((a, b) => (a.deliveryDate || '').localeCompare(b.deliveryDate || ''));
  // Genuine 8086 Assembly production queue counting (production.asm)
  const production = calcProduction(orders);
  return res.json({ production, orders });
}

module.exports = { summary };
