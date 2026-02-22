import { Client } from 'pg';
import * as crypto from 'crypto';

const client = new Client({
  connectionString: process.env.DATABASE_URL || 'postgresql://admin:password123@localhost:5432/inventory_system?schema=public'
});

const products = [
  {
    name: 'Limited Edition Sneakers',
    description: 'Only 10 pairs available!',
    price: 150.00,
    stockQuantity: 10
  },
  {
    name: 'Vintage T-Shirt',
    description: 'One of a kind.',
    price: 45.00,
    stockQuantity: 1
  },
  {
    name: 'Generic Mug',
    description: 'Infinite stock... almost.',
    price: 10.00,
    stockQuantity: 1000
  }
];

async function main() {
  await client.connect();
  console.log('Connected to DB for seeding...');

  try {
    // Clear existing
    await client.query('DELETE FROM "OrderItem"');
    await client.query('DELETE FROM "Order"');
    await client.query('DELETE FROM "Product"');
    await client.query('DELETE FROM "User"');

    // Create a generic user    
    const userId = 'd74a1234-5678-90ab-cdef-1234567890ab';
    await client.query(
      'INSERT INTO "User" (id, email, password, "updatedAt") VALUES ($1, $2, $3, NOW())',
      [userId, 'demo@example.com', 'hashed_password']
    );
    console.log(`Created Demo User: ${userId}`);

    // Create Products
    for (const p of products) {
      await client.query(
        'INSERT INTO "Product" (id, name, description, price, "stockQuantity", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
        [crypto.randomUUID(), p.name, p.description, p.price, p.stockQuantity]
      );
    }
    console.log(`Seeded ${products.length} products.`);

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

main();
