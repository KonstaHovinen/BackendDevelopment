const { Client } = require('pg');
const client = new Client({
  connectionString: 'postgresql://admin:password123@localhost:5432/inventory_system?schema=public'
});
client.connect()
  .then(() => { console.log('Connected successfully'); client.end(); })
  .catch(e => { console.error('Connection failed', e); client.end(); });
