const app = require('./app');
const pool = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

(async () => {
  try {
    await pool.query('SELECT 1');
    console.log('MySQL connected');
  } catch (err) {
    console.error('Could not connect to MySQL:', err.message);
    console.error('Check DB_* values in backend/.env and run "npm run db:init" once.');
    process.exit(1);
  }
  app.listen(PORT, () => console.log(`Smart Hospital API running on http://localhost:${PORT}`));
})();
