-- Kitchen order status updates.
-- Direct UPDATEs from the kitchen role fail once the new status leaves the
-- active set, because the updated row is no longer visible under the kitchen
-- SELECT policy. Keep the transition in a security-definer RPC that validates
-- the caller and the current status instead.

begin;

create or replace function public.update_order_status(
  p_order_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_role text;
begin
  if p_status not in ('new', 'preparing', 'ready', 'served', 'cancelled') then
    raise exception 'INVALID_STATUS';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if v_order.id is null then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  v_role := public.cafe_role(v_order.cafe_id);

  if v_role is null then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_role = 'kitchen' then
    if v_order.status not in ('new', 'preparing', 'ready')
       or p_status not in ('preparing', 'ready', 'served', 'cancelled') then
      raise exception 'NOT_ALLOWED';
    end if;
  end if;

  update public.orders
  set status = p_status
  where id = p_order_id;
end;
$$;

revoke all on function public.update_order_status(uuid, text)
  from public, anon, authenticated;
grant execute on function public.update_order_status(uuid, text)
  to authenticated;

notify pgrst, 'reload schema';

commit;
