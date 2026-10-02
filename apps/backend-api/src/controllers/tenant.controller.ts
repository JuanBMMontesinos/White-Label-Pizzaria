import type { FastifyRequest, FastifyReply } from 'fastify';
import { tenantService } from '../services/tenant.service.js';
import { BadRequestError } from '../lib/errors.js';

export async function getCurrentTenant(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!req.tenant) {
    throw new BadRequestError('Nenhum tenant resolvido na requisição.', 'NO_TENANT_CONTEXT');
  }

  reply.status(200).send({
    tenant: req.tenant,
  });
}

export async function getTenantBySlug(
  req: FastifyRequest<{ Params: { slug: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const { slug } = req.params;
  if (!slug) {
    throw new BadRequestError('Slug do estabelecimento é obrigatório.', 'MISSING_SLUG');
  }

  const details = await tenantService.getTenantDetails(slug);
  reply.status(200).send(details);
}
