# Reports, analytics, and expenses design

Date: 2026-12-08
Status: approved 2026-12-08
Slice: 3

## Intent

Give a cafe owner one place to answer two questions for a chosen period:

1. Did I make money?
2. Where is my money coming from?

The owner can see sales, logged expenses, profit, and the patterns behind
them (day, item, hour, and table), and can keep a simple manual expense
ledger without leaving the dashboard.

This is an additive slice. Ordering, table sessions, bills, plan expiry,
the existing dashboard, order history, admin, print, and light/dark behavior
must keep working unchanged.

## Current state

- `/dashboard` shows today-only orders, sales, average order, and top items.
- `/dashboard/orders/history` shows up to 200 orders for an IST date range,
  with sales totals and average order. It is owner-only.
- There is no expense data, no profit calculation, and no range analytics.
- Owner navigation includes Dashboard, Live orders, Bills, Order history,
  Menu, Tables, Staff, and Settings. Staff navigation only includes Live
  orders and Bills.
- Financial pages use `requireOwner()`.
- Orders already store the snapshots needed for reporting: `subtotal`,
  `tax_amount`, `total`, status, table, creation time, and line items with
  `item_name`, `quantity`, and `line_total`.
- `lib/format.ts` has IST date helpers, `formatCurrency`, and `roundMoney`.
- No chart library is installed. The app uses Tailwind CSS, small Radix
  primitives, and inline progress bars. This slice adds Recharts for the
  interactive report charts only.

## Goals

- One owner-only Reports area with two tabs: Overview and Expenses.
- One shared date range across both tabs, defaulting to the last 30 days in
  IST. Preset ranges are not required.
- Overview answers "did I make money?" and "where is it coming from?" with:
  - gross sales, logged expenses, profit before tax, order count, average order
  - an interactive sales-versus-expenses trend
  - an interactive top-items chart
  - an interactive busy-hours chart
  - table performance
- Charts support tooltips on hover/tap, highlighted hover states, and
  show/hide toggles for the sales and expense series. Exact figures remain
  available in an accessible text table.
- Expenses tab supports creating, editing, and deleting manual expenses with
  date, category, amount, and optional note.
- Expense totals and profit stay consistent with the overview even when the
  visible expense list is capped.
- Profit is calculated from sales before tax minus logged expenses. Gross
  sales and tax collected are shown separately so the owner can see why the
  figures differ.
- Owner-only access at the page, database, and RPC level. Staff must not see
  the Reports navigation item or be able to read expenses.
- Responsive, light/dark-compatible layout. Recharts is loaded only on the
  Reports route, not across the rest of the dashboard.

## Non-goals

- Payment collection, settlement, Razorpay, or manual UPI confirmation
  (slice 2 remains parked).
- Invoices, receipts, tax filing, GST reports, payroll, inventory, or
  automatic cost-of-goods calculation.
- Recurring expenses, vendor management, attachments, or expense approval
  workflows.
- Custom expense categories.
- Staff access to reports or expenses.
- Editing orders, changing historical order totals, or backfilling expenses.
- CSV/PDF export, scheduled reports, or email summaries.
- Chart interactions beyond tooltips and series toggles: click-to-filter,
  brushing/zooming, period comparison, chart export, and saved chart views.
- Replacing or changing the existing dashboard and order history pages.
- Accounting-grade profit. This is a simple operating view, not a ledger for
  filing taxes.

## Anti-goals

- Do not create a second source of truth for sales. Reports read the existing
  order tables.
- Do not silently truncate report totals. If the expense list is capped, say
  so and keep totals complete.
- Do not let staff discover financial data through a direct RPC or table read.
- Do not let Recharts leak into the rest of the dashboard or fetch data on
  the client. Chart components receive already-aggregated server data.
- Do not let chart interactivity replace the accessible text alternative.
- Do not ship a chart without a readable empty state and a stable height
  while loading.

## Constraints

- Next.js 14 App Router with server components; Supabase Postgres with RLS.
- Existing visual language: `rounded-xl border bg-card`, muted labels,
  `font-display` for headings, existing `Button`, `Input`, `Dialog`,
  `ConfirmButton`, and toast patterns.
- Dates are displayed and grouped in IST (`Asia/Kolkata`).
- Cafe currency comes from `cafes.currency`; amounts use existing
  `formatCurrency`.
- The report page must remain usable with a 366-day range and on a 390 px
  viewport. The trend chart adapts its buckets instead of drawing 366
  unreadable bars.
- Recharts `^3.11.3` supports React 18. Add it as a dependency; the charts are
  client components inside the Reports route.
- Migration 003 is additive and must be safe to apply after migration 002.
- No remote git is configured; work stays in the existing checkout.

## Approaches considered

### Packaging

1. **One `/dashboard/reports` hub with Overview and Expenses tabs (chosen).**
   One navigation item, one date range, one set of summary numbers. The
   selected range survives switching tabs. Less duplication than two pages.
2. **Two separate pages** (`/dashboard/reports` and `/dashboard/expenses`).
   Clear separation, but two ranges, two navigation items, and a higher
   chance that sales and expense figures disagree.
3. **Extend the existing dashboard and order history.** Lowest new surface,
   but mixes today's operational view, historical orders, and expense
   management. The dashboard would become crowded and the history filter
   would need unrelated expense UI.

### Report data

1. **SQL aggregate RPC plus an expense-list query (chosen).** One RPC returns
   the summary, daily series, top items, hours, tables, and expense category
   totals. The expense tab separately queries the visible ledger rows. This
   avoids fetching an unbounded number of orders and line items into the app,
   keeps IST grouping consistent, and keeps totals complete even if the
   visible list is capped.
2. **Fetch raw orders and order items in TypeScript and aggregate in the
   page.** Simpler SQL, but potentially large payloads, Supabase row limits,
   and totals that can silently truncate. Rejected.

### Charts

Interactive charts are a confirmed requirement, so plain CSS/SVG progress
bars are no longer enough. The options considered were:

1. **Recharts (chosen).** Declarative React components, responsive
   containers, custom tooltips, accessible layers, and straightforward
   light/dark theming. It adds a client-side dependency, but keeps chart code
   small and React-native. Version `^3.11.3` supports React 18.
2. **Chart.js with `react-chartjs-2`.** Mature interaction support, but
   canvas-based charts are less natural to style with the existing React and
   Tailwind primitives, and custom tooltips are more work.
3. **Nivo or visx.** Powerful, but heavier or lower-level than this slice
   needs. More API surface for four basic charts.

The charts stay isolated in `"use client"` components under the Reports route.
The page still does all data fetching and aggregation on the server; the
client only receives small, already-aggregated arrays. Recharts entry
animations are disabled to avoid layout flicker and keep motion quiet.

### Expense categories

Use a fixed set of categories so the database, forms, and charts share one
vocabulary. "Other" plus the note field covers the remainder. The set is:

- Ingredients
- Supplies
- Salaries
- Rent
- Utilities
- Marketing
- Other

## User experience

### Navigation and route

Add an owner-only **Reports** item to `ownerNav` after **Order history**.
Staff navigation does not change. The item links to `/dashboard/reports`.

The route is a single page:

`/dashboard/reports?tab=overview|expenses&from=YYYY-MM-DD&to=YYYY-MM-DD`

- `tab` defaults to `overview`; unknown values fall back to `overview`.
- `from` and `to` default to the last 30 calendar days inclusive in IST:
  today and the 29 days before it.
- Switching tabs preserves `from` and `to`.
- Applying the date form preserves the current tab through a hidden field.
- Reset returns to the current tab with the default 30-day range.
- Page metadata title: "Reports"; `dynamic = "force-dynamic"`.

### Date range behavior

- Reuse the existing `validDateKey` logic; extract it to `lib/format.ts` so the
  history page and Reports share one implementation without changing history
  behavior.
- Invalid format, an impossible date, `from > to`, or a range longer than 366
  calendar days shows an inline warning and no report data. The warning text
  explains the limit. Do not silently clamp.
- The range is inclusive of both dates and uses IST day boundaries.
- Future dates are allowed; they simply produce zero sales unless future
  expenses were logged.
- The expense form permits any valid date, including a date outside the
  current range. If it is outside, the entry is saved but is not visible until
  the range includes it.

### Header and tabs

```text
Reports
Where your money came from, and where it went.

[ From: 2026-11-09 ] [ To: 2026-12-08 ] [ Apply ] [ Reset ]

[ Overview ] [ Expenses ]
```

The active tab is visually distinct and uses `aria-current="page"`. Tabs are
ordinary links, not client-side tab state, so the URL is shareable and the
back button works.

### Overview tab

Summary cards, in this order:

1. **Sales**: gross sales (`sum(orders.total)`), labelled as including tax.
2. **Expenses**: total logged expenses.
3. **Profit before tax**: sales before tax minus expenses. A negative number
   is shown as a loss in the destructive text color, with a text label, not
   color alone.
4. **Orders**: non-cancelled orders.
5. **Average order**: gross sales divided by non-cancelled orders.

Below the cards, one small note:

> Sales include tax. Profit uses sales before tax. Tax collected in this
> period: ₹X.

If tax collected is zero, the tax sentence is omitted.

Sections:

- **Sales vs expenses**: a Recharts `ComposedChart` with bars for daily gross
  sales and a line for daily logged expenses. Hovering or tapping a point
  shows exact sales, expenses, and profit for that bucket. A custom legend
  has clickable **Sales** and **Expenses** toggles that show/hide each series;
  the last visible series cannot be hidden. The tooltip always shows all
  three numbers so hiding a line does not hide the answer.
  - Data is bucketed automatically so the chart stays readable: daily for
    ranges up to 45 days, weekly (Monday start, IST) for 46–180 days, and
    monthly for longer ranges. Each bucket includes zero-value periods.
  - The x-axis labels a sensible subset of buckets. The y-axis uses compact
    currency notation; the tooltip uses exact currency.
  - A `<details>` table below the chart lists every bucket with sales,
    expenses, and profit. All-zero data shows an empty state.
- **Top items**: a horizontal Recharts bar chart of up to 10 items sorted by
  item revenue. Hovering/tapping a bar shows the full item name, quantity,
  and revenue. Long y-axis labels are truncated; the tooltip has the full
  name. A `<details>` table provides exact rows. Empty state when no items
  were sold.
- **Busiest hours**: a vertical Recharts bar chart for all 24 IST hours, with
  x-axis labels at a readable interval (for example every 3 hours). Hovering
  or tapping a bar shows "12–1 PM", orders, and sales. The busiest hour is
  visually emphasized. A `<details>` table lists hours with orders. Empty
  state when there are no orders.
- **Table performance**: up to 10 tables sorted by gross sales, with orders
  and sales. This stays a compact table rather than a chart because table
  labels are long and the row values matter more than the shape. Orders whose
  table was deleted or never set appear as "No table". Empty state when there
  are no orders.

No revenue is inferred from menu prices beyond the order-item snapshots.

### Chart behavior and theming

- Charts are client components with fixed-height wrappers. A small
  fixed-height skeleton renders before mount so `ResponsiveContainer` never
  measures a zero-width server render and the page does not jump.
- Recharts `accessibilityLayer` is enabled on every chart. Each chart also has
  a short `aria-label` summary and the `<details>` text table described above.
- Custom tooltips use the existing card, border, muted-text, and shadow
  styles. Values use the cafe currency.
- Chart colors use an explicit small light/dark palette matching the existing
  green primary and amber expense color. Category colors use a seven-color
  accessible palette. No new global design tokens are required.
- Chart hover/tap on mobile uses the same tooltip; no hover-only information
  is required to understand the chart.
- Charts do not fetch data and do not use Realtime. A page refresh is enough
  to see new expenses or orders.

### Expenses tab

At the top: an **Add expense** button, plus three small summary cards:
expenses total, number of entries, and profit before tax. The profit card uses
the same definition and loss treatment as Overview.

Then:

- **By category**: an interactive Recharts donut of every category with
  spend, sorted by total descending. Hovering or tapping a slice shows the
  category, exact amount, and percentage of period expenses. A visible legend
  lists category, amount, and percentage; the donut is not the only way to
  read the values. A `<details>` table mirrors the figures. Empty state when
  there are no expenses.
- **Expense list**: most recent `spent_on` first, then most recently created
  first. Each row shows date, category, note, amount, and edit/delete actions.
  On narrow screens the row becomes a stacked card rather than a squeezed
  table.
- Empty state: "No expenses in this range" with an Add expense button.
- When the visible list reaches the 500-row display cap, show: "Showing the
  500 most recent entries. Totals above include every entry in this range."
  Totals and category breakdown always come from the aggregate RPC, never
  from the capped list.

### Expense dialog

Add and edit use one dialog, following the existing menu item dialog pattern:

- Date: date input; required; defaults to the selected range end when adding,
  and the existing date when editing.
- Category: select from the fixed list; required.
- Amount: number input with a currency prefix or hint; required; greater than
  zero; at most two decimal places after rounding; maximum 10,000,000.
- Note: optional textarea, maximum 200 characters.
- Save and Cancel. During save the button shows a pending state and cannot be
  submitted twice.
- Validation messages appear inline or as a toast using the existing form
  patterns.
- After success: close the dialog, show a toast, and refresh the page data
  without leaving the tab or range.
- Delete uses the existing confirmation dialog pattern with the expense date
  and amount in the description. After deletion, refresh and show a toast.

### Loading, errors, and empty states

- The page is server-rendered and does not poll or use Realtime.
- If the report RPC fails, log the server error and show an unavailable card
  with the same tone as the bills-unavailable state. Do not crash the
  dashboard.
- If the expense list query fails, show an inline alert in the Expenses tab;
  the aggregate numbers from the RPC can still render if they succeeded.
- If migration 003 has not been applied, the unavailable message points to
  the database migration rather than blaming the user.

## Data model

Add `supabase/migrations/003_reports_expenses.sql`.

### `expenses` table

```sql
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
```

- Reuse `public.set_updated_at()` with a `before update` trigger named
  `expenses_set_updated_at`.
- `spent_on` is a calendar date, not a timestamp. It represents the IST date
  the owner attributes the expense to.
- `amount` is always positive; this table records expenses only.
- Deleting an expense is a hard delete. There is no soft-delete state.

### Expense RLS and grants

- Enable RLS.
- One `for all` policy for authenticated users where
  `public.is_cafe_owner(cafe_id)` is true for both `using` and `with check`.
  This covers select, insert, update, and delete for owners of that cafe.
- Revoke all from `anon` and `authenticated`; grant select, insert, update,
  and delete to `authenticated` so RLS can do its job. Grant all to
  `service_role` for operational use. Staff have no read access.
- Do not add expenses to the Realtime publication.

### `cafe_report` RPC

Signature:

```sql
public.cafe_report(p_cafe_id uuid, p_from date, p_to date)
returns jsonb
```

Properties:

- `security definer`, `set search_path = public`.
- Raises `INVALID_RANGE` when either date is null, `p_from > p_to`, or the
  range exceeds 366 calendar days inclusive.
- Raises `NOT_ALLOWED` unless `public.is_cafe_owner(p_cafe_id)`.
- Revoke execute from public/anon/authenticated, then grant execute to
  `authenticated`. The owner check is what protects the function; staff can
  call the RPC endpoint but receive an error.
- Reads sales from `orders` and `order_items`; excludes `cancelled` orders.
- Uses IST day boundaries for sales:
  - from: `p_from::timestamp at time zone 'Asia/Kolkata'`
  - to: `(p_to + 1)::timestamp at time zone 'Asia/Kolkata'` (exclusive)
- Reads expenses where `spent_on` is between `p_from` and `p_to` inclusive.
- Returns this JSON shape:

```json
{
  "summary": {
    "sales": 0,
    "netSales": 0,
    "tax": 0,
    "orders": 0,
    "average": 0,
    "expenses": 0,
    "expenseCount": 0,
    "profit": 0
  },
  "daily": [
    {
      "date": "2026-11-09",
      "orders": 0,
      "sales": 0,
      "netSales": 0,
      "expenses": 0,
      "profit": 0
    }
  ],
  "topItems": [
    { "name": "Masala chai", "quantity": 12, "revenue": 360 }
  ],
  "hours": [
    { "hour": 0, "orders": 0, "sales": 0 }
  ],
  "tables": [
    { "label": "T1", "orders": 4, "sales": 1200 }
  ],
  "expenseCategories": [
    { "category": "ingredients", "total": 500 }
  ]
}
```

Definitions:

- `sales`: `sum(orders.total)` for non-cancelled orders in range; includes
  tax.
- `netSales`: `sum(orders.subtotal)` for the same orders.
- `tax`: `sum(orders.tax_amount)` for the same orders.
- `orders`: count of those orders.
- `average`: `sales / orders`, rounded to two decimals; zero when no orders.
- `expenses`: `sum(expenses.amount)` for the range.
- `expenseCount`: count of expenses in the range.
- `profit`: `netSales - expenses`, rounded to two decimals.
- `daily`: one row for every date from `p_from` through `p_to`, using
  `generate_series`, with zero sales/orders/expenses on days with no activity.
  Date is the IST calendar date. Each row includes gross sales, net sales,
  orders, expenses attributed to that `spent_on` date, and profit
  (`netSales - expenses`). This feeds both the interactive chart and its
  accessible table before the UI groups rows into daily, weekly, or monthly
  buckets.
- `topItems`: aggregate `order_items.item_name` from non-cancelled orders,
  with `sum(quantity)` and `sum(line_total)`, sorted by revenue descending,
  limited to 10.
- `hours`: one row for every hour 0–23 IST, with order count and gross sales,
  including zero hours. The UI charts all 24 and emphasizes the busiest.
- `tables`: group non-cancelled orders by the current table label; use "No
  table" for null/deleted tables; sorted by sales descending; limited to 20.
  The UI shows the top 10.
- `expenseCategories`: category totals for categories with spend, sorted by
  total descending.
- All money values are rounded to two decimals. JSON keys are camelCase as
  shown.
- Add `notify pgrst, 'reload schema';` at the end of the migration.

### Indexes

- Existing `orders_cafe_created_idx` covers the order range filter.
- Existing `order_items_order_idx` covers item joins.
- Add `expenses_cafe_spent_idx` above.

## Application design

### Types

Add to `lib/types.ts`:

- `ExpenseCategory` union matching the seven database values.
- `Expense` with `id`, `cafe_id`, `category`, `amount: number`, `spent_on`,
  `note`, `created_at`, `updated_at`.
- `ExpenseRow` for the raw Supabase numeric-as-string case, normalized by a
  small mapper if needed.
- `ReportData` and its summary, daily, item, hour, table, and category row
  types. `ReportData` uses the camelCase JSON keys from the RPC.
- `ReportChartBucket` for the trend chart: bucket key, label, date range,
  orders, gross sales, expenses, and profit. A pure helper groups the RPC's
  daily rows into daily, weekly, or monthly buckets and is unit tested.
- `ReportChartPeriod = "day" | "week" | "month"` if useful for labels/tests.

### Validation

Add to `lib/validations.ts`:

- `expenseCategories`/`EXPENSE_CATEGORIES` constant matching the DB values.
- `expenseInputSchema`: `spentOn` valid date key, `category` from the fixed
  set, `amount` coerced to a positive number with max 10,000,000 and rounded
  to two decimals, `note` trimmed to at most 200 characters (blank becomes
  null).
- Reasonable messages for the select, amount, and note fields.

Extract `validDateKey` from the history page into `lib/format.ts` (or a small
shared helper module) and reuse it in history and Reports. Preserve the
existing history behavior exactly.

### Server actions

Add `app/(dashboard)/dashboard/reports/actions.ts`:

- `createExpense(input: unknown): Promise<{ error?: string }>`
- `updateExpense(id: string, input: unknown): Promise<{ error?: string }>`
- `deleteExpense(id: string): Promise<{ error?: string }>`

Each action:

1. Validates the expense input and UUID.
2. Calls `requireOwner()`.
3. Creates the user-scoped Supabase server client.
4. Inserts/updates/deletes with both `id` and `cafe_id = cafe.id` filters.
5. Revalidates `/dashboard/reports`.
6. Returns `{}` on success or a user-safe error on failure.

Do not accept `cafe_id` or `created_by` from the client. The database RLS is
the second line of defense.

### Page and components

Suggested structure:

```text
app/(dashboard)/dashboard/reports/page.tsx          server page
app/(dashboard)/dashboard/reports/actions.ts        server actions
components/dashboard/reports/report-summary.tsx     cards + note
components/dashboard/reports/sales-expenses-chart.tsx  client Recharts trend
components/dashboard/reports/top-items-chart.tsx       client Recharts bars
components/dashboard/reports/busy-hours-chart.tsx      client Recharts bars
components/dashboard/reports/expense-category-chart.tsx client Recharts donut
components/dashboard/reports/chart-tooltip.tsx         shared custom tooltip
components/dashboard/reports/chart-skeleton.tsx        fixed-height loading state
components/dashboard/reports/table-performance.tsx     server table
components/dashboard/reports/expense-manager.tsx       client wrapper
components/dashboard/reports/expense-dialog.tsx        client form
components/dashboard/reports/expense-list.tsx          list + actions
```

The chart components are the only new `"use client"` components besides the
expense manager/dialog. They receive plain arrays and the cafe currency as
props. Recharts is imported only from those files.

Rules:

- The page calls `requireOwner()` once.
- Parse and validate the range and tab before querying.
- For a valid range, call `supabase.rpc("cafe_report", ...)`.
- Only on the Expenses tab, also query the visible expense list with
  `.eq("cafe_id", cafe.id)`, `.gte("spent_on", from)`,
  `.lte("spent_on", to)`, ordered by `spent_on desc, created_at desc`,
  `.limit(500)`.
- Run the report RPC and the expense-list query in parallel when both are
  needed.
- Pass the cafe currency into presentational components; do not fetch it
  again in the client.
- Keep summary cards, table performance, and the accessible details tables
  as server-rendered markup. The four Recharts components and the expense
  manager/dialog own the client state.
- Add the trend bucketing helper (daily/weekly/monthly) as a pure module and
  use it for both the chart and its `<details>` table. Test its boundaries,
  zero buckets, and profit sums.
- Use existing `Button`, `Input`, `Label`, `Textarea`, `Select`, `Dialog`,
  `ConfirmButton`, `Badge`, and `toast` primitives.
- Use `router.refresh()` after successful writes; no route change.
- Add `recharts@^3.11.3` to dependencies (and any peer it requires). Confirm
  the production build tree-shakes it out of routes that do not render charts.
- Add a `BarChart3` (or equivalent existing lucide) icon for navigation.

### Copy

Add a `reports` section to `lib/strings.ts` rather than scattering labels in
components. Cover at least:

- title/subtitle, tabs, from/to, apply/reset, invalid range, too-long range
- summary labels, profit/loss, tax note, average order
- sales vs expenses, series toggles, chart tooltips, top items,
  quantity/revenue, busiest hours, table performance, no-table label,
  empty states
- expenses title, add/edit/delete, date/category/amount/note, save/cancel,
  saved/deleted, list-cap note, no-expenses state, unavailable state
- category labels matching the seven database values

Add `strings.nav.reports`.

### Accessibility and responsive behavior

- Date inputs have visible labels; Apply and Reset are real buttons/links.
- Tabs are links with `aria-current="page"` on the active tab.
- Icon-only edit/delete buttons have `aria-label`.
- Every chart has `accessibilityLayer`, a short accessible summary, and a
  text/table alternative in a `<details>` element. Do not rely on hover alone.
- The sales/expenses toggles are real buttons with `aria-pressed`, a visible
  color swatch, and a label. The last visible series cannot be hidden.
- Profit/loss is not communicated by color alone; use a text label.
- The expense list becomes stacked cards on narrow screens.
- The trend chart uses adaptive daily/weekly/monthly buckets instead of
  drawing 366 tiny bars. X-axis ticks are sparse, and tooltips work on touch.
- Summary cards use a 1/2/5-column responsive grid.
- Charts render in fixed-height wrappers with a skeleton, so hydration does
  not shift the page.
- Dialogs have titles and labels and use the existing focus handling.

## Security and privacy

- Reports and expenses are owner-only in the UI and at the database layer.
- `expenses` RLS permits only `is_cafe_owner(cafe_id)` for all operations.
- `cafe_report` checks ownership inside a `security definer` function and
  grants execute only to authenticated users, so staff calls fail.
- Actions derive `cafe_id` from `requireOwner()`, never from form data.
- Expense updates/deletes filter by both id and cafe id.
- No service-role key is used in the page or actions.
- No public route serves reports or expenses.
- Notes are rendered as text; React escaping prevents HTML injection.
- No analytics data is sent to third parties.

## Verification

### Automated

- Unit tests for `expenseInputSchema` (valid, missing category, zero/negative
  amount, too many decimals or too large, long note, bad date).
- Unit tests for shared date-key validation if extracted.
- Unit tests for report helpers: default range, adaptive daily/weekly/monthly
  bucketing (including Monday boundaries, month boundaries, zero buckets, and
  profit sums), and hour-range labels.
- `npm test`
- `npm run lint`
- `npm run build` with the dev server stopped, confirming Recharts builds
  without SSR/type errors.
- `npm ls recharts` and a production bundle check confirming Recharts is only
  pulled into the Reports route.

### Database

Apply migration 003 to the remote project after review. Verify:

- `expenses` exists with the check constraints and index.
- Owner can select/insert/update/delete own expenses.
- Staff can select nothing from `expenses` and direct inserts fail.
- `cafe_report` returns `NOT_ALLOWED` for staff and a cross-cafe owner.
- `cafe_report` rejects an invalid or >366-day range.
- With seeded data: cancellations are excluded; subtotal/tax/total and
  profit reconcile; IST day boundaries are correct; a late-night IST order
  lands on the correct daily bucket; zero days appear; daily expenses and
  profit match totals; top items, hours, tables, and categories match manual
  queries.
- Expenses outside the range are excluded from totals.

### Browser

- Owner can open Reports from navigation, switch tabs with the range intact,
  apply/reset the range, and see correct empty states.
- Create, edit, and delete an expense; totals, category donut, and profit
  update without losing the tab/range.
- Hover/tap every chart and confirm tooltips show exact values.
- Toggle Sales and Expenses on the trend chart; confirm the visual changes
  and the last visible series cannot be hidden.
- Confirm the adaptive buckets switch at 45/180 days and the details table
  matches the chart.
- Negative profit is clearly labelled and readable in light and dark themes.
- 390 px and 1280 px viewports have no horizontal page overflow; charts,
  tooltips, and long lists stay usable.
- Staff cannot see the Reports navigation item and direct navigation to
  `/dashboard/reports` redirects to Live orders.
- Existing dashboard, order history, live orders, bills/close-table, menu,
  tables, print, plan-expiry, admin, and light/dark flows still work.
- Demo Cafe is restored to its known state after manual test data is added.

### Documentation

Update `README.md` with:

- the Reports feature, owner-only access, and Recharts interactivity
- migration 003
- the manual-expense and profit/tax definition
- the 366-day range, adaptive chart buckets, and 500-row list display cap
- known limitation that reports reflect logged data and are not an
  accounting/tax filing system

## Rollout

1. Write and approve this design.
2. Write the implementation plan.
3. Add migration 003 and apply it to the remote database.
4. Install Recharts, then implement the RPC, types, validation, actions,
   page, chart components, expense UI, strings, navigation, and tests.
5. Run the automated gates and the database/browser checks.
6. Update the README and merge to `master` with a clean working tree.

Slice 2 payments remains parked until the owner revisits the
Razorpay-versus-manual-UPI decision.

## Left to the builder

- Exact SQL CTE layout and JSON construction, as long as the response shape,
  filters, IST boundaries, limits, and rounding above hold.
- Exact chart heights, bar styling, palette hex values, tooltip layout, and
  where the accessible `<details>` table sits, within the accessibility,
  theming, and responsive requirements.
- The exact mount-gate pattern for charts (a mounted state or
  `next/dynamic` with `ssr: false`), as long as the fixed-height skeleton and
  no-SSR-width-warning behavior hold.
- Whether the expense dialog uses `react-hook-form`/`zodResolver` like the
  menu item dialog or simpler controlled inputs, provided server validation
  and pending states are preserved.
- Whether the date-key helper lives in `lib/format.ts` or a new small module,
  provided history and Reports share it.
- Exact wording and icon choice, within the copy requirements.
- Seed/test fixture details, as long as the database checks above can be
  performed.
