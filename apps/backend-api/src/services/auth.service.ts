import type { IAuthRepository } from '../repositories/auth.repository.js';
import { authRepository } from '../repositories/auth.repository.js';
import type { AuthUserContext } from '../types/auth.js';
import { UnauthorizedError, ForbiddenError } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';

export interface IAuthService {
  authenticateAndAuthorize(token: string, expectedTenantId?: string): Promise<AuthUserContext>;
  login(
    email: string,
    password: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    user: AuthUserContext;
  }>;
}

export class AuthService implements IAuthService {
  private repository: IAuthRepository;

  constructor(repository: IAuthRepository = authRepository) {
    this.repository = repository;
  }

  public async authenticateAndAuthorize(
    token: string,
    expectedTenantId?: string,
  ): Promise<AuthUserContext> {
    if (!token) {
      throw new UnauthorizedError('Token de autorização JWT não fornecido.', 'AUTH_TOKEN_MISSING');
    }

    const verified = await this.repository.verifyToken(token);
    if (!verified) {
      throw new UnauthorizedError(
        'Token de autenticação inválido ou expirado.',
        'AUTH_TOKEN_INVALID',
      );
    }

    const profile = await this.repository.getUserProfile(verified.userId);
    if (!profile) {
      throw new UnauthorizedError(
        'Perfil do usuário não encontrado na base de dados.',
        'USER_PROFILE_NOT_FOUND',
      );
    }

    const authUser: AuthUserContext = {
      id: profile.id,
      email: verified.email,
      role: profile.role,
      tenantId: profile.tenant_id,
      fullName: profile.full_name,
      phoneHash: profile.phone_hash,
    };

    // Multi-tenant authorization guard
    if (expectedTenantId) {
      const isSuperAdmin = authUser.role === 'superadmin';
      const belongsToTenant = authUser.tenantId === expectedTenantId;

      if (!isSuperAdmin && !belongsToTenant) {
        throw new ForbiddenError(
          'Acesso negado: o usuário autenticado não pertence ao estabelecimento desta requisição.',
          'UNAUTHORIZED_TENANT_ACCESS',
        );
      }
    }

    return authUser;
  }

  public async login(
    email: string,
    password: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    user: AuthUserContext;
  }> {
    const { data, error } = await supabaseAdmin.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session || !data.user) {
      throw new UnauthorizedError(
        'Credenciais de login inválidas. Verifique seu e-mail e senha.',
        'INVALID_CREDENTIALS',
      );
    }

    const profile = await this.repository.getUserProfile(data.user.id);
    if (!profile) {
      throw new UnauthorizedError('Perfil do usuário não encontrado.', 'USER_PROFILE_NOT_FOUND');
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
      user: {
        id: profile.id,
        email: data.user.email ?? email,
        role: profile.role,
        tenantId: profile.tenant_id,
        fullName: profile.full_name,
        phoneHash: profile.phone_hash,
      },
    };
  }
}

export const authService = new AuthService();
