const { readDb, writeDb, nextId, findById } = require('../services/dataStore');
const { notify } = require('../services/notificationService');

function listReviews(req, res) {
  const db = readDb();
  let list = db.reviews;
  if (req.query.designId) {
    list = list.filter((r) => Number(r.designId) === Number(req.query.designId));
  }
  const hydrated = list.map((r) => ({
    ...r,
    customerName: findById(db.customers, r.customerId)?.name || 'Customer',
    designName: findById(db.designs, r.designId)?.name || '-',
    orderNumber: findById(db.orders, r.orderId)?.orderNumber || '-',
  }));
  return res.json({ reviews: hydrated });
}

function createReview(req, res) {
  const { orderId, rating, comment = '' } = req.body || {};
  const db = readDb();
  const order = findById(db.orders, orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (Number(order.customerId) !== Number(req.user.customerId)) {
    return res.status(403).json({ error: 'You can only review your own orders.' });
  }
  if (!['Delivered', 'Completed'].includes(order.status)) {
    return res.status(400).json({ error: 'Reviews can only be submitted after delivery.' });
  }
  if (db.reviews.some((r) => Number(r.orderId) === Number(order.id))) {
    return res.status(409).json({ error: 'You have already reviewed this order.' });
  }
  const review = {
    id: nextId(db.reviews),
    orderId: order.id,
    customerId: order.customerId,
    designId: order.designId,
    tailorId: order.assignedTailorId,
    rating: Math.max(1, Math.min(5, Number(rating) || 5)),
    comment: String(comment || '').trim(),
    createdAt: new Date().toISOString(),
  };
  db.reviews.push(review);
  writeDb(db);

  notify({
    recipientRole: 'Admin',
    category: 'Review',
    level: 'success',
    title: `New ${review.rating}-Star Review`,
    message: `${req.user.fullName} reviewed ${order.orderNumber}: "${review.comment || 'Great service!'}"`,
    link: `/Orders/Details/${order.id}`,
  });

  return res.status(201).json({ review, message: 'Thank you for your review!' });
}

module.exports = { listReviews, createReview };
