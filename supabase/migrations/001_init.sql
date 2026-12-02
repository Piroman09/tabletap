-- Cafe QR Menu & Ordering App - initial schema
-- Run in the Supabase SQL editor or via `supabase db push`.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.cafes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  slug text unique not null,
  logo_url text,
  address text,
  phone text,
  currency text not null default 'INR',
  tax_percent numeric(5, 2) not null default 0
    check (tax_percent >= 0 and tax_percent <= 100),
  is_accepting_orders boolean not null default true,
  is_active boolean not null default true,
  plan_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.cafe_members (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  unique (cafe_id, user_id)
);

create table if not exists public.cafe_tables (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  label text not null,
  qr_token text unique not null
    default encode(gen_random_bytes(6), 'hex'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  description text,
  price numeric(10, 2) not null check (price >= 0),
  image_url text,
  is_veg boolean not null default true,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  table_id uuid references public.cafe_tables (id) on delete set null,
  order_number integer not null,
  status text not null default 'new'
    check (status in ('new', 'preparing', 'ready', 'served', 'cancelled')),
  customer_name text,
  customer_note text,
  subtotal numeric(10, 2) not null default 0,
  tax_amount numeric(10, 2) not null default 0,
  total numeric(10, 2) not null default 0,
  public_token text unique not null
    default encode(gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  item_name text not null,
  unit_price numeric(10, 2) not null,
  quantity integer not null check (quantity > 0),
  line_total numeric(10, 2) not null,
  created_at timestamptz not null default now()
);

create index if not exists orders_cafe_created_idx
  on public.orders (cafe_id, created_at desc);
create index if not exists orders_cafe_status_idx
  on public.orders (cafe_id, status);
create index if not exists orders_table_created_idx
  on public.orders (table_id, created_at desc);
create index if not exists order_items_order_idx
  on public.order_items (order_id);
create index if not exists menu_items_cafe_category_idx
  on public.menu_items (cafe_id, category_id);
create index if not exists cafe_tables_cafe_idx
  on public.cafe_tables (cafe_id);
create index if not exists cafe_tables_qr_token_idx
  on public.cafe_tables (qr_token);
create index if not exists categories_cafe_idx
  on public.categories (cafe_id);
create index if not exists cafe_members_user_idx
  on public.cafe_members (user_id);

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------

create or replace function public.is_cafe_member(cafe uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.cafe_members m
    where m.cafe_id = cafe
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_cafe_owner(cafe uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.cafe_members m
    where m.cafe_id = cafe
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;

create or replace function public.next_order_number(p_cafe_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(max(o.order_number), 0) + 1
  from public.orders o
  where o.cafe_id = p_cafe_id
    and (o.created_at at time zone 'Asia/Kolkata')::date
      = (now() at time zone 'Asia/Kolkata')::date;
$$;

-- Creates the order and its line items atomically. All monetary values are
-- computed by the server before the RPC is called.
create or replace function public.create_order(
  p_cafe_id uuid,
  p_table_id uuid,
  p_customer_name text,
  p_customer_note text,
  p_subtotal numeric,
  p_tax_amount numeric,
  p_total numeric,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_order_number integer;
  v_item jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 50 then
    raise exception 'Invalid order items';
  end if;

  if not exists (
    select 1 from public.cafe_tables t
    where t.id = p_table_id and t.cafe_id = p_cafe_id and t.is_active
  ) then
    raise exception 'Invalid table';
  end if;

  -- Serialise order-number allocation for this cafe.
  perform pg_advisory_xact_lock(hashtext(p_cafe_id::text));

  -- Enforce the per-table rate limit atomically. The API checks this too,
  -- but concurrent requests must not be able to slip past that check.
  if (
    select count(*)
    from public.orders o
    where o.table_id = p_table_id
      and o.created_at >= now() - interval '1 minute'
  ) >= 5 then
    raise exception 'RATE_LIMIT';
  end if;

  v_order_number := public.next_order_number(p_cafe_id);

  insert into public.orders (
    cafe_id, table_id, order_number, status, customer_name, customer_note,
    subtotal, tax_amount, total
  ) values (
    p_cafe_id, p_table_id, v_order_number, 'new',
    nullif(btrim(coalesce(p_customer_name, '')), ''),
    nullif(btrim(coalesce(p_customer_note, '')), ''),
    p_subtotal, p_tax_amount, p_total
  )
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    if (v_item ->> 'quantity')::integer < 1
       or (v_item ->> 'quantity')::integer > 20 then
      raise exception 'Invalid item quantity';
    end if;

    insert into public.order_items (
      order_id, menu_item_id, item_name, unit_price, quantity, line_total
    ) values (
      v_order.id,
      (v_item ->> 'menu_item_id')::uuid,
      v_item ->> 'item_name',
      (v_item ->> 'unit_price')::numeric,
      (v_item ->> 'quantity')::integer,
      (v_item ->> 'line_total')::numeric
    );
  end loop;

  return jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'public_token', v_order.public_token
  );
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.cafes enable row level security;
alter table public.cafe_members enable row level security;
alter table public.cafe_tables enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- cafes: members read, owner updates profile fields.
drop policy if exists "cafes_select_members" on public.cafes;
create policy "cafes_select_members" on public.cafes
  for select to authenticated
  using (public.is_cafe_member(id));

drop policy if exists "cafes_update_owner" on public.cafes;
create policy "cafes_update_owner" on public.cafes
  for update to authenticated
  using (public.is_cafe_owner(id))
  with check (public.is_cafe_owner(id));

-- cafe_members: users see their own row; owners manage their cafe.
drop policy if exists "cafe_members_select" on public.cafe_members;
create policy "cafe_members_select" on public.cafe_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_cafe_owner(cafe_id));

drop policy if exists "cafe_members_insert_owner" on public.cafe_members;
create policy "cafe_members_insert_owner" on public.cafe_members
  for insert to authenticated
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "cafe_members_update_owner" on public.cafe_members;
create policy "cafe_members_update_owner" on public.cafe_members
  for update to authenticated
  using (public.is_cafe_owner(cafe_id))
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "cafe_members_delete_owner" on public.cafe_members;
create policy "cafe_members_delete_owner" on public.cafe_members
  for delete to authenticated
  using (public.is_cafe_owner(cafe_id));

-- Cafe-scoped tables: members read, owners write.
drop policy if exists "cafe_tables_select_members" on public.cafe_tables;
create policy "cafe_tables_select_members" on public.cafe_tables
  for select to authenticated
  using (public.is_cafe_member(cafe_id));

drop policy if exists "cafe_tables_insert_owner" on public.cafe_tables;
create policy "cafe_tables_insert_owner" on public.cafe_tables
  for insert to authenticated
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "cafe_tables_update_owner" on public.cafe_tables;
create policy "cafe_tables_update_owner" on public.cafe_tables
  for update to authenticated
  using (public.is_cafe_owner(cafe_id))
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "cafe_tables_delete_owner" on public.cafe_tables;
create policy "cafe_tables_delete_owner" on public.cafe_tables
  for delete to authenticated
  using (public.is_cafe_owner(cafe_id));

drop policy if exists "categories_select_members" on public.categories;
create policy "categories_select_members" on public.categories
  for select to authenticated
  using (public.is_cafe_member(cafe_id));

drop policy if exists "categories_insert_owner" on public.categories;
create policy "categories_insert_owner" on public.categories
  for insert to authenticated
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "categories_update_owner" on public.categories;
create policy "categories_update_owner" on public.categories
  for update to authenticated
  using (public.is_cafe_owner(cafe_id))
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "categories_delete_owner" on public.categories;
create policy "categories_delete_owner" on public.categories
  for delete to authenticated
  using (public.is_cafe_owner(cafe_id));

drop policy if exists "menu_items_select_members" on public.menu_items;
create policy "menu_items_select_members" on public.menu_items
  for select to authenticated
  using (public.is_cafe_member(cafe_id));

drop policy if exists "menu_items_insert_owner" on public.menu_items;
create policy "menu_items_insert_owner" on public.menu_items
  for insert to authenticated
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "menu_items_update_owner" on public.menu_items;
create policy "menu_items_update_owner" on public.menu_items
  for update to authenticated
  using (public.is_cafe_owner(cafe_id))
  with check (public.is_cafe_owner(cafe_id));

drop policy if exists "menu_items_delete_owner" on public.menu_items;
create policy "menu_items_delete_owner" on public.menu_items
  for delete to authenticated
  using (public.is_cafe_owner(cafe_id));

-- orders: members read and update status only.
drop policy if exists "orders_select_members" on public.orders;
create policy "orders_select_members" on public.orders
  for select to authenticated
  using (public.is_cafe_member(cafe_id));

drop policy if exists "orders_update_members" on public.orders;
create policy "orders_update_members" on public.orders
  for update to authenticated
  using (public.is_cafe_member(cafe_id))
  with check (public.is_cafe_member(cafe_id));

drop policy if exists "order_items_select_members" on public.order_items;
create policy "order_items_select_members" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and public.is_cafe_member(o.cafe_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Privileges (RLS still applies; anon gets no direct table access)
-- ---------------------------------------------------------------------------

revoke all on public.cafes, public.cafe_members, public.cafe_tables,
  public.categories, public.menu_items, public.orders, public.order_items
  from anon;

grant select, insert, update, delete on public.cafes,
  public.cafe_members, public.cafe_tables, public.categories,
  public.menu_items, public.orders, public.order_items
  to authenticated;

-- Owners may only edit profile fields, not subscription/billing fields.
revoke update on public.cafes from authenticated;
grant update (name, logo_url, address, phone, currency, tax_percent,
  is_accepting_orders) on public.cafes to authenticated;

-- Staff may only move an order's status.
revoke update on public.orders from authenticated;
grant update (status, updated_at) on public.orders to authenticated;

revoke all on function public.create_order(
  uuid, uuid, text, text, numeric, numeric, numeric, jsonb
) from public, anon, authenticated;
grant execute on function public.create_order(
  uuid, uuid, text, text, numeric, numeric, numeric, jsonb
) to service_role;

revoke all on function public.next_order_number(uuid) from public, anon, authenticated;
grant execute on function public.next_order_number(uuid) to service_role;

grant execute on function public.is_cafe_member(uuid) to authenticated;
grant execute on function public.is_cafe_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  alter publication supabase_realtime add table public.orders;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'menu-images',
  'menu-images',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create or replace function public.is_storage_folder_owner(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  folder text;
begin
  folder := (storage.foldername(object_name))[1];
  if folder is null or folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.is_cafe_owner(folder::uuid);
end;
$$;

grant execute on function public.is_storage_folder_owner(text) to authenticated;

drop policy if exists "menu_images_public_read" on storage.objects;
create policy "menu_images_public_read" on storage.objects
  for select using (bucket_id = 'menu-images');

drop policy if exists "menu_images_owner_insert" on storage.objects;
create policy "menu_images_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'menu-images'
    and public.is_storage_folder_owner(name)
  );

drop policy if exists "menu_images_owner_update" on storage.objects;
create policy "menu_images_owner_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_storage_folder_owner(name)
  )
  with check (
    bucket_id = 'menu-images'
    and public.is_storage_folder_owner(name)
  );

drop policy if exists "menu_images_owner_delete" on storage.objects;
create policy "menu_images_owner_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_storage_folder_owner(name)
  );
