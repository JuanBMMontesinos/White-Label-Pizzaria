import type { OrderStatus, UserRole } from '@pizzaria/api-contracts';
import { BadRequestError, ForbiddenError, ValidationError } from '../../../lib/errors.js';

/**
 * Normalized Canonical Order Statuses
 */
export type CanonicalOrderStatus =
  | 'pending_payment'
  | 'received'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'in_transit'
  | 'delivered'
  | 'canceled';

export function normalizeStatus(status: OrderStatus): CanonicalOrderStatus {
  if (status === 'completed') {
    return 'delivered';
  }
  return status as CanonicalOrderStatus;
}

export interface StateTransitionContext {
  fromStatus: OrderStatus;
  toStatus: OrderStatus;
  actorRole: UserRole;
  actorId?: string;
  reason?: string | null;
}

export class OrderStateMachine {
  /**
   * Complete transition table specifying allowable destination states and authorized roles.
   */
  private static readonly TRANSITIONS: Record<
    CanonicalOrderStatus,
    Record<CanonicalOrderStatus, UserRole[]>
  > = {
    pending_payment: {
      received: ['superadmin', 'tenant_admin', 'attendant', 'customer'],
      canceled: ['superadmin', 'tenant_admin', 'attendant', 'customer'],
    } as Record<CanonicalOrderStatus, UserRole[]>,

    received: {
      confirmed: ['superadmin', 'tenant_admin', 'attendant', 'kitchen'],
      preparing: ['superadmin', 'tenant_admin', 'attendant', 'kitchen'],
      canceled: ['superadmin', 'tenant_admin', 'attendant', 'customer'],
    } as Record<CanonicalOrderStatus, UserRole[]>,

    confirmed: {
      preparing: ['superadmin', 'tenant_admin', 'attendant', 'kitchen'],
      ready_for_pickup: ['superadmin', 'tenant_admin', 'attendant', 'kitchen'],
      canceled: ['superadmin', 'tenant_admin', 'attendant'],
    } as Record<CanonicalOrderStatus, UserRole[]>,

    preparing: {
      ready_for_pickup: ['superadmin', 'tenant_admin', 'attendant', 'kitchen'],
      in_transit: ['superadmin', 'tenant_admin', 'attendant', 'courier'],
      delivered: ['superadmin', 'tenant_admin', 'attendant'],
      canceled: ['superadmin', 'tenant_admin', 'attendant'],
    } as Record<CanonicalOrderStatus, UserRole[]>,

    ready_for_pickup: {
      in_transit: ['superadmin', 'tenant_admin', 'attendant', 'courier'],
      delivered: ['superadmin', 'tenant_admin', 'attendant'],
      canceled: ['superadmin', 'tenant_admin', 'attendant'],
    } as Record<CanonicalOrderStatus, UserRole[]>,

    in_transit: {
      delivered: ['superadmin', 'tenant_admin', 'attendant', 'courier'],
      // Cancelamento em rota: restrito estritamente a gerentes (tenant_admin/superadmin)
      canceled: ['superadmin', 'tenant_admin'],
    } as Record<CanonicalOrderStatus, UserRole[]>,

    // Estados terminais imutáveis
    delivered: {} as Record<CanonicalOrderStatus, UserRole[]>,
    canceled: {} as Record<CanonicalOrderStatus, UserRole[]>,
  };

  /**
   * Validates whether a state transition is legal according to strict business logic and actor authorization.
   */
  public static validateTransition(ctx: StateTransitionContext): void {
    const from = normalizeStatus(ctx.fromStatus);
    const to = normalizeStatus(ctx.toStatus);

    // 1. Same status is a no-op / redundant update
    if (from === to) {
      throw new BadRequestError(
        `O pedido já se encontra no status '${from}'.`,
        'ORDER_STATUS_UNCHANGED',
      );
    }

    // 2. Prohibited transition from terminal states (e.g., delivered -> preparing)
    if (from === 'delivered') {
      throw new BadRequestError(
        `Transição ilegal: O pedido já foi entregue ('delivered') e seu estado é imutável. Não é permitido retornar para '${to}'.`,
        'ORDER_ALREADY_DELIVERED',
      );
    }

    if (from === 'canceled') {
      throw new BadRequestError(
        `Transição ilegal: O pedido está cancelado ('canceled') e não pode ser reativado para '${to}'.`,
        'ORDER_ALREADY_CANCELED',
      );
    }

    // 3. Check if target transition exists from current state
    // eslint-disable-next-line security/detect-object-injection
    const allowedTargets = this.TRANSITIONS[from];
    // eslint-disable-next-line security/detect-object-injection
    const allowedRoles = allowedTargets?.[to];

    if (!allowedRoles) {
      throw new BadRequestError(
        `Transição de status inválida: Não é permitido avançar o pedido de '${from}' diretamente para '${to}'.`,
        'INVALID_STATUS_TRANSITION',
      );
    }

    // 4. Role Authorization check
    const isSuperAdmin = ctx.actorRole === 'superadmin';
    const isAuthorized = isSuperAdmin || allowedRoles.includes(ctx.actorRole);

    if (!isAuthorized) {
      // Special explicit error for cancellation in transit without manager role
      if (from === 'in_transit' && to === 'canceled') {
        throw new ForbiddenError(
          'Cancelamento proibido: Pedido já em rota de entrega só pode ser cancelado com autorização expressa do gerente (tenant_admin).',
          'MANAGER_APPROVAL_REQUIRED_FOR_IN_TRANSIT_CANCEL',
        );
      }

      throw new ForbiddenError(
        `Permissão insuficiente: Usuários com papel '${ctx.actorRole}' não podem transicionar pedidos de '${from}' para '${to}'. Perfis autorizados: [${allowedRoles.join(', ')}].`,
        'UNAUTHORIZED_STATUS_TRANSITION',
      );
    }

    // 5. Cancellation Reason Requirement
    if (to === 'canceled') {
      if (!ctx.reason || ctx.reason.trim().length < 3) {
        throw new ValidationError(
          'É obrigatório fornecer um motivo detalhado (mínimo de 3 caracteres) para cancelar o pedido.',
          [
            {
              name: 'reason',
              reason: 'Motivo de cancelamento ausente ou muito curto.',
              code: 'CANCELLATION_REASON_REQUIRED',
            },
          ],
        );
      }
    }
  }

  /**
   * Helper to check if a status is considered active for Kitchen Display System (KDS)
   */
  public static isKitchenQueueStatus(status: OrderStatus): boolean {
    const normalized = normalizeStatus(status);
    return normalized === 'received' || normalized === 'confirmed' || normalized === 'preparing';
  }
}
