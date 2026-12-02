-- Development seed data for the Cafe QR Menu app.
-- Demo owner login: demo@example.com / demo1234
-- Demo table menu links (after setting NEXT_PUBLIC_APP_URL):
--   /m/demotable001 ... /m/demotable004

-- Demo auth user (development only - do not run this seed in production).
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-1111-8111-111111111111',
  'authenticated',
  'authenticated',
  'demo@example.com',
  crypt('demo1234', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Demo Owner"}'::jsonb,
  now(),
  now(),
  '',
  '',
  '',
  ''
where not exists (
  select 1 from auth.users where email = 'demo@example.com'
);

-- Supabase Auth expects these token columns to be empty strings, not NULL.
-- Keep the seed idempotent for projects where the demo user already exists.
update auth.users
set confirmation_token = coalesce(confirmation_token, ''),
    recovery_token = coalesce(recovery_token, ''),
    email_change_token_new = coalesce(email_change_token_new, ''),
    email_change = coalesce(email_change, '')
where email = 'demo@example.com';

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(),
  '11111111-1111-1111-8111-111111111111',
  '11111111-1111-1111-8111-111111111111',
  jsonb_build_object(
    'sub', '11111111-1111-1111-8111-111111111111',
    'email', 'demo@example.com'
  ),
  'email',
  now(), now(), now()
where exists (
  select 1 from auth.users
  where id = '11111111-1111-1111-8111-111111111111'
)
on conflict do nothing;

insert into public.cafes (
  id, owner_id, name, slug, address, phone, currency, tax_percent
) values (
  '22222222-2222-2222-8222-222222222222',
  '11111111-1111-1111-8111-111111111111',
  'Demo Cafe',
  'demo-cafe',
  '12 MG Road, Bengaluru 560001',
  '+91 98765 43210',
  'INR',
  5
)
on conflict (id) do nothing;

insert into public.cafe_members (cafe_id, user_id, role) values (
  '22222222-2222-2222-8222-222222222222',
  '11111111-1111-1111-8111-111111111111',
  'owner'
)
on conflict (cafe_id, user_id) do update set role = 'owner';

insert into public.cafe_tables (id, cafe_id, label, qr_token) values
  ('33333333-3333-3333-8333-333333333301', '22222222-2222-2222-8222-222222222222', 'T1', 'demotable001'),
  ('33333333-3333-3333-8333-333333333302', '22222222-2222-2222-8222-222222222222', 'T2', 'demotable002'),
  ('33333333-3333-3333-8333-333333333303', '22222222-2222-2222-8222-222222222222', 'Window 1', 'demotable003'),
  ('33333333-3333-3333-8333-333333333304', '22222222-2222-2222-8222-222222222222', 'Window 2', 'demotable004')
on conflict (id) do nothing;

insert into public.categories (id, cafe_id, name, sort_order) values
  ('44444444-4444-4444-8444-444444444401', '22222222-2222-2222-8222-222222222222', 'Coffee & Chai', 0),
  ('44444444-4444-4444-8444-444444444402', '22222222-2222-2222-8222-222222222222', 'Snacks', 1),
  ('44444444-4444-4444-8444-444444444403', '22222222-2222-2222-8222-222222222222', 'Desserts', 2)
on conflict (id) do nothing;

insert into public.menu_items (
  id, cafe_id, category_id, name, description, price, is_veg, sort_order
) values
  ('55555555-5555-5555-8555-555555555501', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444401', 'Masala Chai', 'Slow-brewed chai with ginger and cardamom.', 40, true, 0),
  ('55555555-5555-5555-8555-555555555502', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444401', 'Filter Coffee', 'Strong south Indian filter coffee with frothy milk.', 50, true, 1),
  ('55555555-5555-5555-8555-555555555503', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444401', 'Cappuccino', 'Double espresso, steamed milk, light foam.', 120, true, 2),
  ('55555555-5555-5555-8555-555555555504', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444401', 'Cold Coffee', 'Chilled coffee blended with milk and a little sugar.', 140, true, 3),
  ('55555555-5555-5555-8555-555555555505', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444402', 'Veg Grilled Sandwich', 'Mint chutney, cucumber, tomato and cheese on toasted bread.', 90, true, 0),
  ('55555555-5555-5555-8555-555555555506', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444402', 'Paneer Tikka Wrap', 'Smoky paneer tikka, onions and mint mayo in a soft wrap.', 150, true, 1),
  ('55555555-5555-5555-8555-555555555507', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444402', 'Chicken Croissant', 'Buttery croissant with roasted chicken and mustard.', 180, false, 2),
  ('55555555-5555-5555-8555-555555555508', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444402', 'Masala Fries', 'Crispy fries tossed in house masala and lime.', 100, true, 3),
  ('55555555-5555-5555-8555-555555555509', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444403', 'Chocolate Brownie', 'Warm, fudgy brownie with a crackly top.', 120, true, 0),
  ('55555555-5555-5555-8555-555555555510', '22222222-2222-2222-8222-222222222222', '44444444-4444-4444-8444-444444444403', 'New York Cheesecake', 'Creamy baked cheesecake on a biscuit base.', 160, true, 1)
on conflict (id) do nothing;
