const { readDb, writeDb, nextId, findById } = require('../services/dataStore');

function listDesigns(req, res) {
  const db = readDb();
  const isAdmin = req.user?.role === 'Admin';
  const designs = db.designs
    .filter((d) => isAdmin || d.isActive !== false)
    .map((d) => {
      const revs = db.reviews.filter((r) => Number(r.designId) === Number(d.id));
      const avgRating = revs.length ? Number((revs.reduce((a, r) => a + r.rating, 0) / revs.length).toFixed(1)) : null;
      return { ...d, reviewCount: revs.length, avgRating };
    });
  return res.json({ designs });
}

function getDesign(req, res) {
  const db = readDb();
  const design = findById(db.designs, req.params.id);
  if (!design) return res.status(404).json({ error: 'Design not found.' });

  const orders = req.user?.role === 'Admin'
    ? db.orders.filter((o) => Number(o.designId) === Number(design.id))
    : [];
  const reviews = db.reviews
    .filter((r) => Number(r.designId) === Number(design.id))
    .map((r) => ({ ...r, customerName: findById(db.customers, r.customerId)?.name || 'Customer' }));
  return res.json({ design, orders, reviews });
}

function createDesign(req, res) {
  const { name, category, fabric = '', color = '', colorHex = '#18243A', price = 5000, styleDescription = '', specialInstructions = '', imageUrl = null } = req.body || {};
  if (!name || !category) return res.status(400).json({ error: 'Design name and category are required.' });
  const db = readDb();
  const design = {
    id: nextId(db.designs),
    name: String(name).trim(),
    category,
    fabric,
    color,
    colorHex,
    price: Number(price) || 5000,
    styleDescription,
    specialInstructions,
    imageUrl: imageUrl || null,
    isActive: true,
  };
  db.designs.push(design);
  writeDb(db);
  return res.status(201).json({ design, message: 'Design added to gallery.' });
}

function updateDesign(req, res) {
  const db = readDb();
  const design = findById(db.designs, req.params.id);
  if (!design) return res.status(404).json({ error: 'Design not found.' });

  const { name, category, fabric, color, colorHex, price, styleDescription, specialInstructions, imageUrl, isActive } = req.body || {};
  if (name !== undefined) design.name = String(name).trim();
  if (category !== undefined) design.category = category;
  if (fabric !== undefined) design.fabric = fabric;
  if (color !== undefined) design.color = color;
  if (colorHex !== undefined) design.colorHex = colorHex;
  if (price !== undefined) design.price = Number(price) || 0;
  if (styleDescription !== undefined) design.styleDescription = styleDescription;
  if (specialInstructions !== undefined) design.specialInstructions = specialInstructions;
  if (imageUrl !== undefined) design.imageUrl = imageUrl || null;
  if (typeof isActive === 'boolean') design.isActive = isActive;

  writeDb(db);
  return res.json({ design, message: 'Design updated.' });
}

function deleteDesign(req, res) {
  const db = readDb();
  const target = Number(req.params.id);
  const before = db.designs.length;
  db.designs = db.designs.filter((d) => Number(d.id) !== target);
  if (db.designs.length === before) return res.status(404).json({ error: 'Design not found.' });
  writeDb(db);
  return res.json({ message: 'Design deleted.' });
}

module.exports = { listDesigns, getDesign, createDesign, updateDesign, deleteDesign };
