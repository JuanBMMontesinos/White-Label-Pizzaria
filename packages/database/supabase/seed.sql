-- Seed data for Pizzaria local dev & testing
INSERT INTO public.restaurants (id, name, slug, phone, address, is_active)
VALUES (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'Pizzaria Bella Napoli',
  'bella-napoli',
  '+5511999998888',
  '{"street": "Rua das Pizzas", "number": "100", "neighborhood": "Bela Vista", "city": "São Paulo", "state": "SP", "zipCode": "01310-000"}',
  true
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.menu_categories (id, restaurant_id, name, slug, display_order)
VALUES (
  'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'Pizzas Tradicionais',
  'tradicionais',
  1
) ON CONFLICT (restaurant_id, slug) DO NOTHING;

INSERT INTO public.menu_products (id, restaurant_id, category_id, name, slug, description, base_price, is_available)
VALUES (
  'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
  'Margherita Especial',
  'margherita-especial',
  'Molho de tomate pelado italiano, mozzarella di bufala, manjericão fresco e azeite extravirgem.',
  58.90,
  true
) ON CONFLICT (restaurant_id, slug) DO NOTHING;
