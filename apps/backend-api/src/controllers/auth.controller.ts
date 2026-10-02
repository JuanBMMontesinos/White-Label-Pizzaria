import type { FastifyRequest, FastifyReply } from 'fastify';
import { LoginRequestSchema } from '@pizzaria/api-contracts';
import { authService } from '../services/auth.service.js';
import { UnauthorizedError } from '../lib/errors.js';

export async function getCurrentUser(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Usuário não autenticado.');
  }

  reply.status(200).send({
    user: req.user,
    tenant: req.tenant ?? null,
  });
}

export async function login(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  // Parsing and validation with Zod from @pizzaria/api-contracts
  const credentials = LoginRequestSchema.parse(req.body);

  const authResponse = await authService.login(credentials.email, credentials.password);
  reply.status(200).send(authResponse);
}
