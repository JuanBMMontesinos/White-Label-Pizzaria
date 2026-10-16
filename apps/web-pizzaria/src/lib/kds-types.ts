import type { OrderStatus, PaymentMethod, PaymentStatus } from '@pizzaria/database';

export type KdsStage = 'new' | 'preparing' | 'ready';

export interface KdsFlavor {
  name: string;
  additionalPrice?: number;
}

export interface KdsItem {
  id: string;
  productName: string;
  quantity: number;
  sizeName?: string | null;
  slices?: number | null;
  flavors?: string[] | KdsFlavor[];
  crustName?: string | null;
  notes?: string | null;
  isPizza?: boolean;
}

export interface KdsAddress {
  street: string;
  number: string;
  neighborhood: string;
  complement?: string | null;
  city?: string | null;
  postalCode?: string | null;
}

export interface KdsOrder {
  id: string;
  orderNumber: string;
  tenantId: string;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryType?: 'delivery' | 'takeaway';
  deliveryAddress?: KdsAddress | null;
  customerNotes?: string | null;
  status: OrderStatus;
  paymentMethod?: PaymentMethod | null;
  paymentStatus?: PaymentStatus | null;
  totalAmount?: number | null;
  priority: boolean;
  priorityReason?: string | null;
  items: KdsItem[];
  createdAt: string;
  updatedAt: string;
  courierName?: string | null;
  courierPhone?: string | null;
  courierVehicle?: string | null;
}

export interface ThermalPrintConfig {
  paperWidth: '80mm' | '58mm';
  tenantName: string;
  tenantPhone?: string;
  order: KdsOrder;
}

export type TimerUrgency = 'normal' | 'warning' | 'critical';
