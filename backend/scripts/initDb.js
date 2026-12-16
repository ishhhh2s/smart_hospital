/**
 * Creates the database, tables and demo data.
 *   npm run db:init     -> create if missing, seed only when the users table is empty
 *   npm run db:reset    -> DROP the database and rebuild everything
 */
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

(async () => {
  const dbName = process.env.DB_NAME || 'smart_hospital';
  const reset = process.argv.includes('--reset');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  try {
    const read = (f) =>
      fs.readFileSync(path.join(__dirname, '..', '..', 'database', f), 'utf8').replace(/smart_hospital/g, dbName);

    if (reset) {
      await conn.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
      console.log(`Dropped database ${dbName}`);
    }
    await conn.query(read('schema.sql'));
    console.log('Schema ready.');

    const [[{ c }]] = await conn.query(`SELECT COUNT(*) AS c FROM \`${dbName}\`.users`);
    if (c === 0) {
      await conn.query(read('seed.sql'));
      console.log('Demo data inserted.');
    } else {
      console.log('Users already exist - demo data skipped (use db:reset to rebuild).');
    }
    console.log('\nDone. Demo logins (password: Password@123)');
    console.log('  admin@smarthospital.com | reception@smarthospital.com');
    console.log('  arun.kumar@smarthospital.com (doctor) | ramesh@example.com (patient)');
  } catch (err) {
    console.error('Database initialisation failed:', err.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
})();
