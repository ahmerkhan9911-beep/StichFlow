function errorHandler(err, req, res, next) {
  console.error('[API Error]', err.message);
  return res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
}

module.exports = { errorHandler };
