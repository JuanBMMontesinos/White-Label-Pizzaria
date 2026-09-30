export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = 'CUSTOMER' | 'RESTAURANT_ADMIN' | 'RIDER' | 'SUPER_ADMIN';
export type OrderStatus = 'PENDING' | 'PREPARING' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'CREDIT_CARD' | 'DEBIT_CARD' | 'PIX' | 'CASH_ON_DELIVERY';
export type PaymentStatus = 'PENDING' | 'AUTHORIZED' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          full_name: string;
          phone: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: UserRole;
          full_name: string;
          phone?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: UserRole;
          full_name?: string;
          phone?: string | null;
          avatar_url?: string | null;
          updated_at?: string;
        };
      };
      restaurants: {
        Row: {
          id: string;
          name: string;
          slug: string;
          phone: string;
          address: Json;
          is_active: boolean;
          opening_hours: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          phone: string;
          address: Json;
          is_active?: boolean;
          opening_hours?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          phone?: string;
          address?: Json;
          is_active?: boolean;
          opening_hours?: Json | null;
          updated_at?: string;
        };
      };
      menu_categories: {
        Row: {
          id: string;
          restaurant_id: string;
          name: string;
          slug: string;
          description: string | null;
          display_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          restaurant_id: string;
          name: string;
          slug: string;
          description?: string | null;
          display_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          restaurant_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          display_order?: number;
        };
      };
      menu_products: {
        Row: {
          id: string;
          restaurant_id: string;
          category_id: string;
          name: string;
          slug: string;
          description: string;
          base_price: number;
          image_url: string | null;
          is_available: boolean;
          available_sizes: string[];
          available_crusts: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          restaurant_id: string;
          category_id: string;
          name: string;
          slug: string;
          description: string;
          base_price: number;
          image_url?: string | null;
          is_available?: boolean;
          available_sizes?: string[];
          available_crusts?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          restaurant_id?: string;
          category_id?: string;
          name?: string;
          slug?: string;
          description?: string;
          base_price?: number;
          image_url?: string | null;
          is_available?: boolean;
          available_sizes?: string[];
          available_crusts?: string[];
          updated_at?: string;
        };
      };
      orders: {
        Row: {
          id: string;
          code: string;
          customer_id: string;
          restaurant_id: string;
          rider_id: string | null;
          status: OrderStatus;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          delivery_address: Json;
          subtotal_amount: number;
          discount_amount: number;
          delivery_fee: number;
          total_amount: number;
          notes: string | null;
          estimated_delivery_minutes: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          customer_id: string;
          restaurant_id: string;
          rider_id?: string | null;
          status?: OrderStatus;
          payment_method: PaymentMethod;
          payment_status?: PaymentStatus;
          delivery_address: Json;
          subtotal_amount: number;
          discount_amount?: number;
          delivery_fee?: number;
          total_amount: number;
          notes?: string | null;
          estimated_delivery_minutes?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          customer_id?: string;
          restaurant_id?: string;
          rider_id?: string | null;
          status?: OrderStatus;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          delivery_address?: Json;
          subtotal_amount?: number;
          discount_amount?: number;
          delivery_fee?: number;
          total_amount?: number;
          notes?: string | null;
          estimated_delivery_minutes?: number;
          updated_at?: string;
        };
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          product_name: string;
          size: string;
          crust: string;
          unit_price: number;
          quantity: number;
          subtotal: number;
          customization: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id: string;
          product_name: string;
          size: string;
          crust: string;
          unit_price: number;
          quantity: number;
          subtotal: number;
          customization?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string;
          product_name?: string;
          size?: string;
          crust?: string;
          unit_price?: number;
          quantity?: number;
          subtotal?: number;
          customization?: Json | null;
        };
      };
    };
  };
}
