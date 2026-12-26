// Writes the migrated StitchFlow Pro JSON dataset into backend/data/db.json
const { resetDb, DB_FILE } = require('../services/dataStore');

const db = resetDb();
console.log(`[Seed] Wrote ${DB_FILE}`);
console.log(
  `[Seed] users=${db.users.length}, customers=${db.customers.length}, tailors=${db.tailors.length}, ` +
  `designs=${db.designs.length}, orders=${db.orders.length}, measurements=${db.measurements.length}, ` +
  `payments=${db.payments.length}, notifications=${db.notifications.length}, reviews=${db.reviews.length}`
);
