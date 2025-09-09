// //port mysql from 'mysql2/promise';
// const mysql = require('mysql2/promise');

// const pool = mysql.createPool({
//   host: 'localhost',
//   user: 'root',
//   password: '', // your MySQL password
//   database: 'dummy_data', // your DB name
//   waitForConnections: true,
//   connectionLimit: 10,
//   queueLimit: 0
// });

// // Test database connection on startup
// async function testConnection() {
//   try {
//     const connection = await pool.getConnection();
//     console.log('✅ Database connected successfully');
//     connection.release();
//   } catch (error) {
//     console.error('❌ Database connection failed:', error.message);
//     console.error('Make sure MySQL server is running and database "dummy_data" exists');
//   }
// }

// testConnection();

// module.exports = pool;
// //eGYvVsWHVeHhRmTXmRRxTgWZUGLJyjRU




// db.js
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: 'bgiv6yqrahh8lctllqcs-mysql.services.clever-cloud.com', // from Clever Cloud
  user: 'uid6m9ulothyozuo', // from Clever Cloud
  password: 'EeABS62pRbnOVdy9qv3n', // copy from Clever Cloud
  database: 'bgiv6yqrahh8lctllqcs', // from Clever Cloud
  port: 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test database connection on startup
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Database connected successfully');
    connection.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('Make sure Clever Cloud MySQL credentials are correct');
  }
}

testConnection();

module.exports = pool;
