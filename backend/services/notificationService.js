const { readDb, writeDb, nextId } = require('./dataStore');

function notify({ recipientUserId = null, recipientRole = null, category = 'General', level = 'info', title, message, link = '/' }) {
  const db = readDb();
  const doc = {
    id: nextId(db.notifications),
    recipientUserId: recipientUserId ? Number(recipientUserId) : null,
    recipientRole,
    category,
    level,
    title,
    message,
    link,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(doc);
  writeDb(db);
  return doc;
}

module.exports = { notify };
