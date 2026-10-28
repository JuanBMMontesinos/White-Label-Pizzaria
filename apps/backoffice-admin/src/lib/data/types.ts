export type SubscriptionStatus = 'active' | 'suspended_overdue' | 'trial' | 'pending_setup';

export type PlanPricingModel = 'fixed' | 'order_fee' | 'hybrid';

export interface TenantWithDetails {
  id: string;
  slug: string;
  business_name: string;
  cnpj: string;
  cnpj_hash: string;
  phone: string;
  owner_name: string;
  owner_email: string;
  active: boolean;
  subscription_status: SubscriptionStatus;
  plan: string;
  plan_type: PlanPricingModel;
  saas_monthly_fee: number;
  saas_fee_fixed: number;
  saas_fee_percent: number;
  primary_color: string;
  secondary_color: string;
  logo_url: string;
  accumulated_gmv: number;
  orders_count: number;
  renewal_date: string;
  days_until_renewal: number;
  suspension_reason?: string | null;
  suspended_at?: string | null;
  custom_store_url?: string | null;
  custom_admin_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklyTrendData {
  week: string;
  date_label: string;
  orders_count: number;
  gmv: number;
  saas_revenue: number;
  split_revenue: number;
  fixed_revenue: number;
}

export interface PaymentDistribution {
  method: string;
  label: string;
  percentage: number;
  volume: number;
  color: string;
}

export interface ExecutiveMetrics {
  gmv_total_month: number;
  gmv_growth_pct: number;
  total_pizzas_sold: number;
  average_ticket: number;
  saas_revenue_total: number;
  saas_revenue_growth_pct: number;
  saas_revenue_fixed_total: number;
  saas_revenue_split_total: number;
  average_take_rate_pct: number;
  active_tenants_count: number;
  total_tenants_count: number;
  suspended_tenants_count: number;
  trial_tenants_count: number;
  platform_uptime_pct: number;
  weekly_trends: WeeklyTrendData[];
  payment_distribution: PaymentDistribution[];
}

export interface AuditLogItem {
  id: string;
  tenant_id: string | null;
  tenant_name?: string;
  actor_id: string;
  actor_name: string;
  action: string;
  resource: string;
  details: Record<string, unknown>;
  ip_address: string;
  timestamp: string;
}

export interface CreateTenantInput {
  business_name: string;
  cnpj: string;
  phone: string;
  owner_name: string;
  owner_email: string;
  owner_password?: string;
  slug: string;
  primary_color: string;
  secondary_color: string;
  logo_url?: string;
  plan_type: PlanPricingModel;
  saas_monthly_fee?: number;
  saas_fee_fixed: number;
  saas_fee_percent: number;
  plan_name?: string;
  custom_store_url?: string;
  custom_admin_url?: string;
}

// ==============================================================================
// White-Label Mobile Build & Configuration Types
// ==============================================================================

export type MobilePlatform = 'android' | 'ios' | 'both';
export type MobilePackageFormat = 'aab' | 'apk';
export type MobileBuildType = 'Release' | 'Debug';
export type MobileBuildStatus = 'idle' | 'pending' | 'building' | 'completed' | 'failed';

export interface TenantMobileConfig {
  android_package_id: string;
  ios_bundle_id: string;
  app_display_name: string;
  app_icon_url?: string;
  splash_color?: string;
  auto_publish: boolean;
  deep_link_host: string;
}

export interface TenantMobileBuildRecord {
  id: string;
  tenant_id: string;
  tenant_slug: string;
  platform: MobilePlatform;
  build_type: MobileBuildType;
  package_format: MobilePackageFormat;
  status: MobileBuildStatus;
  version: string;
  auto_publish: boolean;
  workflow_run_id?: string;
  workflow_url?: string;
  download_url_android?: string;
  download_url_ios?: string;
  error_message?: string;
  created_at: string;
  completed_at?: string;
}
