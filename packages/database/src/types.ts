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
          cnpj?: string | null;
          phone?: string | null;
          owner_name?: string | null;
          owner_email?: string | null;
          active: boolean;
          plan: string;
          subscription_status?: 'active' | 'past_due' | 'suspended' | 'trial';
          plan_type?: 'fixed' | 'order_fee' | 'hybrid';
          saas_monthly_fee?: number;
          renewal_date?: string | null;
          suspension_reason?: string | null;
          suspended_at?: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          business_name: string;
          cnpj_hash: string;
          cnpj?: string | null;
          phone?: string | null;
          owner_name?: string | null;
          owner_email?: string | null;
          active?: boolean;
          plan?: string;
          subscription_status?: 'active' | 'past_due' | 'suspended' | 'trial';
          plan_type?: 'fixed' | 'order_fee' | 'hybrid';
          saas_monthly_fee?: number;
          renewal_date?: string | null;
          suspension_reason?: string | null;
          suspended_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          business_name?: string;
          cnpj_hash?: string;
          cnpj?: string | null;
          phone?: string | null;
          owner_name?: string | null;
          owner_email?: string | null;
          active?: boolean;
          plan?: string;
          subscription_status?: 'active' | 'past_due' | 'suspended' | 'trial';
          plan_type?: 'fixed' | 'order_fee' | 'hybrid';
          saas_monthly_fee?: number;
          renewal_date?: string | null;
          suspension_reason?: string | null;
          suspended_at?: string | null;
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
          saas_fee_type: 'fixed' | 'percentage' | 'hybrid';
          saas_fee_fixed: number;
          saas_fee_percent: number;
          mp_access_token_encrypted: string | null;
          mp_public_key: string | null;
          stripe_account_id: string | null;
          payment_gateway_preferred: string;
          gateway_settings_json: Json;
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
          saas_fee_type?: 'fixed' | 'percentage' | 'hybrid';
          saas_fee_fixed?: number;
          saas_fee_percent?: number;
          mp_access_token_encrypted?: string | null;
          mp_public_key?: string | null;
          stripe_account_id?: string | null;
          payment_gateway_preferred?: string;
          gateway_settings_json?: Json;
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
          saas_fee_type?: 'fixed' | 'percentage' | 'hybrid';
          saas_fee_fixed?: number;
          saas_fee_percent?: number;
          mp_access_token_encrypted?: string | null;
          mp_public_key?: string | null;
          stripe_account_id?: string | null;
          payment_gateway_preferred?: string;
          gateway_settings_json?: Json;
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
          email: string | null;
          phone: string | null;
          is_active: boolean;
          last_login_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          tenant_id?: string | null;
          full_name: string;
          phone_hash?: string | null;
          role?: UserRole;
          email?: string | null;
          phone?: string | null;
          is_active?: boolean;
          last_login_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string | null;
          full_name?: string;
          phone_hash?: string | null;
          role?: UserRole;
          email?: string | null;
          phone?: string | null;
          is_active?: boolean;
          last_login_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      role_permissions: {
        Row: {
          role: UserRole;
          permission_key: string;
          module_group: string;
          description: string;
          created_at: string;
        };
        Insert: {
          role: UserRole;
          permission_key: string;
          module_group: string;
          description: string;
          created_at?: string;
        };
        Update: {
          role?: UserRole;
          permission_key?: string;
          module_group?: string;
          description?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      user_permissions: {
        Row: {
          user_id: string;
          tenant_id: string;
          permission_key: string;
          granted: boolean;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          tenant_id: string;
          permission_key: string;
          granted: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          tenant_id?: string;
          permission_key?: string;
          granted?: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      tenant_customers: {
        Row: {
          id: string;
          tenant_id: string;
          user_id: string;
          full_name: string;
          email: string | null;
          phone: string | null;
          cep: string | null;
          street: string | null;
          number: string | null;
          complement: string | null;
          neighborhood: string | null;
          city: string;
          state: string;
          reference_point: string | null;
          channel_origin: 'web' | 'whatsapp' | 'telegram' | 'phone' | 'balcao';
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          user_id: string;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          cep?: string | null;
          street?: string | null;
          number?: string | null;
          complement?: string | null;
          neighborhood?: string | null;
          city?: string;
          state?: string;
          reference_point?: string | null;
          channel_origin?: 'web' | 'whatsapp' | 'telegram' | 'phone' | 'balcao';
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          user_id?: string;
          full_name?: string;
          email?: string | null;
          phone?: string | null;
          cep?: string | null;
          street?: string | null;
          number?: string | null;
          complement?: string | null;
          neighborhood?: string | null;
          city?: string;
          state?: string;
          reference_point?: string | null;
          channel_origin?: 'web' | 'whatsapp' | 'telegram' | 'phone' | 'balcao';
          notes?: string | null;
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
          min_cost_price?: number;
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
          min_cost_price?: number;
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
          min_cost_price?: number;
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
      pizza_crusts: {
        Row: {
          id: string;
          tenant_id: string;
          slug: string;
          name: string;
          additional_price: number;
          is_default: boolean;
          sort_order: number;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          slug: string;
          name: string;
          additional_price?: number;
          is_default?: boolean;
          sort_order?: number;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          slug?: string;
          name?: string;
          additional_price?: number;
          is_default?: boolean;
          sort_order?: number;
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
          order_number?: string | null;
          priority?: boolean;
          priority_reason?: string | null;
          estimated_delivery_minutes?: number | null;
          estimated_delivery_at?: string | null;
          courier_id?: string | null;
          courier_name?: string | null;
          courier_phone?: string | null;
          courier_vehicle?: string | null;
          status: OrderStatus;
          total_amount: number;
          delivery_fee: number;
          payment_method: PaymentMethod;
          payment_status: PaymentStatus;
          delivery_address_json: Json;
          channel_origin: 'web' | 'whatsapp' | 'telegram' | 'kds_manual';
          ai_conversation_id: string | null;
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
          order_number?: string | null;
          priority?: boolean;
          priority_reason?: string | null;
          estimated_delivery_minutes?: number | null;
          estimated_delivery_at?: string | null;
          courier_id?: string | null;
          courier_name?: string | null;
          courier_phone?: string | null;
          courier_vehicle?: string | null;
          status?: OrderStatus;
          total_amount?: number;
          delivery_fee?: number;
          payment_method: PaymentMethod;
          payment_status?: PaymentStatus;
          delivery_address_json?: Json;
          channel_origin?: 'web' | 'whatsapp' | 'telegram' | 'kds_manual';
          ai_conversation_id?: string | null;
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
          order_number?: string | null;
          priority?: boolean;
          priority_reason?: string | null;
          estimated_delivery_minutes?: number | null;
          estimated_delivery_at?: string | null;
          courier_id?: string | null;
          courier_name?: string | null;
          courier_phone?: string | null;
          courier_vehicle?: string | null;
          status?: OrderStatus;
          total_amount?: number;
          delivery_fee?: number;
          payment_method?: PaymentMethod;
          payment_status?: PaymentStatus;
          delivery_address_json?: Json;
          channel_origin?: 'web' | 'whatsapp' | 'telegram' | 'kds_manual';
          ai_conversation_id?: string | null;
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
      processed_events: {
        Row: {
          id: string;
          event_id: string;
          gateway: string;
          event_type: string;
          payload_hash: string;
          processed_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          gateway: string;
          event_type: string;
          payload_hash: string;
          processed_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          gateway?: string;
          event_type?: string;
          payload_hash?: string;
          processed_at?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          tenant_id: string;
          order_id: string;
          gateway: string;
          external_reference: string | null;
          payment_method: PaymentMethod;
          payment_method_detail: string | null;
          status: PaymentStatus;
          amount: number;
          saas_fee_amount: number;
          net_merchant_amount: number;
          split_type: string;
          split_rate: number | null;
          split_fixed_fee: number | null;
          qr_code: string | null;
          qr_code_base64: string | null;
          ticket_url: string | null;
          expires_at: string | null;
          paid_at: string | null;
          change_for: number | null;
          card_last4: string | null;
          card_brand: string | null;
          gateway_metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          order_id: string;
          gateway: string;
          external_reference?: string | null;
          payment_method: PaymentMethod;
          payment_method_detail?: string | null;
          status?: PaymentStatus;
          amount: number;
          saas_fee_amount?: number;
          net_merchant_amount?: number;
          split_type?: string;
          split_rate?: number | null;
          split_fixed_fee?: number | null;
          qr_code?: string | null;
          qr_code_base64?: string | null;
          ticket_url?: string | null;
          expires_at?: string | null;
          paid_at?: string | null;
          change_for?: number | null;
          card_last4?: string | null;
          card_brand?: string | null;
          gateway_metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          order_id?: string;
          gateway?: string;
          external_reference?: string | null;
          payment_method?: PaymentMethod;
          payment_method_detail?: string | null;
          status?: PaymentStatus;
          amount?: number;
          saas_fee_amount?: number;
          net_merchant_amount?: number;
          split_type?: string;
          split_rate?: number | null;
          split_fixed_fee?: number | null;
          qr_code?: string | null;
          qr_code_base64?: string | null;
          ticket_url?: string | null;
          expires_at?: string | null;
          paid_at?: string | null;
          change_for?: number | null;
          card_last4?: string | null;
          card_brand?: string | null;
          gateway_metadata?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_devices: {
        Row: {
          id: string;
          user_id: string;
          tenant_id: string;
          platform: 'android' | 'ios' | 'web';
          fcm_token: string | null;
          apns_token: string | null;
          device_name: string | null;
          device_model: string | null;
          os_version: string | null;
          app_version: string | null;
          is_active: boolean;
          last_active_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          tenant_id: string;
          platform: 'android' | 'ios' | 'web';
          fcm_token?: string | null;
          apns_token?: string | null;
          device_name?: string | null;
          device_model?: string | null;
          os_version?: string | null;
          app_version?: string | null;
          is_active?: boolean;
          last_active_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          tenant_id?: string;
          platform?: 'android' | 'ios' | 'web';
          fcm_token?: string | null;
          apns_token?: string | null;
          device_name?: string | null;
          device_model?: string | null;
          os_version?: string | null;
          app_version?: string | null;
          is_active?: boolean;
          last_active_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notification_logs: {
        Row: {
          id: string;
          tenant_id: string;
          order_id: string | null;
          user_id: string;
          platform: string;
          title: string;
          body: string;
          channel_id: string;
          payload: Json;
          status: 'sent' | 'failed' | 'delivered';
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          order_id?: string | null;
          user_id: string;
          platform: string;
          title: string;
          body: string;
          channel_id?: string;
          payload?: Json;
          status?: 'sent' | 'failed' | 'delivered';
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          order_id?: string | null;
          user_id?: string;
          platform?: string;
          title?: string;
          body?: string;
          channel_id?: string;
          payload?: Json;
          status?: 'sent' | 'failed' | 'delivered';
          error_message?: string | null;
        };
        Relationships: [];
      };
      inventory_items: {
        Row: {
          id: string;
          tenant_id: string;
          key: string;
          name: string;
          unit: 'kg' | 'litros' | 'unidades';
          current_stock: number;
          minimum_stock: number;
          cost_per_unit: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          key: string;
          name: string;
          unit: 'kg' | 'litros' | 'unidades';
          current_stock?: number;
          minimum_stock?: number;
          cost_per_unit?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          key?: string;
          name?: string;
          unit?: 'kg' | 'litros' | 'unidades';
          current_stock?: number;
          minimum_stock?: number;
          cost_per_unit?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      stock_prediction_reports: {
        Row: {
          id: string;
          tenant_id: string;
          period_start: string;
          period_end: string;
          projected_pizzas: number;
          forecast_details_json: Json;
          comparison_items_json: Json;
          executive_summary: string;
          whatsapp_status: 'pending' | 'sent' | 'failed' | 'not_configured';
          whatsapp_sent_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          period_start: string;
          period_end: string;
          projected_pizzas: number;
          forecast_details_json?: Json;
          comparison_items_json?: Json;
          executive_summary: string;
          whatsapp_status?: 'pending' | 'sent' | 'failed' | 'not_configured';
          whatsapp_sent_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          period_start?: string;
          period_end?: string;
          projected_pizzas?: number;
          forecast_details_json?: Json;
          comparison_items_json?: Json;
          executive_summary?: string;
          whatsapp_status?: 'pending' | 'sent' | 'failed' | 'not_configured';
          whatsapp_sent_at?: string | null;
        };
        Relationships: [];
      };
      inventory_movements: {
        Row: {
          id: string;
          tenant_id: string;
          item_key: string;
          movement_type:
            'PURCHASE_IN' | 'MANUAL_ENTRY' | 'LOSS' | 'INVENTORY_COUNT' | 'SALE_DEDUCTION';
          quantity: number;
          previous_stock: number;
          new_stock: number;
          cost_per_unit: number;
          notes: string | null;
          nfe_key: string | null;
          invoice_number: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          item_key: string;
          movement_type:
            'PURCHASE_IN' | 'MANUAL_ENTRY' | 'LOSS' | 'INVENTORY_COUNT' | 'SALE_DEDUCTION';
          quantity: number;
          previous_stock: number;
          new_stock: number;
          cost_per_unit?: number;
          notes?: string | null;
          nfe_key?: string | null;
          invoice_number?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          item_key?: string;
          movement_type?:
            'PURCHASE_IN' | 'MANUAL_ENTRY' | 'LOSS' | 'INVENTORY_COUNT' | 'SALE_DEDUCTION';
          quantity?: number;
          previous_stock?: number;
          new_stock?: number;
          cost_per_unit?: number;
          notes?: string | null;
          nfe_key?: string | null;
          invoice_number?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      nfe_imports: {
        Row: {
          id: string;
          tenant_id: string;
          nfe_key: string;
          invoice_number: string;
          supplier_name: string;
          supplier_cnpj: string | null;
          issued_at: string | null;
          total_amount: number;
          items_count: number;
          xml_raw: string | null;
          imported_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          nfe_key: string;
          invoice_number: string;
          supplier_name: string;
          supplier_cnpj?: string | null;
          issued_at?: string | null;
          total_amount?: number;
          items_count?: number;
          xml_raw?: string | null;
          imported_by?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          nfe_key?: string;
          invoice_number?: string;
          supplier_name?: string;
          supplier_cnpj?: string | null;
          issued_at?: string | null;
          total_amount?: number;
          items_count?: number;
          xml_raw?: string | null;
          imported_by?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      dynamic_pricing_configs: {
        Row: {
          id: string;
          tenant_id: string;
          nominal_capacity_per_hour: number;
          idle_capacity_threshold: number;
          idle_discount_percent: number;
          idle_duration_minutes: number;
          idle_target_flavors: Json;
          idle_push_radius_km: number;
          peak_oven_threshold: number;
          peak_wait_minutes_threshold: number;
          peak_delivery_surcharge: number;
          peak_recovery_wait_threshold: number;
          promotion_mode: 'AUTOMATIC' | 'MANAGER_APPROVAL';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          nominal_capacity_per_hour?: number;
          idle_capacity_threshold?: number;
          idle_discount_percent?: number;
          idle_duration_minutes?: number;
          idle_target_flavors?: Json;
          idle_push_radius_km?: number;
          peak_oven_threshold?: number;
          peak_wait_minutes_threshold?: number;
          peak_delivery_surcharge?: number;
          peak_recovery_wait_threshold?: number;
          promotion_mode?: 'AUTOMATIC' | 'MANAGER_APPROVAL';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          nominal_capacity_per_hour?: number;
          idle_capacity_threshold?: number;
          idle_discount_percent?: number;
          idle_duration_minutes?: number;
          idle_target_flavors?: Json;
          idle_push_radius_km?: number;
          peak_oven_threshold?: number;
          peak_wait_minutes_threshold?: number;
          peak_delivery_surcharge?: number;
          peak_recovery_wait_threshold?: number;
          promotion_mode?: 'AUTOMATIC' | 'MANAGER_APPROVAL';
          updated_at?: string;
        };
        Relationships: [];
      };
      dynamic_pricing_events: {
        Row: {
          id: string;
          tenant_id: string;
          event_type:
            'FLASH_SALE_IDLE' | 'PEAK_MODULATION' | 'PEAK_RECOVERY' | 'FLASH_SALE_EXPIRED';
          status: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'RESOLVED' | 'REJECTED';
          metrics_snapshot_json: Json;
          details_json: Json;
          discount_percent: number | null;
          delivery_surcharge: number | null;
          added_wait_minutes: number | null;
          activated_at: string;
          expires_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          event_type:
            'FLASH_SALE_IDLE' | 'PEAK_MODULATION' | 'PEAK_RECOVERY' | 'FLASH_SALE_EXPIRED';
          status?: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'RESOLVED' | 'REJECTED';
          metrics_snapshot_json?: Json;
          details_json?: Json;
          discount_percent?: number | null;
          delivery_surcharge?: number | null;
          added_wait_minutes?: number | null;
          activated_at?: string;
          expires_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          event_type?:
            'FLASH_SALE_IDLE' | 'PEAK_MODULATION' | 'PEAK_RECOVERY' | 'FLASH_SALE_EXPIRED';
          status?: 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'RESOLVED' | 'REJECTED';
          metrics_snapshot_json?: Json;
          details_json?: Json;
          discount_percent?: number | null;
          delivery_surcharge?: number | null;
          added_wait_minutes?: number | null;
          activated_at?: string;
          expires_at?: string | null;
        };
        Relationships: [];
      };
      tenant_channel_settings: {
        Row: {
          id: string;
          tenant_id: string;
          whatsapp_enabled: boolean;
          whatsapp_phone_number: string | null;
          whatsapp_phone_number_clean: string | null;
          whatsapp_instance_name: string | null;
          whatsapp_instance_token: string | null;
          whatsapp_connection_status: 'disconnected' | 'qrcode' | 'connecting' | 'connected';
          whatsapp_qrcode_base64: string | null;
          telegram_enabled: boolean;
          telegram_bot_token: string | null;
          telegram_bot_username: string | null;
          telegram_webhook_secret: string | null;
          telegram_connection_status: 'disconnected' | 'connecting' | 'connected';
          agent_name: string;
          agent_welcome_message: string | null;
          agent_tone: 'cordial_e_agil' | 'tradicional_italiano' | 'descontraido';
          agent_auto_handoff_minutes: number;
          proactive_order_updates: boolean;
          allow_ai_orders: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          whatsapp_enabled?: boolean;
          whatsapp_phone_number?: string | null;
          whatsapp_phone_number_clean?: string | null;
          whatsapp_instance_name?: string | null;
          whatsapp_instance_token?: string | null;
          whatsapp_connection_status?: 'disconnected' | 'qrcode' | 'connecting' | 'connected';
          whatsapp_qrcode_base64?: string | null;
          telegram_enabled?: boolean;
          telegram_bot_token?: string | null;
          telegram_bot_username?: string | null;
          telegram_webhook_secret?: string | null;
          telegram_connection_status?: 'disconnected' | 'connecting' | 'connected';
          agent_name?: string;
          agent_welcome_message?: string | null;
          agent_tone?: 'cordial_e_agil' | 'tradicional_italiano' | 'descontraido';
          agent_auto_handoff_minutes?: number;
          proactive_order_updates?: boolean;
          allow_ai_orders?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          whatsapp_enabled?: boolean;
          whatsapp_phone_number?: string | null;
          whatsapp_phone_number_clean?: string | null;
          whatsapp_instance_name?: string | null;
          whatsapp_instance_token?: string | null;
          whatsapp_connection_status?: 'disconnected' | 'qrcode' | 'connecting' | 'connected';
          whatsapp_qrcode_base64?: string | null;
          telegram_enabled?: boolean;
          telegram_bot_token?: string | null;
          telegram_bot_username?: string | null;
          telegram_webhook_secret?: string | null;
          telegram_connection_status?: 'disconnected' | 'connecting' | 'connected';
          agent_name?: string;
          agent_welcome_message?: string | null;
          agent_tone?: 'cordial_e_agil' | 'tradicional_italiano' | 'descontraido';
          agent_auto_handoff_minutes?: number;
          proactive_order_updates?: boolean;
          allow_ai_orders?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_agent_conversations: {
        Row: {
          id: string;
          tenant_id: string;
          channel: 'whatsapp' | 'telegram' | 'web';
          external_contact_id: string;
          contact_name: string | null;
          customer_id: string | null;
          active_order_id: string | null;
          current_stage:
            | 'greeting'
            | 'browsing_menu'
            | 'configuring_pizza'
            | 'reviewing_cart'
            | 'collecting_address'
            | 'calculating_delivery'
            | 'selecting_payment'
            | 'awaiting_payment'
            | 'tracking_order'
            | 'human_handoff'
            | 'completed';
          is_human_handoff: boolean;
          human_operator_id: string | null;
          handoff_requested_at: string | null;
          handoff_reason: string | null;
          cart_state: Json;
          metadata: Json;
          last_message_preview: string | null;
          last_message_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          channel: 'whatsapp' | 'telegram' | 'web';
          external_contact_id: string;
          contact_name?: string | null;
          customer_id?: string | null;
          active_order_id?: string | null;
          current_stage?:
            | 'greeting'
            | 'browsing_menu'
            | 'configuring_pizza'
            | 'reviewing_cart'
            | 'collecting_address'
            | 'calculating_delivery'
            | 'selecting_payment'
            | 'awaiting_payment'
            | 'tracking_order'
            | 'human_handoff'
            | 'completed';
          is_human_handoff?: boolean;
          human_operator_id?: string | null;
          handoff_requested_at?: string | null;
          handoff_reason?: string | null;
          cart_state?: Json;
          metadata?: Json;
          last_message_preview?: string | null;
          last_message_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          channel?: 'whatsapp' | 'telegram' | 'web';
          external_contact_id?: string;
          contact_name?: string | null;
          customer_id?: string | null;
          active_order_id?: string | null;
          current_stage?:
            | 'greeting'
            | 'browsing_menu'
            | 'configuring_pizza'
            | 'reviewing_cart'
            | 'collecting_address'
            | 'calculating_delivery'
            | 'selecting_payment'
            | 'awaiting_payment'
            | 'tracking_order'
            | 'human_handoff'
            | 'completed';
          is_human_handoff?: boolean;
          human_operator_id?: string | null;
          handoff_requested_at?: string | null;
          handoff_reason?: string | null;
          cart_state?: Json;
          metadata?: Json;
          last_message_preview?: string | null;
          last_message_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_agent_messages: {
        Row: {
          id: string;
          conversation_id: string;
          tenant_id: string;
          sender_type: 'customer' | 'ai_agent' | 'human_operator' | 'system';
          sender_id: string | null;
          content: string;
          raw_payload: Json;
          message_id_external: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          tenant_id: string;
          sender_type: 'customer' | 'ai_agent' | 'human_operator' | 'system';
          sender_id?: string | null;
          content: string;
          raw_payload?: Json;
          message_id_external?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          tenant_id?: string;
          sender_type?: 'customer' | 'ai_agent' | 'human_operator' | 'system';
          sender_id?: string | null;
          content?: string;
          raw_payload?: Json;
          message_id_external?: string | null;
        };
        Relationships: [];
      };
      ai_knowledge_base: {
        Row: {
          id: string;
          tenant_id: string;
          category:
            'alergicos' | 'ingredientes' | 'horarios' | 'entregas' | 'politicas' | 'faq_geral';
          title: string;
          content: string;
          embedding: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tenant_id: string;
          category:
            'alergicos' | 'ingredientes' | 'horarios' | 'entregas' | 'politicas' | 'faq_geral';
          title: string;
          content: string;
          embedding?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tenant_id?: string;
          category?:
            'alergicos' | 'ingredientes' | 'horarios' | 'entregas' | 'politicas' | 'faq_geral';
          title?: string;
          content?: string;
          embedding?: string | null;
          active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      tenant_public_channels: {
        Row: {
          tenant_id: string;
          tenant_slug: string;
          business_name: string;
          whatsapp_enabled: boolean;
          whatsapp_phone_number: string | null;
          whatsapp_phone_number_clean: string | null;
          telegram_enabled: boolean;
          telegram_bot_username: string | null;
          agent_name: string;
          agent_welcome_message: string | null;
          agent_tone: 'cordial_e_agil' | 'tradicional_italiano' | 'descontraido';
          allow_ai_orders: boolean;
        };
        Relationships: [];
      };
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
      match_tenant_knowledge_base: {
        Args: {
          query_embedding: string | number[];
          filter_tenant_id: string;
          filter_category?: string | null;
          match_count?: number;
          similarity_threshold?: number;
        };
        Returns: {
          id: string;
          tenant_id: string;
          category: string;
          title: string;
          content: string;
          similarity: number;
        }[];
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

export type DbProfile = Database['public']['Tables']['profiles']['Row'];
export type DbRolePermission = Database['public']['Tables']['role_permissions']['Row'];
export type DbUserPermission = Database['public']['Tables']['user_permissions']['Row'];
export type DbTenantChannelSettings =
  Database['public']['Tables']['tenant_channel_settings']['Row'];
export type DbAiAgentConversation = Database['public']['Tables']['ai_agent_conversations']['Row'];
export type DbAiAgentMessage = Database['public']['Tables']['ai_agent_messages']['Row'];
export type DbAiKnowledgeBase = Database['public']['Tables']['ai_knowledge_base']['Row'];
export type DbTenantPublicChannel = Database['public']['Views']['tenant_public_channels']['Row'];
