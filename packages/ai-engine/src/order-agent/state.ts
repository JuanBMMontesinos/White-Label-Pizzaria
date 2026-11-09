import { Annotation } from '@langchain/langgraph';
import type { BaseMessage } from '@langchain/core/messages';
import type {
  AgentChannel,
  AgentTone,
  CustomerContext,
  DeliveryState,
  OrderCart,
  PizzariaAgentStage,
} from './types.js';

export const PizzariaAgentStateAnnotation = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  threadId: Annotation<string>(),
  tenantId: Annotation<string>(),
  pizzeriaName: Annotation<string>({
    reducer: (_, next) => next,
    default: () => 'Pizzaria',
  }),
  channel: Annotation<AgentChannel>({
    reducer: (_, next) => next,
    default: () => 'whatsapp',
  }),
  externalContactId: Annotation<string>(),
  contactName: Annotation<string | undefined>(),
  agentName: Annotation<string>({
    reducer: (_, next) => next,
    default: () => 'Luigi',
  }),
  agentTone: Annotation<AgentTone>({
    reducer: (_, next) => next,
    default: () => 'cordial_e_agil',
  }),
  currentStage: Annotation<PizzariaAgentStage>({
    reducer: (_, next) => next,
    default: () => 'greeting',
  }),
  customer: Annotation<CustomerContext | undefined>(),
  cart: Annotation<OrderCart>({
    reducer: (_, next) => next,
    default: () => ({
      pizzas: [],
      items: [],
      subtotal: 0,
      deliveryFee: 0,
      discountAmount: 0,
      totalAmount: 0,
    }),
  }),
  delivery: Annotation<DeliveryState>({
    reducer: (_, next) => next,
    default: () => ({
      type: 'delivery',
      isValidCoverage: false,
    }),
  }),
  paymentMethod: Annotation<'pix' | 'credit_card' | 'debit_card' | 'cash' | undefined>(),
  cashChangeFor: Annotation<number | undefined>(),
  pixQrCodeText: Annotation<string | undefined>(),
  pixExpirationTimestamp: Annotation<string | undefined>(),
  orderId: Annotation<string | undefined>(),
  orderNumber: Annotation<string | undefined>(),
  isHumanHandoff: Annotation<boolean>({
    reducer: (_, next) => next,
    default: () => false,
  }),
  handoffReason: Annotation<string | undefined>(),
  handoffSummary: Annotation<string | undefined>(),
});

export type PizzariaAgentState = typeof PizzariaAgentStateAnnotation.State;
export type PizzariaAgentStateUpdate = typeof PizzariaAgentStateAnnotation.Update;
