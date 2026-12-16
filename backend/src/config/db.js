require('dotenv').config({ quiet: true });
const mysql = require('mysql2/promise');

// dateStrings:true -> DATE / DATETIME columns come back as plain strings ("2026-05-20"),
// which avoids every time-zone surprise between MySQL, Node and the browser.
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smart_hospital',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  charset: 'utf8mb4',
});

module.exports = pool;
