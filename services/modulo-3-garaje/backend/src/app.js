import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import garajeRoutes from './routes/garajeRoutes.js';
import { openApiSpec } from './openapi.js';

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'modulo-3-garaje',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api-docs.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use(garajeRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'JSON inválido en el cuerpo de la solicitud' });
    }
    if (err?.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    if (err?.name === 'CastError') {
      return res.status(400).json({ error: 'Identificador inválido' });
    }

    const status = Number.isInteger(err?.status) ? err.status : 500;
    return res.status(status).json({
      error: err?.message || 'Error interno del servidor',
    });
  });

  return app;
}

export default createApp;
