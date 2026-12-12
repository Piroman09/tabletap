-- Granular staff roles: owner, manager, staff, kitchen.
-- Additive migration: no backfill, no new tables.

begin;

alter table public.cafe_members
  drop constraint if exists cafe_members_role_check,
  add constraint cafe_members_role_check
    check (role in ('owner', 'manager', 'staff', 'kitchen'));

create or replace function public.cafe_role(cafe uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select m.role
  from public.cafe_members m
  where m.cafe_id = cafe
    and m.user_id = auth.uid()
  limit 1;
$$;

create or replace function public.is_cafe_manager_or_owner(cafe uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.cafe_role(cafe) in ('owner', 'manager'),
    false
  );
$$;

create or replace function public.is_cafe_billing_member(cafe uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.cafe_role(cafe) in ('owner', 'manager', 'staff'),
    false
  );
$$;

create or replace function public.is_storage_folder_manager(object_name text)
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
  if folder is null
     or folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.is_cafe_manager_or_owner(folder::uuid);
end;
$$;

revoke all on function public.cafe_role(uuid) from public, anon;
revoke all on function public.is_cafe_manager_or_owner(uuid) from public, anon;
revoke all on function public.is_cafe_billing_member(uuid) from public, anon;
revoke all on function public.is_storage_folder_manager(text) from public, anon;
grant execute on function public.cafe_role(uuid) to authenticated;
grant execute on function public.is_cafe_manager_or_owner(uuid) to authenticated;
grant execute on function public.is_cafe_billing_member(uuid) to authenticated;
grant execute on function public.is_storage_folder_manager(text) to authenticated;

-- Tables, categories, and menu items: members read; managers write.
drop policy if exists "cafe_tables_insert_owner" on public.cafe_tables;
drop policy if exists "cafe_tables_update_owner" on public.cafe_tables;
drop policy if exists "cafe_tables_delete_owner" on public.cafe_tables;
create policy "cafe_tables_insert_manager" on public.cafe_tables
  for insert to authenticated
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "cafe_tables_update_manager" on public.cafe_tables
  for update to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id))
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "cafe_tables_delete_manager" on public.cafe_tables
  for delete to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id));

drop policy if exists "categories_insert_owner" on public.categories;
drop policy if exists "categories_update_owner" on public.categories;
drop policy if exists "categories_delete_owner" on public.categories;
create policy "categories_insert_manager" on public.categories
  for insert to authenticated
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "categories_update_manager" on public.categories
  for update to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id))
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "categories_delete_manager" on public.categories
  for delete to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id));

drop policy if exists "menu_items_insert_owner" on public.menu_items;
drop policy if exists "menu_items_update_owner" on public.menu_items;
drop policy if exists "menu_items_delete_owner" on public.menu_items;
create policy "menu_items_insert_manager" on public.menu_items
  for insert to authenticated
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "menu_items_update_manager" on public.menu_items
  for update to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id))
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "menu_items_delete_manager" on public.menu_items
  for delete to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id));

drop policy if exists "menu_images_owner_insert" on storage.objects;
drop policy if exists "menu_images_owner_update" on storage.objects;
drop policy if exists "menu_images_owner_delete" on storage.objects;
create policy "menu_images_manager_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  );
create policy "menu_images_manager_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  )
  with check (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  );
create policy "menu_images_manager_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  );

-- Kitchen may read only active orders and active order items.
drop policy if exists "orders_select_members" on public.orders;
create policy "orders_select_members" on public.orders
  for select to authenticated
  using (
    public.is_cafe_member(cafe_id)
    and (
      public.cafe_role(cafe_id) <> 'kitchen'
      or status in ('new', 'preparing', 'ready')
    )
  );

drop policy if exists "orders_update_members" on public.orders;
create policy "orders_update_members" on public.orders
  for update to authenticated
  using (
    public.is_cafe_member(cafe_id)
    and (
      public.cafe_role(cafe_id) <> 'kitchen'
      or status in ('new', 'preparing', 'ready')
    )
  )
  with check (public.is_cafe_member(cafe_id));

drop policy if exists "order_items_select_members" on public.order_items;
create policy "order_items_select_members" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_id
        and public.is_cafe_member(o.cafe_id)
        and (
          public.cafe_role(o.cafe_id) <> 'kitchen'
          or o.status in ('new', 'preparing', 'ready')
        )
    )
  );

drop policy if exists "table_sessions_select_members" on public.table_sessions;
create policy "table_sessions_select_members" on public.table_sessions
  for select to authenticated
  using (public.is_cafe_billing_member(cafe_id));

drop policy if exists "service_requests_select_members" on public.service_requests;
create policy "service_requests_select_members" on public.service_requests
  for select to authenticated
  using (public.is_cafe_billing_member(cafe_id));

-- ---------------------------------------------------------------------------
-- Billing RPCs: copied from 002, with billing-role checks.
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

  if not public.is_cafe_billing_member(v_session.cafe_id) then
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

  if not public.is_cafe_billing_member(v_session.cafe_id) then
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

  if not public.is_cafe_billing_member(v_request.cafe_id) then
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

  if not public.is_cafe_billing_member(v_request.cafe_id) then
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

notify pgrst, 'reload schema';

commit;
