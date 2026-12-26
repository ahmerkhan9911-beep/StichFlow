// Simple session-token auth & RBAC middleware (no JWT, no MongoDB, no bcryptjs).
// Uses Node.js built-in crypto for unpredictable session tokens kept on the server.
const crypto = require('crypto');
const { readDb, findById } = require('../services/dataStore');

const sessions = new Map(); // token -> { userId, createdAt }

function createSession(user) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { userId: user.id, role: user.role, createdAt: Date.now() });
  return token;
}

function revokeSession(token) {
  if (token) sessions.delete(token);
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

function resolveUser(token) {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  const db = readDb();
  const user = findById(db.users, session.userId);
  if (!user || user.isActive === false) return null;
  return user;
}

function authenticate(req, res, next) {
  const token = extractToken(req);
  const user = resolveUser(token);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Allowed roles: ${roles.join(', ')}.`,
      });
    }
    next();
  };
}

function optionalAuth(req, res, next) {
  const token = extractToken(req);
  const user = resolveUser(token);
  if (user) {
    req.user = user;
    req.sessionToken = token;
  }
  next();
}

module.exports = { createSession, revokeSession, authenticate, authorize, optionalAuth };
