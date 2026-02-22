import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import * as crypto from 'crypto';

const ExecuteQuerySchema = z.object({
  query: z.string().min(1),
});

const CreateOrderSchema = z.object({
  userId: z.string().uuid().optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().positive(),
  })).optional(),
});

const AddProductSchema = z.object({
  name: z.string(),
  price: z.number().positive(),
  stockQuantity: z.number().int().nonnegative(),
  description: z.string().optional(),
});

const dashboardRoutes: FastifyPluginAsync = async (server, options) => {
  
  // Terminal execute endpoint - NOW ALLOWS ALL SQL COMMANDS
  server.post('/api/terminal/execute', async (request, reply) => {
    try {
      const { query } = ExecuteQuerySchema.parse(request.body);
      
      // Execute query with timeout
      const client = await server.pg.connect();
      try {
        const startTime = Date.now();
        
        // Set query timeout to 10 seconds
        await client.query('SET statement_timeout = 10000');
        const result = await client.query(query);
        
        const duration = Date.now() - startTime;
        
        return reply.send({
          success: true,
          data: result.rows,
          rowCount: result.rowCount,
          duration: `${duration}ms`,
          command: result.command // INSERT, UPDATE, DELETE, SELECT, etc.
        });
      } finally {
        client.release();
      }
      
    } catch (error: any) {
      server.log.error('Terminal query error:', error);
      return reply.send({
        success: false,
        error: error.message || 'Query execution failed'
      });
    }
  });

  // Live inventory endpoint
  server.get('/api/inventory/live', async (request, reply) => {
    try {
      const { rows } = await server.pg.query(`
        SELECT 
          id,
          name,
          description,
          price,
          "stockQuantity",
          "updatedAt",
          version
        FROM "Product"
        ORDER BY "updatedAt" DESC
      `);
      
      return reply.send({
        timestamp: new Date().toISOString(),
        products: rows,
        count: rows.length
      });
      
    } catch (error: any) {
      server.log.error('Inventory fetch error:', error);
      return reply.code(500).send({
        error: 'Failed to fetch inventory',
        message: error.message
      });
    }
  });

  // ACTION: Create a single order
  server.post('/api/actions/create-order', async (request, reply) => {
    try {
      const body = CreateOrderSchema.parse(request.body);
      
      // Get a random user (or use provided userId)
      let userId = body.userId;
      if (!userId) {
        const { rows: users } = await server.pg.query('SELECT id FROM "User" LIMIT 1');
        if (users.length === 0) {
          return reply.code(400).send({ error: 'No users found in database' });
        }
        userId = users[0].id;
      }

      // Get a random product (or use provided items)
      let items = body.items;
      if (!items || items.length === 0) {
        const { rows: products } = await server.pg.query('SELECT id FROM "Product" WHERE "stockQuantity" > 0 LIMIT 1');
        if (products.length === 0) {
          return reply.code(400).send({ error: 'No products with stock available' });
        }
        items = [{ productId: products[0].id, quantity: 1 }];
      }

      // Create order using existing order route logic
      const orderResponse = await server.inject({
        method: 'POST',
        url: '/api/orders',
        payload: { userId, items }
      });

      const result = orderResponse.json();
      
      return reply.send({
        success: orderResponse.statusCode === 201,
        order: result,
        message: orderResponse.statusCode === 201 ? 'Order created successfully' : 'Order creation failed'
      });
      
    } catch (error: any) {
      server.log.error('Create order action error:', error);
      return reply.send({
        success: false,
        error: error.message
      });
    }
  });

  // ACTION: Run concurrency test (20 simultaneous orders)
  server.post('/api/actions/run-concurrency-test', async (request, reply) => {
    try {
      // Get a product with stock
      const { rows: products } = await server.pg.query(
        'SELECT id, name, "stockQuantity" FROM "Product" WHERE "stockQuantity" >= 20 LIMIT 1'
      );
      
      if (products.length === 0) {
        return reply.send({
          success: false,
          error: 'No products with sufficient stock (need at least 20 units)'
        });
      }

      const product = products[0];
      const startStock = product.stockQuantity;

      // Get a user
      const { rows: users } = await server.pg.query('SELECT id FROM "User" LIMIT 1');
      if (users.length === 0) {
        return reply.send({ success: false, error: 'No users found' });
      }
      const userId = users[0].id;

      const startTime = Date.now();
      
      // Create 20 simultaneous order requests
      const orderPromises = Array(20).fill(null).map(() => 
        server.inject({
          method: 'POST',
          url: '/api/orders',
          payload: {
            userId,
            items: [{ productId: product.id, quantity: 1 }]
          }
        })
      );

      const results = await Promise.all(orderPromises);
      const duration = Date.now() - startTime;

      const successful = results.filter(r => r.statusCode === 201).length;
      const failed = results.filter(r => r.statusCode !== 201).length;
      
      // Log failures for debugging
      const failures = results.filter(r => r.statusCode !== 201);
      if (failures.length > 0) {
        const failureDetails = failures.map(f => ({
          statusCode: f.statusCode,
          body: f.json()
        }));
        server.log.error({ failures: failureDetails }, 'Concurrency test failures');
      }

      // Check final stock
      const { rows: finalProducts } = await server.pg.query(
        'SELECT "stockQuantity" FROM "Product" WHERE id = $1',
        [product.id]
      );
      const finalStock = finalProducts[0].stockQuantity;

      return reply.send({
        success: true,
        message: 'Concurrency test completed',
        results: {
          productName: product.name,
          startStock,
          finalStock,
          stockChange: startStock - finalStock,
          ordersAttempted: 20,
          ordersSuccessful: successful,
          ordersFailed: failed,
          duration: `${duration}ms`,
          verdict: finalStock >= 0 ? 'No overselling!' : 'Overselling detected',
          // Include first failure for debugging
          sampleError: failures.length > 0 ? failures[0].json() : null
        }
      });

    } catch (error: any) {
      server.log.error('Concurrency test error:', error);
      return reply.send({
        success: false,
        error: error.message
      });
    }
  });

  // ACTION: Add a new product
  server.post('/api/actions/add-product', async (request, reply) => {
    try {
      const { name, price, stockQuantity, description } = AddProductSchema.parse(request.body);
      
      const id = crypto.randomUUID();
      const query = `
        INSERT INTO "Product" (id, name, description, price, "stockQuantity", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, NOW())
        RETURNING *
      `;
      
      const { rows } = await server.pg.query(query, [id, name, description || '', price, stockQuantity]);
      
      return reply.send({
        success: true,
        product: rows[0],
        message: `Product "${name}" added successfully`
      });
      
    } catch (error: any) {
      server.log.error('Add product action error:', error);
      return reply.send({
        success: false,
        error: error.message
      });
    }
  });

  // ACTION: Reset test data (re-run init script)
  server.post('/api/actions/reset-data', async (request, reply) => {
    try {
      const client = await server.pg.connect();
      
      try {
        await client.query('BEGIN');
        
        // Delete all data
        await client.query('DELETE FROM "OrderItem"');
        await client.query('DELETE FROM "Order"');
        await client.query('DELETE FROM "Product"');
        await client.query('DELETE FROM "User"');
        
        // Insert demo user
        const userId = crypto.randomUUID();
        await client.query(
          'INSERT INTO "User" (id, email, name, password, "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, NOW(), NOW())',
          [userId, 'demo@example.com', 'Demo User', 'demo123']
        );
        
        // Insert demo products
        const products = [
          { name: 'Laptop', price: 999.99, stock: 10 },
          { name: 'Mouse', price: 29.99, stock: 50 },
          { name: 'Keyboard', price: 79.99, stock: 25 },
        ];
        
        for (const product of products) {
          const productId = crypto.randomUUID();
          await client.query(
            'INSERT INTO "Product" (id, name, description, price, "stockQuantity", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
            [productId, product.name, `Demo ${product.name}`, product.price, product.stock]
          );
        }
        
        await client.query('COMMIT');
        
        return reply.send({
          success: true,
          message: 'Database reset successfully with demo data'
        });
        
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      
    } catch (error: any) {
      server.log.error('Reset data action error:', error);
      return reply.send({
        success: false,
        error: error.message
      });
    }
  });
};

export default dashboardRoutes;

