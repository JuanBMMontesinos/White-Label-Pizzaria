export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole =
  'superadmin' | 'tenant_admin' | 'kitchen' | 'attendant' | 'courier' | 'customer';

export type OrderStatus =
  | 'pending_payment'
  | 'received'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'in_transit'
  | 'delivered'
  | 'completed'
  | 'canceled';

export type PaymentMethod = 'credit_card' | 'debit_card' | 'pix' | 'cash';

export type PaymentStatus = 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded';

export interface Database {
  public: {
    Tables: {
      tenants: {
        Row: {
          id: string;
          slug: string;
          business_name: string;
          cnpj_hash: string;
          active: boolean;
          plan: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          business_name: string;
          cnpj_hash: string;
          active?: boolean;
          plan?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          business_name?: string;
          cnpj_hash?: string;
          active?: boolean;
          plan?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tenant_settings: {
        Row: {
          tenant_id: string;
          primary_color: string;
          secondary_color: string;
          logo_url: string | null;
          delivery_fee_base: number;
          delivery_radius_km: number;
          delivery_rules_json: Json;
          store_lat: number | null;
          store_lng: number | null;
          open_hours_json: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          tenant_id: string;
          primary_color?: string;
          secondary_color?: string;
          logo_url?: string | null;
          delivery_fee_base?: number;
          delivery_radius_km?: number;
          delivery_rules_json?: Json;
          store_lat?: number | null;
          store_lng?: number | null;
          open_hours_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          tenant_id?: string;
          primary_color?: string;
          secondary_color?: string;
          logo_url?: string | null;
          delivery_fee_base?: number;
          delivery_radius_km?: number;
          delivery_rules_json?: Json;
          store_lat?: number | null;
          store_lng?: number | null;
          open_hours_json?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          tenant_id: string | null;
          full_name: string;
          phone_hash: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          tenant_id?: string | null;
          full_name: string;
          phone_hash?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string | null;
          full_name?: string;
          phone_hash?: string | null;
          role?: UserRole;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          tenant_id: string;
          name: string;
          sort_order: number;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          name: string;
          sort_order?: number;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          name?: string;
          sort_order?: number;
          active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          tenant_id: string;
          category_id: string;
          name: string;
          description: string | null;
          image_url: string | null;
          is_pizza: boolean;
          active: boolean;
          base_price?: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          category_id: string;
          name: string;
          description?: string | null;
          image_url?: string | null;
          is_pizza?: boolean;
          active?: boolean;
          base_price?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          category_id?: string;
          name?: string;
          description?: string | null;
          image_url?: string | null;
          is_pizza?: boolean;
          active?: boolean;
          base_price?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      pizza_sizes: {
        Row: {
          id: string;
          tenant_id: string;
          name: string;
          slices: number;
          max_flavors: number;
          base_price: number;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          name: string;
          slices: number;
          max_flavors: number;
          base_price?: number;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          name?: string;
          slices?: number;
          max_flavors?: number;
          base_price?: number;
          active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      pizza_flavors: {
        Row: {
          id: string;
          tenant_id: string;
          product_id: string;
          additional_price: number;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          product_id: string;
          additional_price?: number;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          product_id?: string;
          additional_price?: number;
          active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          tenant_id: string;
          customer_profile_id: string | null;
          customer_name: string | null;
          customer_phone: string | null;
          idempotency_key: string | null;
          customer_notes: string | null;
          status: OrderStatus;
          total_amount: number;
          delivery_fee: number;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          delivery_address_json: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          customer_profile_id?: string | null;
          customer_name?: string | null;
          customer_phone?: string | null;
          idempotency_key?: string | null;
          customer_notes?: string | null;
          status?: OrderStatus;
          total_amount?: number;
          delivery_fee?: number;
          payment_method: PaymentMethod;
          payment_status?: PaymentStatus;
          delivery_address_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          customer_profile_id?: string | null;
          customer_name?: string | null;
          customer_phone?: string | null;
          idempotency_key?: string | null;
          customer_notes?: string | null;
          status?: OrderStatus;
          total_amount?: number;
          delivery_fee?: number;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          delivery_address_json?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          tenant_id: string;
          product_id: string;
          size_id: string | null;
          flavors_json: Json | null;
          quantity: number;
          unit_price: number;
          subtotal: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          tenant_id: string;
          product_id: string;
          size_id?: string | null;
          flavors_json?: Json | null;
          quantity?: number;
          unit_price?: number;
          subtotal?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          tenant_id?: string;
          product_id?: string;
          size_id?: string | null;
          flavors_json?: Json | null;
          quantity?: number;
          unit_price?: number;
          subtotal?: number;
        };
        Relationships: [];
      };
      order_status_history: {
        Row: {
          id: string;
          order_id: string;
          tenant_id: string;
          from_status: OrderStatus | null;
          to_status: OrderStatus;
          changed_by: string | null;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          tenant_id: string;
          from_status?: OrderStatus | null;
          to_status: OrderStatus;
          changed_by?: string | null;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          tenant_id?: string;
          from_status?: OrderStatus | null;
          to_status?: OrderStatus;
          changed_by?: string | null;
          reason?: string | null;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          tenant_id: string | null;
          actor_id: string | null;
          action: string;
          resource: string;
          details_json: Json;
          ip_address: string | null;
          timestamp: string;
        };
        Insert: {
          id?: string;
          tenant_id?: string | null;
          actor_id?: string | null;
          action: string;
          resource: string;
          details_json?: Json;
          ip_address?: string | null;
          timestamp?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string | null;
          actor_id?: string | null;
          action?: string;
          resource?: string;
          details_json?: Json;
          ip_address?: string | null;
          timestamp?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_tenant_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole | null;
      };
      is_superadmin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      user_role: UserRole;
      order_status: OrderStatus;
      payment_method: PaymentMethod;
      payment_status: PaymentStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
