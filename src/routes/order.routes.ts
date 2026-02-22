import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import * as crypto from 'crypto';

const CreateOrderSchema = z.object({
  userId: z.string().uuid(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().positive(),
  })),
});

const orderRoutes: FastifyPluginAsync = async (server, options) => {
  
  server.post('/', async (request, reply) => {
    const { userId, items } = CreateOrderSchema.parse(request.body);
    const client = await server.pg.connect();

    try {
      await client.query('BEGIN');

      let totalAmount = 0;
      const orderId = crypto.randomUUID();
      const orderItems = [];

      for (const item of items) {
        // 1. Check Stock & Lock Row (FOR UPDATE)
        // This is CRITICAL for concurrency. "FOR UPDATE" prevents other transactions 
        // from reading/writing this row until we commit.
        const { rows } = await client.query(
          'SELECT * FROM "Product" WHERE id = $1 FOR UPDATE',
          [item.productId]
        );

        if (rows.length === 0) {
          throw new Error(`Product ${item.productId} not found`);
        }
        const product = rows[0];

        if (product.stockQuantity < item.quantity) {
          throw new Error(`Insufficient stock for product ${product.name}`);
        }

        // 2. Update Stock
        await client.query(
          'UPDATE "Product" SET "stockQuantity" = "stockQuantity" - $1, version = version + 1 WHERE id = $2',
          [item.quantity, item.productId]
        );

        const price = Number(product.price);
        totalAmount += price * item.quantity;
        
        orderItems.push({
          id: crypto.randomUUID(),
          orderId,
          productId: item.productId,
          quantity: item.quantity,
          price: price
        });
      }

      // 3. Create Order
      await client.query(
        'INSERT INTO "Order" (id, "userId", status, "totalAmount", "updatedAt") VALUES ($1, $2, $3, $4, NOW())',
        [orderId, userId, 'COMPLETED', totalAmount]
      );

      // 4. Create Order Items
      for (const oi of orderItems) {
        await client.query(
          'INSERT INTO "OrderItem" (id, "orderId", "productId", quantity, price) VALUES ($1, $2, $3, $4, $5)',
          [oi.id, oi.orderId, oi.productId, oi.quantity, oi.price]
        );
      }

      await client.query('COMMIT');

      // Fetch created order to return
      // (Simplified: just returning ID and status)
      return reply.code(201).send({ 
        id: orderId, 
        status: 'COMPLETED', 
        totalAmount,
        items: orderItems 
      });

    } catch (error: any) {
      await client.query('ROLLBACK');
      server.log.error('ORDER TRANSACTION FAILED: ' + (error.message || error));
      return reply.code(400).send({ error: error.message });
    } finally {
      client.release();
    }
  });

  server.get('/user/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string };
    const { rows } = await server.pg.query('SELECT * FROM "Order" WHERE "userId" = $1', [userId]);
    return rows;
  });
};

export default orderRoutes;
