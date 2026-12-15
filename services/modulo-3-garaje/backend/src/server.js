import mongoose from 'mongoose';
import { createApp } from './app.js';
import { seedDatabase } from './seed.js';

const PORT = Number(process.env.PORT) || 3003;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27020/jugadores_garaje_db';
const SEED_ON_START = process.env.SEED_ON_START !== 'false';

async function startServer() {
  await mongoose.connect(MONGODB_URI);
  console.log(`[modulo-3-garaje] Conectado a MongoDB: ${MONGODB_URI}`);

  if (SEED_ON_START) {
    const seeded = await seedDatabase();
    console.log('[modulo-3-garaje] Seed inicial verificado:', seeded);
  }

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`[modulo-3-garaje] Servidor escuchando en http://localhost:${PORT}`);
    console.log(`[modulo-3-garaje] Swagger Docs en http://localhost:${PORT}/api-docs`);
  });

  const shutdown = async (signal) => {
    console.log(`[modulo-3-garaje] Recibida señal ${signal}, cerrando servidor...`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[modulo-3-garaje] Error al iniciar servidor:', err);
  process.exit(1);
});
