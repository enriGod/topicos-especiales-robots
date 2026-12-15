import mongoose from 'mongoose';
import { createApp } from './app.js';
import { seedDatabase } from './seed.js';

const PORT = Number(process.env.PORT) || 3001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27018/tienda_db';
const SEED_ON_START = process.env.SEED_ON_START !== 'false';

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log(`[modulo-1-tienda] Conectado a MongoDB: ${MONGODB_URI}`);

    if (SEED_ON_START) {
      const seedSummary = await seedDatabase();
      console.log('[modulo-1-tienda] Seed inicial verificado:', seedSummary);
    }

    const app = createApp();
    const server = app.listen(PORT, () => {
      console.log(`[modulo-1-tienda] Servidor Tienda Oficial escuchando en puerto ${PORT}`);
      console.log(`[modulo-1-tienda] Swagger UI disponible en http://localhost:${PORT}/api-docs`);
    });

    const shutdown = async (signal) => {
      console.log(`[modulo-1-tienda] Recibida señal ${signal}, cerrando servidor...`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[modulo-1-tienda] Error fatal al iniciar el servidor:', err);
    process.exit(1);
  }
}

startServer();
