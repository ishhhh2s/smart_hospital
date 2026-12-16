require('dotenv').config({ quiet: true });
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', database: err.message });
  }
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/departments', require('./routes/departments.routes'));
app.use('/api/doctors', require('./routes/doctors.routes'));
app.use('/api/schedule', require('./routes/schedule.routes'));
app.use('/api/appointments', require('./routes/appointments.routes'));
app.use('/api/queue', require('./routes/queue.routes'));
app.use('/api/records', require('./routes/records.routes'));
app.use('/api/notifications', require('./routes/notifications.routes'));
app.use('/api/patients', require('./routes/patients.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/settings', require('./routes/settings.routes'));
app.use('/api/reports', require('./routes/reports.routes'));
app.use('/api', notFound);

// Production: serve the built React app (frontend/dist) from the same server
const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(errorHandler);

module.exports = app;
