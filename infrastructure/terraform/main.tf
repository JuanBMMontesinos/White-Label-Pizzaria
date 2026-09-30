terraform {
  required_version = ">= 1.5.0"
  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.0"
    }
    vercel = {
      source  = "vercel/vercel"
      version = "~> 1.0"
    }
  }
}

variable "environment" {
  type        = string
  description = "Target deployment environment (staging | production)"
  default     = "staging"
}

variable "supabase_organization_id" {
  type        = string
  description = "Supabase Organization ID"
}

variable "project_name" {
  type        = string
  default     = "pizzaria"
  description = "Project namespace prefix"
}
