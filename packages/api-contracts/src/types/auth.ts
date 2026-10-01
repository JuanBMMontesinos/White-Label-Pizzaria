import { z } from 'zod';
import {
  UserProfileSchema,
  LoginRequestSchema,
  AuthTokenResponseSchema,
  RefreshTokenRequestSchema,
  ForgotPasswordRequestSchema,
  ResetPasswordRequestSchema,
  UpdateProfileSchema,
  SwitchTenantSchema,
} from '../schemas/auth.js';
import type { UserRole } from '../schemas/enums.js';

export type UserProfile = z.infer<typeof UserProfileSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type AuthTokenResponse = z.infer<typeof AuthTokenResponseSchema>;
export type RefreshTokenRequest = z.infer<typeof RefreshTokenRequestSchema>;
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;
export type UpdateProfileRequest = z.infer<typeof UpdateProfileSchema>;
export type SwitchTenantRequest = z.infer<typeof SwitchTenantSchema>;

export interface ForgotPasswordResponse {
  message: string;
  success: boolean;
}

export interface ResetPasswordResponse {
  message: string;
  success: boolean;
}

export type { UserRole };
