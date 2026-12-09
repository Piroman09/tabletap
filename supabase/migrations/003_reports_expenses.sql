-- Owner reports analytics and manual expenses.
-- Additive migration: no backfill, no realtime publication for expenses.

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes (id) on delete cascade,
  category text not null
    check (category in (
      'ingredients', 'supplies', 'salaries', 'rent',
      'utilities', 'marketing', 'other'
    )),
  amount numeric(10, 2) not null
    check (amount > 0 and amount <= 10000000),
  spent_on date not null,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid references auth.users (id) on delete set null
    default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expenses_cafe_spent_idx
  on public.expenses (cafe_id, spent_on desc, created_at desc);

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

alter table public.expenses enable row level security;

drop policy if exists "expenses_owner_all" on public.expenses;
create policy "expenses_owner_all" on public.expenses
  for all to authenticated
  using (public.is_cafe_owner(cafe_id))
  with check (public.is_cafe_owner(cafe_id));

revoke all on public.expenses from anon, authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant all on public.expenses to service_role;

create or replace function public.cafe_report(
  p_cafe_id uuid,
  p_from date,
  p_to date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer;
  v_from timestamptz;
  v_to timestamptz;
begin
  if p_from is null or p_to is null then
    raise exception 'INVALID_RANGE';
  end if;

  v_days := (p_to - p_from) + 1;
  if v_days < 1 or v_days > 366 then
    raise exception 'INVALID_RANGE';
  end if;

  if not public.is_cafe_owner(p_cafe_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  v_from := p_from::timestamp at time zone 'Asia/Kolkata';
  v_to := (p_to + 1)::timestamp at time zone 'Asia/Kolkata';

  return (
    with
      sale_orders as (
        select
          o.id,
          o.table_id,
          o.subtotal,
          o.tax_amount,
          o.total,
          (o.created_at at time zone 'Asia/Kolkata')::date as sale_date,
          extract(hour from (o.created_at at time zone 'Asia/Kolkata'))::int
            as sale_hour
        from public.orders o
        where o.cafe_id = p_cafe_id
          and o.status <> 'cancelled'
          and o.created_at >= v_from
          and o.created_at < v_to
      ),
      order_totals as (
        select
          coalesce(sum(total), 0) as sales,
          coalesce(sum(subtotal), 0) as net_sales,
          coalesce(sum(tax_amount), 0) as tax,
          count(*) as order_count
        from sale_orders
      ),
      expense_totals as (
        select
          coalesce(sum(amount), 0) as expenses,
          count(*) as expense_count
        from public.expenses
        where cafe_id = p_cafe_id
          and spent_on between p_from and p_to
      ),
      daily_dates as (
        select generate_series(p_from, p_to, interval '1 day')::date as day
      ),
      daily_sales as (
        select
          sale_date,
          count(*) as orders,
          sum(total) as sales,
          sum(subtotal) as net_sales
        from sale_orders
        group by sale_date
      ),
      daily_expenses as (
        select spent_on, sum(amount) as expenses
        from public.expenses
        where cafe_id = p_cafe_id
          and spent_on between p_from and p_to
        group by spent_on
      ),
      daily as (
        select
          d.day,
          coalesce(s.orders, 0) as orders,
          coalesce(s.sales, 0) as sales,
          coalesce(s.net_sales, 0) as net_sales,
          coalesce(e.expenses, 0) as expenses
        from daily_dates d
        left join daily_sales s on s.sale_date = d.day
        left join daily_expenses e on e.spent_on = d.day
      ),
      top_items as (
        select
          oi.item_name as name,
          sum(oi.quantity)::int as quantity,
          sum(oi.line_total) as revenue
        from public.order_items oi
        join sale_orders o on o.id = oi.order_id
        group by oi.item_name
        order by revenue desc, name asc
        limit 10
      ),
      hours as (
        select
          h.hour,
          count(o.id) as orders,
          coalesce(sum(o.total), 0) as sales
        from generate_series(0, 23) as h(hour)
        left join sale_orders o on o.sale_hour = h.hour
        group by h.hour
        order by h.hour
      ),
      table_totals as (
        select
          coalesce(t.label, 'No table') as label,
          count(*) as orders,
          sum(o.total) as sales
        from sale_orders o
        left join public.cafe_tables t on t.id = o.table_id
        group by coalesce(t.label, 'No table')
        order by sales desc, label asc
        limit 20
      ),
      category_totals as (
        select category, sum(amount) as total
        from public.expenses
        where cafe_id = p_cafe_id
          and spent_on between p_from and p_to
        group by category
        order by total desc, category asc
      )
    select jsonb_build_object(
      'summary', jsonb_build_object(
        'sales', round(ot.sales, 2),
        'netSales', round(ot.net_sales, 2),
        'tax', round(ot.tax, 2),
        'orders', ot.order_count,
        'average', case
          when ot.order_count = 0 then 0
          else round(ot.sales / ot.order_count, 2)
        end,
        'expenses', round(et.expenses, 2),
        'expenseCount', et.expense_count,
        'profit', round(ot.net_sales - et.expenses, 2)
      ),
      'daily', coalesce((
        select jsonb_agg(jsonb_build_object(
          'date', day::text,
          'orders', orders,
          'sales', round(sales, 2),
          'netSales', round(net_sales, 2),
          'expenses', round(expenses, 2),
          'profit', round(net_sales - expenses, 2)
        ) order by day)
        from daily
      ), '[]'::jsonb),
      'topItems', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', name,
          'quantity', quantity,
          'revenue', round(revenue, 2)
        ) order by revenue desc, name asc)
        from top_items
      ), '[]'::jsonb),
      'hours', coalesce((
        select jsonb_agg(jsonb_build_object(
          'hour', hour,
          'orders', orders,
          'sales', round(sales, 2)
        ) order by hour)
        from hours
      ), '[]'::jsonb),
      'tables', coalesce((
        select jsonb_agg(jsonb_build_object(
          'label', label,
          'orders', orders,
          'sales', round(sales, 2)
        ) order by sales desc, label asc)
        from table_totals
      ), '[]'::jsonb),
      'expenseCategories', coalesce((
        select jsonb_agg(jsonb_build_object(
          'category', category,
          'total', round(total, 2)
        ) order by total desc, category asc)
        from category_totals
      ), '[]'::jsonb)
    )
    from order_totals ot
    cross join expense_totals et
  );
end;
$$;

revoke all on function public.cafe_report(uuid, date, date)
  from public, anon, authenticated;
grant execute on function public.cafe_report(uuid, date, date)
  to authenticated;

notify pgrst, 'reload schema';
