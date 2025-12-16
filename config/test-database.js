// Test database connectivity
// Run: node config/test-database.js

require('dotenv').config();
const mysql = require('mysql2/promise');

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'code0space_db'
};

async function testDatabase() {
    console.log('Testing Database Connection...\n');
    console.log('Using configuration from .env file\n');

    // Test 1: Basic Connection
    console.log('Test 1: Connecting to MySQL...');
    try {
        const connection = await mysql.createConnection({
            host: DB_CONFIG.host,
            user: DB_CONFIG.user,
            password: DB_CONFIG.password
        });
        console.log('MySQL connection successful\n');
        await connection.end();
    } catch (error) {
        console.error('MySQL connection failed:', error.message);
        console.error('\nPossible issues:');
        console.error('1. MySQL service not running');
        console.error('2. Wrong password in .env file');
        console.error('3. Wrong host/port\n');
        return;
    }

    // Test 2: Database Exists
    console.log('Test 2: Checking database...');
    try {
        const connection = await mysql.createConnection({
            host: DB_CONFIG.host,
            user: DB_CONFIG.user,
            password: DB_CONFIG.password
        });

        const [databases] = await connection.query('SHOW DATABASES');
        const dbExists = databases.some(db => db.Database === DB_CONFIG.database);

        if (dbExists) {
            console.log(`Database "${DB_CONFIG.database}" exists\n`);
        } else {
            console.error(`Database "${DB_CONFIG.database}" not found`);
            console.error(`Run: CREATE DATABASE ${DB_CONFIG.database};\n`);
            await connection.end();
            return;
        }

        await connection.end();
    } catch (error) {
        console.error('Database check failed:', error.message);
        return;
    }

    // Test 3: Tables Exist
    console.log('Test 3: Checking tables...');
    try {
        const connection = await mysql.createConnection(DB_CONFIG);

        const [tables] = await connection.query('SHOW TABLES');
        console.log(`Found ${tables.length} tables:`);
        tables.forEach(table => {
            console.log(`   - ${Object.values(table)[0]}`);
        });
        console.log('');

        await connection.end();
    } catch (error) {
        console.error('Tables check failed:', error.message);
        console.error('Run the SQL schema file to create tables\n');
        return;
    }

    // Test 4: Can Insert/Select
    console.log('Test 4: Testing INSERT/SELECT...');
    try {
        const connection = await mysql.createConnection(DB_CONFIG);

        // Try to count users
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM users');
        console.log(`Query successful. Found ${rows[0].count} users\n`);

        await connection.end();
    } catch (error) {
        console.error('Query failed:', error.message);
        return;
    }

    // Test 5: Pool Connection (Like in app)
    console.log('Test 5: Testing connection pool...');
    try {
        const pool = mysql.createPool({
            ...DB_CONFIG,
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });

        const [rows] = await pool.query('SELECT 1 + 1 as result');
        console.log(`Pool connection works. Test query result: ${rows[0].result}\n`);

        await pool.end();
    } catch (error) {
        console.error('Pool connection failed:', error.message);
        return;
    }

    console.log('All tests passed! Database is ready.\n');
    console.log('Next steps:');
    console.log('1. Ensure .env file has correct database credentials');
    console.log('2. Start your server: npm start');
    console.log('3. Try registering at: http://localhost:3000/client/register\n');
}

// Run tests
testDatabase().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
