import mongoose from 'mongoose';
import { createApp } from './app.js';
import { seedDatabase } from './seed.js';

const PORT = Number(process.env.PORT || 3002);
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27019/chatarreria_db';

async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log(`[chatarreria-api] Conectado a MongoDB: ${MONGODB_URI}`);

    if (process.env.SEED_ON_START !== 'false') {
      const seedResult = await seedDatabase();
      console.log('[chatarreria-api] Seed inicial verificado:', seedResult);
    }

    const app = createApp();
    const server = app.listen(PORT, () => {
      console.log(`[chatarreria-api] Módulo 2: La Chatarrería escuchando en puerto ${PORT}`);
      console.log(`[chatarreria-api] Swagger UI disponible en http://localhost:${PORT}/api-docs`);
    });

    const shutdown = async () => {
      console.log('[chatarreria-api] Cerrando servidor...');
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[chatarreria-api] Error crítico al iniciar:', err);
    process.exit(1);
  }
}

start();
