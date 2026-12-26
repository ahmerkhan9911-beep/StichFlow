const { readDb, writeDb, findById } = require('../services/dataStore');

function listNotifications(req, res) {
  const db = readDb();
  const list = db.notifications.filter((n) =>
    req.user.role === 'Admin'
      ? (n.recipientRole === 'Admin' || Number(n.recipientUserId) === Number(req.user.id))
      : Number(n.recipientUserId) === Number(req.user.id)
  );
  const unreadCount = list.filter((n) => !n.isRead).length;
  return res.json({ notifications: list.slice(0, 50), unreadCount });
}

function markRead(req, res) {
  const db = readDb();
  const n = findById(db.notifications, req.params.id);
  if (n) {
    n.isRead = true;
    writeDb(db);
  }
  return res.json({ message: 'Marked as read.' });
}

function markAllRead(req, res) {
  const db = readDb();
  db.notifications.forEach((n) => {
    const mine = req.user.role === 'Admin'
      ? (n.recipientRole === 'Admin' || Number(n.recipientUserId) === Number(req.user.id))
      : Number(n.recipientUserId) === Number(req.user.id);
    if (mine) n.isRead = true;
  });
  writeDb(db);
  return res.json({ message: 'All notifications marked as read.' });
}

module.exports = { listNotifications, markRead, markAllRead };
