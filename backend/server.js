// StitchFlow Pro - JSON + Express + Genuine 8086 Assembly Backend
// React Frontend + JSON Database + No MongoDB

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');

const apiRoutes = require('./routes/api');
const { errorHandler } = require('./middleware/errorHandler');
const { getEngineStatus } = require('./emulator/runner');
const { readDb, DB_FILE } = require('./services/dataStore');

const PORT = Number(process.env.PORT) || 5000;

const app = express();

// Frontend production build location
const frontendPath = path.join(__dirname, '../dist');

// Middleware
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize JSON database
readDb();

// Serve React frontend static files
app.use(express.static(frontendPath));

// Backend API routes
app.use('/api', apiRoutes);

// React Router fallback
app.get('*', (req, res, next) => {

  if (req.path.startsWith('/api/')) {
    return next();
  }

  res.sendFile(
    path.join(frontendPath, 'index.html'),
    (err) => {
      if (err) {
        next(err);
      }
    }
  );

});

// Handle unknown API routes
app.use((req, res) => {
  res.status(404).json({
    error: `Endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Error handler
app.use(errorHandler);

// Start server
app.listen(PORT, () => {

  const status = getEngineStatus();

  console.log('=======================================================');
  console.log(`StitchFlow Pro running on port ${PORT}`);
  console.log(`Frontend    : ${frontendPath}`);
  console.log(`Database    : ${DB_FILE}`);
  console.log(`8086 Engine : ${status.mode}`);
  console.log(`FASM Path   : ${status.assembler || 'NOT FOUND'}`);
  console.log(`Roles       : Admin, Tailor, Customer`);
  console.log('=======================================================');

});