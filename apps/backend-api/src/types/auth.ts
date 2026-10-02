import type { UserRole } from '@pizzaria/api-contracts';

export interface AuthUserContext {
  id: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
  fullName: string;
  phoneHash?: string | null;
}
