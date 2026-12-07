-- Table sessions, shared table bills, and service requests.
-- Additive migration: existing orders are not backfilled.

-- ---------------------------------------------------------------------------
-- Tables and indexes
-- ---------------------------------------------------------------------------

create table if not exists public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  table_id uuid not null references public.cafe_tables (id) on delete cascade,
  opened_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists table_sessions_one_open_per_table
  on public.table_sessions (table_id)
  where closed_at is null;

create index if not exists table_sessions_cafe_open_idx
  on public.table_sessions (cafe_id, opened_at desc)
  where closed_at is null;

create index if not exists table_sessions_table_idx
  on public.table_sessions (table_id);

alter table public.orders
  add column if not exists session_id uuid
  references public.table_sessions (id) on delete set null;

create index if not exists orders_session_idx
  on public.orders (session_id);

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  table_id uuid not null references public.cafe_tables (id) on delete cascade,
  session_id uuid references public.table_sessions (id) on delete set null,
  type text not null check (type in ('waiter', 'bill')),
  status text not null default 'open'
    check (status in ('open', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);

create unique index if not exists service_requests_one_active_per_type
  on public.service_requests (table_id, type)
  where status in ('open', 'acknowledged');

create index if not exists service_requests_cafe_active_idx
  on public.service_requests (cafe_id, created_at desc)
  where status in ('open', 'acknowledged');

create index if not exists service_requests_table_created_idx
  on public.service_requests (table_id, created_at desc);

-- Realtime UPDATE/DELETE authorization needs cafe_id in the old row. The
-- default replica identity only includes the primary key, so RLS checks and
-- filtered subscriptions cannot evaluate the cafe column.
alter table public.table_sessions replica identity full;
alter table public.service_requests replica identity full;
alter table public.orders replica identity full;

-- ---------------------------------------------------------------------------
-- Session close trigger
-- ---------------------------------------------------------------------------

create or replace function public.resolve_table_session_requests()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.service_requests
  set status = 'resolved',
      resolved_at = coalesce(resolved_at, now()),
      resolved_by = coalesce(resolved_by, new.closed_by)
  where table_id = new.table_id
    and status in ('open', 'acknowledged');

  return new;
end;
$$;

revoke all on function public.resolve_table_session_requests()
  from public, anon, authenticated;

drop trigger if exists table_sessions_resolve_requests on public.table_sessions;
create trigger table_sessions_resolve_requests
  after update of closed_at on public.table_sessions
  for each row
  when (old.closed_at is null and new.closed_at is not null)
  execute function public.resolve_table_session_requests();

-- ---------------------------------------------------------------------------
-- Session-aware order creation
-- ---------------------------------------------------------------------------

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
  v_session public.table_sessions;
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

  -- Serialise session creation/closing for this table.
  perform pg_advisory_xact_lock(
    hashtext('table-session'),
    hashtext(p_table_id::text)
  );

  select *
  into v_session
  from public.table_sessions
  where table_id = p_table_id
    and closed_at is null
  order by opened_at desc
  limit 1
  for update;

  if v_session.id is null then
    insert into public.table_sessions (cafe_id, table_id)
    values (p_cafe_id, p_table_id)
    returning * into v_session;
  elsif v_session.last_activity_at <= now() - interval '6 hours' then
    if exists (
      select 1 from public.orders o
      where o.session_id = v_session.id
        and o.status in ('new', 'preparing', 'ready')
    ) then
      raise exception 'TABLE_NEEDS_ATTENTION';
    end if;

    update public.table_sessions
    set closed_at = now()
    where id = v_session.id;

    insert into public.table_sessions (cafe_id, table_id)
    values (p_cafe_id, p_table_id)
    returning * into v_session;
  else
    update public.table_sessions
    set last_activity_at = now()
    where id = v_session.id;
  end if;

  -- The advisory lock should make this impossible, but keep the guard so a
  -- direct close cannot let the order land in a closed session.
  if v_session.closed_at is not null then
    insert into public.table_sessions (cafe_id, table_id)
    values (p_cafe_id, p_table_id)
    returning * into v_session;
  end if;

  v_order_number := public.next_order_number(p_cafe_id);

  insert into public.orders (
    cafe_id, table_id, session_id, order_number, status, customer_name,
    customer_note, subtotal, tax_amount, total
  ) values (
    p_cafe_id, p_table_id, v_session.id, v_order_number, 'new',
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
    'public_token', v_order.public_token,
    'session_id', v_session.id
  );
end;
$$;

revoke all on function public.create_order(
  uuid, uuid, text, text, numeric, numeric, numeric, jsonb
) from public, anon, authenticated;
grant execute on function public.create_order(
  uuid, uuid, text, text, numeric, numeric, numeric, jsonb
) to service_role;

-- ---------------------------------------------------------------------------
-- Staff close
-- ---------------------------------------------------------------------------

create or replace function public.close_table_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.table_sessions;
  v_table_id uuid;
begin
  select *
  into v_session
  from public.table_sessions
  where id = p_session_id;

  if v_session.id is null then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  if not public.is_cafe_member(v_session.cafe_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  v_table_id := v_session.table_id;
  perform pg_advisory_xact_lock(
    hashtext('table-session'),
    hashtext(v_table_id::text)
  );

  select *
  into v_session
  from public.table_sessions
  where id = p_session_id
  for update;

  if v_session.id is null then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  if not public.is_cafe_member(v_session.cafe_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_session.closed_at is not null then
    return;
  end if;

  if exists (
    select 1
    from public.orders o
    where o.session_id = p_session_id
      and o.status in ('new', 'preparing', 'ready')
  ) then
    raise exception 'ACTIVE_ORDERS';
  end if;

  update public.table_sessions
  set closed_at = now(),
      closed_by = auth.uid()
  where id = p_session_id;
end;
$$;

revoke all on function public.close_table_session(uuid)
  from public, anon, authenticated;
grant execute on function public.close_table_session(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Stale-session cleanup (service role)
-- ---------------------------------------------------------------------------

create or replace function public.close_stale_table_sessions(p_cafe_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_session public.table_sessions;
begin
  for v_row in
    select id, table_id
    from public.table_sessions
    where cafe_id = p_cafe_id
      and closed_at is null
      and last_activity_at <= now() - interval '6 hours'
  loop
    perform pg_advisory_xact_lock(
      hashtext('table-session'),
      hashtext(v_row.table_id::text)
    );

    select *
    into v_session
    from public.table_sessions
    where id = v_row.id
    for update;

    if v_session.id is not null
       and v_session.closed_at is null
       and v_session.last_activity_at <= now() - interval '6 hours'
       and not exists (
         select 1
         from public.orders o
         where o.session_id = v_session.id
           and o.status in ('new', 'preparing', 'ready')
       ) then
      update public.table_sessions
      set closed_at = v_session.last_activity_at + interval '6 hours'
      where id = v_session.id;
    end if;
  end loop;
end;
$$;

revoke all on function public.close_stale_table_sessions(uuid)
  from public, anon, authenticated;
grant execute on function public.close_stale_table_sessions(uuid)
  to service_role;

-- ---------------------------------------------------------------------------
-- Atomic public service requests (service role)
-- ---------------------------------------------------------------------------

create or replace function public.create_service_request(
  p_qr_token text,
  p_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_table public.cafe_tables;
  v_cafe public.cafes;
  v_session public.table_sessions;
  v_session_id uuid;
  v_active_orders integer := 0;
  v_existing public.service_requests;
  v_last_resolved timestamptz;
  v_count integer;
  v_request public.service_requests;
begin
  if p_type not in ('waiter', 'bill') then
    raise exception 'INVALID_TYPE';
  end if;

  select *
  into v_table
  from public.cafe_tables
  where qr_token = p_qr_token
    and is_active = true;

  if v_table.id is null then
    raise exception 'TABLE_NOT_FOUND';
  end if;

  select *
  into v_cafe
  from public.cafes
  where id = v_table.cafe_id
    and is_active = true;

  if v_cafe.id is null then
    raise exception 'CAFE_INACTIVE';
  end if;

  perform pg_advisory_xact_lock(
    hashtext('table-session'),
    hashtext(v_table.id::text)
  );

  select *
  into v_session
  from public.table_sessions
  where table_id = v_table.id
    and closed_at is null
  order by opened_at desc
  limit 1
  for update;

  if v_session.id is not null then
    v_session_id := v_session.id;

    if v_session.last_activity_at <= now() - interval '6 hours' then
      select count(*)
      into v_active_orders
      from public.orders o
      where o.session_id = v_session.id
        and o.status in ('new', 'preparing', 'ready');

      if v_active_orders = 0 then
        update public.table_sessions
        set closed_at = v_session.last_activity_at + interval '6 hours'
        where id = v_session.id;

        v_session_id := null;
      else
        -- Stale with active orders: blocked table, waiter call only.
        v_session_id := null;
      end if;
    end if;
  end if;

  if p_type = 'bill' and v_session_id is null then
    -- Return a structured error instead of raising: the stale cleanup above
    -- may have just closed a session, and an exception would roll that close
    -- back. The API maps this to 409.
    return jsonb_build_object('error', 'NO_OPEN_BILL');
  end if;

  select *
  into v_existing
  from public.service_requests
  where table_id = v_table.id
    and type = p_type
    and status in ('open', 'acknowledged')
  order by created_at desc
  limit 1;

  if v_existing.id is not null then
    return jsonb_build_object(
      'request', to_jsonb(v_existing),
      'already_open', true
    );
  end if;

  select resolved_at
  into v_last_resolved
  from public.service_requests
  where table_id = v_table.id
    and type = p_type
    and status = 'resolved'
    and resolved_at is not null
  order by resolved_at desc
  limit 1;

  if v_last_resolved is not null
     and v_last_resolved > now() - interval '60 seconds' then
    raise exception 'COOLDOWN';
  end if;

  select count(*)
  into v_count
  from public.service_requests
  where table_id = v_table.id
    and created_at > now() - interval '10 minutes';

  if v_count >= 10 then
    raise exception 'TOO_MANY';
  end if;

  insert into public.service_requests (
    cafe_id, table_id, session_id, type, status
  ) values (
    v_table.cafe_id, v_table.id, v_session_id, p_type, 'open'
  )
  returning * into v_request;

  if v_session_id is not null then
    update public.table_sessions
    set last_activity_at = now()
    where id = v_session_id;
  end if;

  return jsonb_build_object(
    'request', to_jsonb(v_request),
    'already_open', false
  );
exception
  when unique_violation then
    select *
    into v_existing
    from public.service_requests
    where table_id = v_table.id
      and type = p_type
      and status in ('open', 'acknowledged')
    order by created_at desc
    limit 1;

    if v_existing.id is not null then
      return jsonb_build_object(
        'request', to_jsonb(v_existing),
        'already_open', true
      );
    end if;

    raise;
end;
$$;

revoke all on function public.create_service_request(text, text)
  from public, anon, authenticated;
grant execute on function public.create_service_request(text, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- Staff request handling
-- ---------------------------------------------------------------------------

create or replace function public.acknowledge_service_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.service_requests;
begin
  select *
  into v_request
  from public.service_requests
  where id = p_request_id;

  if v_request.id is null then
    raise exception 'REQUEST_NOT_FOUND';
  end if;

  if not public.is_cafe_member(v_request.cafe_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  update public.service_requests
  set status = 'acknowledged',
      acknowledged_at = coalesce(acknowledged_at, now())
  where id = p_request_id
    and status = 'open';
end;
$$;

revoke all on function public.acknowledge_service_request(uuid)
  from public, anon, authenticated;
grant execute on function public.acknowledge_service_request(uuid)
  to authenticated;

create or replace function public.resolve_service_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.service_requests;
begin
  select *
  into v_request
  from public.service_requests
  where id = p_request_id;

  if v_request.id is null then
    raise exception 'REQUEST_NOT_FOUND';
  end if;

  if not public.is_cafe_member(v_request.cafe_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  update public.service_requests
  set status = 'resolved',
      resolved_at = coalesce(resolved_at, now()),
      resolved_by = auth.uid()
  where id = p_request_id
    and status in ('open', 'acknowledged');
end;
$$;

revoke all on function public.resolve_service_request(uuid)
  from public, anon, authenticated;
grant execute on function public.resolve_service_request(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------

alter table public.table_sessions enable row level security;
alter table public.service_requests enable row level security;

drop policy if exists "table_sessions_select_members" on public.table_sessions;
create policy "table_sessions_select_members" on public.table_sessions
  for select to authenticated
  using (public.is_cafe_member(cafe_id));

drop policy if exists "service_requests_select_members" on public.service_requests;
create policy "service_requests_select_members" on public.service_requests
  for select to authenticated
  using (public.is_cafe_member(cafe_id));

revoke all on public.table_sessions, public.service_requests from anon;
revoke all on public.table_sessions, public.service_requests from authenticated;
grant select on public.table_sessions, public.service_requests to authenticated;
grant all on public.table_sessions, public.service_requests to service_role;

-- Realtime's internal role needs SELECT to read change rows from the
-- replication stream for postgres_changes.
grant select on public.orders, public.table_sessions, public.service_requests
  to supabase_realtime_admin;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'table_sessions'
  ) then
    alter publication supabase_realtime add table public.table_sessions;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'service_requests'
  ) then
    alter publication supabase_realtime add table public.service_requests;
  end if;
exception
  when undefined_object then null;
end;
$$;

notify pgrst, 'reload schema';
