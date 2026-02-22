import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const ProductSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  price: z.number().positive(),
  stockQuantity: z.number().int().nonnegative(),
});

const productRoutes: FastifyPluginAsync = async (server, options) => {
  // GET all products
  server.get('/', async (request, reply) => {
    const { rows } = await server.pg.query('SELECT * FROM "Product"');
    return rows;
  });

  // GET single product
  server.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { rows } = await server.pg.query('SELECT * FROM "Product" WHERE id = $1', [id]);
    
    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Product not found' });
    }
    return rows[0];
  });

  // POST create product
  server.post('/', async (request, reply) => {
    const { name, description, price, stockQuantity } = ProductSchema.parse(request.body);
    
    // Generate UUID via SQL or just let DB handle it if we had extensions, 
    // but here we can use crypto.randomUUID() or let's use a simple query
    // Actually, we defined ID as string in schema, so let's generate it in app or use default in DB if we had extension.
    // In init_db.js we didn't add pgcrypto. Let's use crypto.randomUUID() from node.
    
    const id = crypto.randomUUID();

    const query = `
      INSERT INTO "Product" (id, name, description, price, "stockQuantity", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, NOW())
      RETURNING *
    `;
    
    const { rows } = await server.pg.query(query, [id, name, description, price, stockQuantity]);
    
    return reply.code(201).send(rows[0]);
  });
};

export default productRoutes;
