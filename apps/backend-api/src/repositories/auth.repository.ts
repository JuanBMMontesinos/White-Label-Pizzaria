import type { TypedSupabaseClient, UserRole } from '@pizzaria/database';
import { supabaseAdmin } from '../lib/supabase.js';

export interface UserProfileRecord {
  id: string;
  tenant_id: string | null;
  full_name: string;
  phone_hash: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface IAuthRepository {
  getUserProfile(userId: string): Promise<UserProfileRecord | null>;
  verifyToken(token: string): Promise<{ userId: string; email: string } | null>;
}

export class AuthRepository implements IAuthRepository {
  private client: TypedSupabaseClient;

  constructor(client: TypedSupabaseClient = supabaseAdmin) {
    this.client = client;
  }

  public async verifyToken(token: string): Promise<{ userId: string; email: string } | null> {
    const cleanToken = token.startsWith('Bearer ') ? token.slice(7).trim() : token.trim();
    const { data, error } = await this.client.auth.getUser(cleanToken);

    if (error || !data.user) {
      return null;
    }

    return {
      userId: data.user.id,
      email: data.user.email ?? '',
    };
  }

  public async getUserProfile(userId: string): Promise<UserProfileRecord | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('id, tenant_id, full_name, phone_hash, role, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      id: data.id,
      tenant_id: data.tenant_id,
      full_name: data.full_name,
      phone_hash: data.phone_hash,
      role: data.role as UserRole,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };
  }
}

export const authRepository = new AuthRepository();
