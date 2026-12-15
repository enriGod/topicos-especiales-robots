import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { openapiSpec } from './openapi.js';
import { createTiendaRoutes } from './routes/tiendaRoutes.js';
import { defaultGarajeClient } from './services/garajeClient.js';

export function createApp({ garajeClient = defaultGarajeClient } = {}) {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
    })
  );
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'modulo-1-tienda',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api-docs.json', (_req, res) => {
    res.status(200).json(openapiSpec);
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));

  app.use('/api/v1/tienda', createTiendaRoutes({ garajeClient }));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'JSON inválido en el cuerpo de la solicitud' });
    }

    if (err?.name === 'ValidationError') {
      const detalles = Object.values(err.errors || {}).map((e) => e.message);
      return res.status(400).json({
        error: detalles[0] || 'Error de validación',
        detalles,
      });
    }

    if (err?.name === 'CastError') {
      return res.status(400).json({ error: 'Formato de identificador o parámetro inválido' });
    }

    if (err?.code === 11000) {
      return res.status(409).json({ error: 'El recurso ya existe (clave duplicada)' });
    }

    const status = typeof err?.status === 'number' ? err.status : 500;
    return res.status(status).json({
      error: err?.message || 'Error interno del servidor',
    });
  });

  return app;
}

export default createApp;
