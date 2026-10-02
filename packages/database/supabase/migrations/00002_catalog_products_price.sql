-- Migration: 00002_catalog_products_price.sql
-- Description: Adds optional base_price column to products table for standalone non-pizza items (beverages, desserts)

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS base_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
