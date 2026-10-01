import { z } from 'zod';
import {
  ProblemDetailsSchema,
  InvalidParamSchema,
  PaginationQuerySchema,
  PaginatedMetaSchema,
} from '../schemas/common.js';

export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;
export type InvalidParamDetail = z.infer<typeof InvalidParamSchema>;
export type PaginationParams = z.infer<typeof PaginationQuerySchema>;
export type PaginatedMeta = z.infer<typeof PaginatedMetaSchema>;

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginatedMeta;
}

export type ApiResponse<T> = { success: true; data: T } | { success: false; error: ProblemDetails };
