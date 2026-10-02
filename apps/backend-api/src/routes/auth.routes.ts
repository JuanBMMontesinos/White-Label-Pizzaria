import type { FastifyPluginAsync } from 'fastify';
import { getCurrentUser, login } from '../controllers/auth.controller.js';
import { authGuard } from '../middlewares/auth-guard.js';

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // Public login endpoint
  fastify.post('/login', login);

  // Protected endpoint returning authenticated user profile & tenant context
  fastify.get('/me', { preHandler: [authGuard] }, getCurrentUser);
};
