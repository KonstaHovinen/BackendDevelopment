import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import { Pool } from 'pg';

declare module 'fastify' {
  interface FastifyInstance {
    pg: Pool;
  }
}

const dbPlugin: FastifyPluginAsync = fp(async (server, options) => {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://admin:password123@localhost:5432/inventory_system?schema=public',
  });

  server.decorate('pg', pool);

  server.addHook('onClose', async (server) => {
    await pool.end();
  });
});

export default dbPlugin;
