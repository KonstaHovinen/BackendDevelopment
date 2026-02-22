import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import path from 'path';
import prismaPlugin from './plugins/db';
import productRoutes from './routes/product.routes';
import orderRoutes from './routes/order.routes';
import dashboardRoutes from './routes/dashboard.routes';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

const server = Fastify({
  logger: true
});

// Add schema validator and serializer
server.setValidatorCompiler(validatorCompiler);
server.setSerializerCompiler(serializerCompiler);

// Register Plugins
server.register(prismaPlugin);

// Register static file serving for dashboard
server.register(fastifyStatic, {
  root: path.join(__dirname, '..', 'public'),
  prefix: '/public/',
});

// Register Routes
server.register(productRoutes, { prefix: '/api/products' });
server.register(orderRoutes, { prefix: '/api/orders' });
server.register(dashboardRoutes);

server.get('/', async (request, reply) => {
  return { status: 'ok', message: 'Inventory System API is running' };
});

server.get('/dashboard', async (request, reply) => {
  return reply.sendFile('dashboard.html');
});

const start = async () => {
  try {
    await server.listen({ port: 3000, host: '0.0.0.0' });
    console.log('Server running at http://localhost:3000');
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
