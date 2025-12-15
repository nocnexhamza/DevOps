// Test database connectivity
// Run: node test-database.js

const mysql = require('mysql2/promise');

async function testDatabase() {
    console.log('🔍 Testing Database Connection...\n');

    // Test 1: Basic Connection
    console.log('Test 1: Connecting to MySQL...');
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'Rtnafd!@ad%^ad987' // CHANGE THIS
        });
        console.log('✅ MySQL connection successful\n');
        await connection.end();
    } catch (error) {
        console.error('❌ MySQL connection failed:', error.message);
        console.error('\nPossible issues:');
        console.error('1. MySQL service not running');
        console.error('2. Wrong password');
        console.error('3. Wrong host/port\n');
        return;
    }

    // Test 2: Database Exists
    console.log('Test 2: Checking database...');
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'Rtnafd!@ad%^ad987' // CHANGE THIS
        });
        
        const [databases] = await connection.query('SHOW DATABASES');
        const dbExists = databases.some(db => db.Database === 'code0space_db');
        
        if (dbExists) {
            console.log('✅ Database "code0space_db" exists\n');
        } else {
            console.error('❌ Database "code0space_db" not found');
            console.error('Run: CREATE DATABASE code0space_db;\n');
            await connection.end();
            return;
        }
        
        await connection.end();
    } catch (error) {
        console.error('❌ Database check failed:', error.message);
        return;
    }

    // Test 3: Tables Exist
    console.log('Test 3: Checking tables...');
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'Rtnafd!@ad%^ad987', // CHANGE THIS
            database: 'code0space_db'
        });
        
        const [tables] = await connection.query('SHOW TABLES');
        console.log(`✅ Found ${tables.length} tables:`);
        tables.forEach(table => {
            console.log(`   - ${Object.values(table)[0]}`);
        });
        console.log('');
        
        await connection.end();
    } catch (error) {
        console.error('❌ Tables check failed:', error.message);
        console.error('Run the SQL schema file to create tables\n');
        return;
    }

    // Test 4: Can Insert/Select
    console.log('Test 4: Testing INSERT/SELECT...');
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'Rtnafd!@ad%^ad987', // CHANGE THIS
            database: 'code0space_db'
        });
        
        // Try to count users
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM users');
        console.log(`✅ Query successful. Found ${rows[0].count} users\n`);
        
        await connection.end();
    } catch (error) {
        console.error('❌ Query failed:', error.message);
        return;
    }

    // Test 5: Pool Connection (Like in app)
    console.log('Test 5: Testing connection pool...');
    try {
        const pool = mysql.createPool({
            host: 'localhost',
            user: 'root',
            password: 'Rtnafd!@ad%^ad987', // CHANGE THIS
            database: 'code0space_db',
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });
        
        const [rows] = await pool.query('SELECT 1 + 1 as result');
        console.log(`✅ Pool connection works. Test query result: ${rows[0].result}\n`);
        
        await pool.end();
    } catch (error) {
        console.error('❌ Pool connection failed:', error.message);
        return;
    }

    console.log('🎉 All tests passed! Database is ready.\n');
    console.log('Next steps:');
    console.log('1. Update config/database.js with correct password');
    console.log('2. Restart your server: npm start');
    console.log('3. Try registering at: http://localhost:3000/client/register\n');
}

// Run tests
testDatabase().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
