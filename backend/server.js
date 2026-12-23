// StitchFlow Pro - Express REST API Server with Genuine 8086 Assembly Execution Engine
const path = require('path');
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');
const { getEngineStatus } = require('./emulator/runner');
const { readDb } = require('./services/dataStore');

const PORT = Number(process.env.PORT) || 5000;
const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Ensure db.json exists on startup
readDb();

app.get('/', (req, res) => {
  res.json({
    name: 'StitchFlow Pro 8086 Assembly Backend',
    docs: '/api/health',
    engine: getEngineStatus(),
  });
});

app.use('/api', apiRoutes);
// Serve React frontend
app.use(express.static(path.join(__dirname, 'public')));

// React Router fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  const status = getEngineStatus();
  console.log('=======================================================');
  console.log(`StitchFlow Pro Backend running at http://localhost:${PORT}`);
  console.log(`8086 Engine : ${status.mode}`);
  console.log(`FASM Path   : ${status.assembler || 'NOT FOUND'}`);
  console.log(`EMU8086 GUI : ${status.emu8086GuiInstalled ? 'Installed (C:\\emu8086\\emu8086.exe)' : 'Not detected'}`);
  console.log('=======================================================');
});
