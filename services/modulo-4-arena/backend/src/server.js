import mongoose from 'mongoose';
import { createApp } from './app.js';
import { seedDatabase } from './seed.js';

const PORT = Number(process.env.PORT) || 3004;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27021/arena_combate_db';

async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log(`[Arena API] Conectado a MongoDB: ${MONGODB_URI}`);

    if (process.env.SEED_ON_START !== 'false') {
      const seedInfo = await seedDatabase();
      console.log('[Arena API] Seed idempotente verificado:', seedInfo);
    }

    const app = createApp();
    const server = app.listen(PORT, () => {
      console.log(`[Arena API] Servidor escuchando en http://localhost:${PORT}`);
      console.log(`[Arena API] Documentación Swagger disponible en http://localhost:${PORT}/api-docs`);
    });

    const shutdown = async (signal) => {
      console.log(`[Arena API] Señal ${signal} recibida. Cerrando servidor...`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[Arena API] Error crítico al iniciar:', err);
    process.exit(1);
  }
}

start();
