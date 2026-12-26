// StitchFlow Pro - Simple JSON (db.json) + Express + Genuine 8086 Assembly Backend
// No MongoDB required!
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');
const { errorHandler } = require('./middleware/errorHandler');
const { getEngineStatus } = require('./emulator/runner');
const { readDb, DB_FILE } = require('./services/dataStore');

const PORT = Number(process.env.PORT) || 5000;
const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Ensure backend/data/db.json exists & is readable on startup
readDb();

app.get('/', (req, res) => {
  res.json({
    name: 'StitchFlow Pro JSON + 8086 Assembly Backend',
    database: 'backend/data/db.json',
    docs: '/api/health',
    engine: getEngineStatus(),
  });
});

app.use('/api', apiRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Endpoint not found: ${req.method} ${req.originalUrl}` });
});

app.use(errorHandler);

app.listen(PORT, () => {
  const status = getEngineStatus();
  console.log('=======================================================');
  console.log(`StitchFlow Pro Backend running at http://localhost:${PORT}`);
  console.log(`Database    : ${DB_FILE} (JSON File Store - NO MongoDB!)`);
  console.log(`8086 Engine : ${status.mode}`);
  console.log(`FASM Path   : ${status.assembler || 'NOT FOUND'}`);
  console.log(`Roles       : Admin, Tailor, Customer`);
  console.log('=======================================================');
});
