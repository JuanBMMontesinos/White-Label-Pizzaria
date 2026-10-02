import { describe, it, expect } from 'vitest';
import {
  OrderStateMachine,
  normalizeStatus,
} from '../../src/modules/orders/domain/order-state-machine.js';
import { BadRequestError, ForbiddenError, ValidationError } from '../../src/lib/errors.js';
import type { OrderStatus } from '@pizzaria/api-contracts';

describe('Unit: OrderStateMachine - Transições de Status Permitidas e Proibidas', () => {
  describe('Transições Permitidas (Caminhos Válidos)', () => {
    it('deve permitir transição de pending_payment para received (pagamento confirmado)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'pending_payment',
          toStatus: 'received',
          actorRole: 'customer',
        }),
      ).not.toThrow();
    });

    it('deve permitir cancelamento de pending_payment com justificativa válida', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'pending_payment',
          toStatus: 'canceled',
          actorRole: 'customer',
          reason: 'Cliente desistiu antes do pagamento Pix',
        }),
      ).not.toThrow();
    });

    it('deve permitir cozinha aceitar e colocar em preparo: received -> preparing', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'received',
          toStatus: 'preparing',
          actorRole: 'kitchen',
        }),
      ).not.toThrow();
    });

    it('deve permitir atendente confirmar pedido: received -> confirmed', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'received',
          toStatus: 'confirmed',
          actorRole: 'attendant',
        }),
      ).not.toThrow();
    });

    it('deve permitir cozinha avançar de preparing para ready_for_pickup', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'preparing',
          toStatus: 'ready_for_pickup',
          actorRole: 'kitchen',
        }),
      ).not.toThrow();
    });

    it('deve permitir entregador assumir pedido pronto e sair em rota: ready_for_pickup -> in_transit', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'ready_for_pickup',
          toStatus: 'in_transit',
          actorRole: 'courier',
        }),
      ).not.toThrow();
    });

    it('deve permitir entregador finalizar entrega: in_transit -> delivered', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'in_transit',
          toStatus: 'delivered',
          actorRole: 'courier',
        }),
      ).not.toThrow();
    });

    it('deve permitir que superadmin execute qualquer transição legal do fluxo', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'preparing',
          toStatus: 'delivered',
          actorRole: 'superadmin',
        }),
      ).not.toThrow();
    });

    it('deve permitir cancelamento em rota exclusivamente pelo gerente (tenant_admin)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'in_transit',
          toStatus: 'canceled',
          actorRole: 'tenant_admin',
          reason: 'Acidente com o motoboy em rota, estorno autorizado pelo gerente',
        }),
      ).not.toThrow();
    });
  });

  describe('Transições Proibidas e Estados Terminais Imutáveis', () => {
    it('deve rejeitar transição quando o pedido já está entregue (delivered -> preparing)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'delivered',
          toStatus: 'preparing',
          actorRole: 'tenant_admin',
        }),
      ).toThrow(BadRequestError);
    });

    it('deve rejeitar cancelamento quando o pedido já foi entregue (delivered -> canceled)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'delivered',
          toStatus: 'canceled',
          actorRole: 'tenant_admin',
          reason: 'Tentativa de cancelamento pós-entrega',
        }),
      ).toThrow(BadRequestError);
    });

    it('deve rejeitar reativação de pedido cancelado (canceled -> received)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'canceled',
          toStatus: 'received',
          actorRole: 'superadmin',
        }),
      ).toThrow(BadRequestError);
    });

    it('deve rejeitar transição para o mesmo status atual (no-op redundancy)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'preparing',
          toStatus: 'preparing',
          actorRole: 'kitchen',
        }),
      ).toThrow(BadRequestError);
    });

    it('deve rejeitar saltos ilegais de etapas (pending_payment -> delivered)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'pending_payment',
          toStatus: 'delivered',
          actorRole: 'tenant_admin',
        }),
      ).toThrow(BadRequestError);
    });

    it('deve rejeitar salto de received direto para in_transit sem passar pelo preparo', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'received',
          toStatus: 'in_transit',
          actorRole: 'courier',
        }),
      ).toThrow(BadRequestError);
    });
  });

  describe('Controle de Acesso RBAC por Papel', () => {
    it('deve proibir que cliente avance o status do pedido para preparing', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'received',
          toStatus: 'preparing',
          actorRole: 'customer',
        }),
      ).toThrow(ForbiddenError);
    });

    it('deve proibir que cliente cancele o pedido após início da preparação (confirmed -> canceled)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'confirmed',
          toStatus: 'canceled',
          actorRole: 'customer',
          reason: 'Mudei de ideia',
        }),
      ).toThrow(ForbiddenError);
    });

    it('deve proibir que o motoboy (courier) cancele o pedido já em rota de entrega', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'in_transit',
          toStatus: 'canceled',
          actorRole: 'courier',
          reason: 'Pneu furou',
        }),
      ).toThrow(ForbiddenError);
    });

    it('deve proibir que a equipe da cozinha marque o pedido diretamente como entregue (delivered)', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'ready_for_pickup',
          toStatus: 'delivered',
          actorRole: 'kitchen',
        }),
      ).toThrow(ForbiddenError);
    });
  });

  describe('Validação de Motivo Obrigatório de Cancelamento', () => {
    it('deve exigir motivo com pelo menos 3 caracteres ao cancelar pedido', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'received',
          toStatus: 'canceled',
          actorRole: 'tenant_admin',
          reason: '',
        }),
      ).toThrow(ValidationError);

      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'received',
          toStatus: 'canceled',
          actorRole: 'tenant_admin',
          reason: 'ok', // apenas 2 caracteres
        }),
      ).toThrow(ValidationError);
    });

    it('deve aceitar cancelamento com motivo válido e preenchido', () => {
      expect(() =>
        OrderStateMachine.validateTransition({
          fromStatus: 'received',
          toStatus: 'canceled',
          actorRole: 'tenant_admin',
          reason: 'Falta de ingredientes para os itens solicitados',
        }),
      ).not.toThrow();
    });
  });

  describe('Funções Utilitárias do Domínio de Estados', () => {
    it('normalizeStatus deve converter status legado completed para canonical delivered', () => {
      expect(normalizeStatus('completed' as OrderStatus)).toBe('delivered');
      expect(normalizeStatus('received')).toBe('received');
      expect(normalizeStatus('preparing')).toBe('preparing');
    });

    it('isKitchenQueueStatus deve retornar true apenas para status pertinentes à cozinha KDS', () => {
      expect(OrderStateMachine.isKitchenQueueStatus('received')).toBe(true);
      expect(OrderStateMachine.isKitchenQueueStatus('confirmed')).toBe(true);
      expect(OrderStateMachine.isKitchenQueueStatus('preparing')).toBe(true);

      expect(OrderStateMachine.isKitchenQueueStatus('pending_payment')).toBe(false);
      expect(OrderStateMachine.isKitchenQueueStatus('ready_for_pickup')).toBe(false);
      expect(OrderStateMachine.isKitchenQueueStatus('in_transit')).toBe(false);
      expect(OrderStateMachine.isKitchenQueueStatus('delivered')).toBe(false);
      expect(OrderStateMachine.isKitchenQueueStatus('canceled')).toBe(false);
    });
  });
});
