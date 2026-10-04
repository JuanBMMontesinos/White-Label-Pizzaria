import fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import sensible from '@fastify/sensible';
import multipart from '@fastify/multipart';
import { logger } from './lib/logger.js';
import { corsOptions, helmetOptions } from './middlewares/security.js';
import { rateLimitOptions } from './middlewares/rate-limit.js';
import { tenantResolver } from './middlewares/tenant-resolver.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js';
import { supabaseAdmin, createAuthenticatedClient } from './lib/supabase.js';
import { registerRoutes } from './routes/index.js';

export async function buildApp() {
  const app = fastify({
    logger,
    trustProxy: true,
    disableRequestLogging: false,
    requestIdHeader: 'x-request-id',
  });

  // Request Decorators
  app.decorateRequest('tenant', undefined);
  app.decorateRequest('user', undefined);
  app.decorateRequest('supabase', null);
  app.decorateRequest('supabaseAdmin', null);
  app.decorateRequest('startTime', 0);

  // Hook: Initialize Supabase clients and timestamp on every incoming request
  app.addHook('onRequest', async (req) => {
    req.startTime = performance.now();
    req.supabaseAdmin = supabaseAdmin;
    req.supabase = createAuthenticatedClient();
  });

  // Security Plugins: Helmet & CORS
  await app.register(helmet, helmetOptions);
  await app.register(cors, corsOptions);

  // Rate Limiting (Protects weekend peak order volumes)
  await app.register(rateLimit, rateLimitOptions);

  // Sensible HTTP utilities
  await app.register(sensible);

  // File Uploads (Multipart/Form-Data) - Max 15MB per file, up to 5 files for Menu OCR
  await app.register(multipart, {
    limits: {
      fileSize: 15 * 1024 * 1024,
      files: 5,
    },
    attachFieldsToBody: false,
  });

  // PreHandler Hook: Automatic Multi-Tenant Context Resolution
  app.addHook('preHandler', tenantResolver);

  // Global RFC 7807 Error and 404 Handlers
  app.setErrorHandler(errorHandler);
  app.setNotFoundHandler(notFoundHandler);

  // Application Routes
  await app.register(registerRoutes);

  return app;
}

export type AppInstance = Awaited<ReturnType<typeof buildApp>>;
