import crypto from 'node:crypto';
import type { Database } from '@pizzaria/database';
import { supabaseAdmin } from '../../../lib/supabase.js';
import { logger } from '../../../lib/logger.js';
import { BadRequestError } from '../../../lib/errors.js';

export type DbTenantCustomer = Database['public']['Tables']['tenant_customers']['Row'];

export interface ProvisionCustomerInput {
  tenantId: string;
  phone: string;
  fullName: string;
  email?: string | null;
  channelOrigin?: 'web' | 'whatsapp' | 'telegram' | 'phone' | 'balcao';
  address?: {
    cep?: string | null;
    street?: string | null;
    number?: string | null;
    complement?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    state?: string | null;
    referencePoint?: string | null;
  };
}

export class CustomerProvisioningService {
  /**
   * Provisiona ou recupera um cliente garantindo que user_id NUNCA seja nulo.
   * Reproduz o fluxo oficial de criação de usuários do portal web e do admin da pizzaria:
   * 1. Verifica se já existe em tenant_customers por (tenant_id, phone).
   * 2. Provisiona conta no auth.users via supabaseAdmin.auth.admin.createUser.
   * 3. Garante o registro na tabela public.profiles com role 'customer'.
   * 4. Registra na tabela public.tenant_customers com user_id NOT NULL vinculado ao auth.users.
   */
  async getOrCreateCustomer(input: ProvisionCustomerInput): Promise<DbTenantCustomer> {
    const { tenantId, fullName, phone, email, channelOrigin, address } = input;

    if (!tenantId) {
      throw new BadRequestError('tenantId é obrigatório para cadastrar ou recuperar cliente.');
    }

    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      throw new BadRequestError('Telefone inválido para identificação de cliente.');
    }

    // 1. Verifica se o cliente já existe na pizzaria pelo telefone
    const { data: existingCustomer, error: searchErr } = await supabaseAdmin
      .from('tenant_customers')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('phone', cleanPhone)
      .maybeSingle();

    if (searchErr) {
      logger.error(
        { err: searchErr, tenantId, cleanPhone },
        '[CustomerProvisioning] Erro ao consultar cliente',
      );
      throw new BadRequestError('Falha ao verificar cadastro de cliente.');
    }

    if (existingCustomer) {
      return existingCustomer;
    }

    // 2. Cliente novo: Provisionamento oficial como se criado no login da web / admin
    const resolvedFullName = fullName.trim() || 'Cliente';
    const inputEmail = (email || '').trim().toLowerCase();
    const resolvedEmail =
      inputEmail.length > 0 ? inputEmail : `cliente_${cleanPhone}@pizzaria.internal`;

    let userId: string;

    // Gera senha aleatória segura
    const generatedPassword = `${crypto.randomBytes(16).toString('hex')}!Aa1`;

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: resolvedEmail,
      password: generatedPassword,
      email_confirm: true,
      user_metadata: {
        full_name: resolvedFullName,
        phone: cleanPhone,
        role: 'customer',
        tenant_id: tenantId,
      },
    });

    if (authData?.user?.id) {
      userId = authData.user.id;
    } else {
      // Se o e-mail já existir no Auth, recupera o usuário existente
      const errMsg = authError?.message || '';
      const isDuplicate =
        errMsg.toLowerCase().includes('already') ||
        errMsg.toLowerCase().includes('registered') ||
        errMsg.toLowerCase().includes('duplicate') ||
        errMsg.toLowerCase().includes('exists');

      if (isDuplicate) {
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers({
          page: 1,
          perPage: 1000,
        });
        const existingUser = listData?.users?.find(
          (u) => u.email?.toLowerCase() === resolvedEmail.toLowerCase(),
        );

        if (existingUser?.id) {
          userId = existingUser.id;
        } else {
          logger.error(
            { authError, resolvedEmail },
            '[CustomerProvisioning] Usuário duplicado não localizado',
          );
          throw new BadRequestError(
            'Usuário já registrado no Auth, mas não foi possível vincular ID.',
          );
        }
      } else {
        logger.error(
          { authError, resolvedEmail },
          '[CustomerProvisioning] Falha ao criar usuário no Auth',
        );
        throw new BadRequestError(`Falha ao provisionar credencial do cliente: ${errMsg}`);
      }
    }

    // 3. Garante o registro em public.profiles
    const nowIso = new Date().toISOString();
    const { error: profileError } = await supabaseAdmin.from('profiles').upsert(
      {
        id: userId,
        tenant_id: tenantId,
        full_name: resolvedFullName,
        role: 'customer',
        updated_at: nowIso,
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      logger.error(
        { err: profileError, userId },
        '[CustomerProvisioning] Falha ao upsert em profiles',
      );
    }

    // 4. Cria o registro oficial em public.tenant_customers garantindo user_id NOT NULL
    const { data: createdCustomer, error: insertError } = await supabaseAdmin
      .from('tenant_customers')
      .insert({
        tenant_id: tenantId,
        user_id: userId, // SEMPRE NOT NULL
        full_name: resolvedFullName,
        email: resolvedEmail,
        phone: cleanPhone,
        channel_origin: channelOrigin || 'whatsapp',
        cep: address?.cep || null,
        street: address?.street || null,
        number: address?.number || null,
        complement: address?.complement || null,
        neighborhood: address?.neighborhood || null,
        city: address?.city || 'São Paulo',
        state: address?.state || 'SP',
        reference_point: address?.referencePoint || null,
      })
      .select('*')
      .single();

    if (insertError || !createdCustomer) {
      logger.error(
        { err: insertError, tenantId, userId },
        '[CustomerProvisioning] Falha ao inserir tenant_customers',
      );
      throw new BadRequestError('Não foi possível gravar o cadastro do novo cliente.');
    }

    logger.info(
      { customerId: createdCustomer.id, userId: createdCustomer.user_id, tenantId },
      '[CustomerProvisioning] Novo cliente provisionado com user_id gerado com sucesso',
    );

    return createdCustomer;
  }
}

export const customerProvisioningService = new CustomerProvisioningService();
