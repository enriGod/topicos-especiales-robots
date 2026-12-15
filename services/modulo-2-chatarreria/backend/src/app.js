import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import openApiSpec from './openapi.js';
import { createChatarreriaRouter } from './routes/chatarreriaRoutes.js';
import { defaultGarajeClient } from './services/garajeClient.js';

export function createApp({ garajeClient } = {}) {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'modulo-2-chatarreria',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api-docs.json', (_req, res) => {
    res.json(openApiSpec);
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use(
    '/api/v1/chatarreria',
    createChatarreriaRouter({
      garajeClient: garajeClient || defaultGarajeClient,
    })
  );

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'JSON inválido en el cuerpo de la solicitud' });
    }

    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ error: err.message });
    }

    const status = err.status || 500;
    return res.status(status).json({
      error: err.message || 'Error interno del servidor',
    });
  });

  return app;
}

export default createApp;
