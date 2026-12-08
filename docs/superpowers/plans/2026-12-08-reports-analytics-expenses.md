# Reports, Analytics, and Expenses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an owner-only Reports area with a shared IST date range, an interactive sales/expense overview, and a manual expense ledger, without changing existing ordering, table sessions, bills, plan expiry, admin, print, or theme behavior.

**Architecture:** Add one additive Supabase migration with an `expenses` table, owner-only RLS, and a `cafe_report` security-definer aggregate RPC. A server-rendered `/dashboard/reports` page owns the range and tab state, calls the RPC once, and passes small aggregated arrays into isolated Recharts client components. Expense writes use server actions with owner-derived cafe scope and existing validation/toast/dialog patterns.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, Supabase Postgres/Auth, Tailwind CSS, shadcn-style Radix primitives, react-hook-form + zod, Vitest, Recharts `^3.11.3`.

**Spec:** `docs/superpowers/specs/2026-12-08-reports-analytics-expenses-design.md`

## Global Constraints

- Work in the existing checkout at `D:\opencode\cafe-qr-menu`, not a worktree. The approved design is committed on `master` at `1b59b81`.
- Create and use the feature branch `feat/reports-expenses`; do not merge to `master` until the whole-branch review passes.
- Add exactly one migration: `supabase/migrations/003_reports_expenses.sql`. Do not edit migrations `001` or `002`.
- Dates are IST calendar dates (`Asia/Kolkata`). The range is inclusive, defaults to 30 days (`today - 29` through `today`), and may not exceed 366 days.
- A missing `from` or `to` uses its default. A supplied malformed date, impossible date, backwards range, or a range over 366 days shows an inline warning and returns no report data. Do not silently clamp.
- Profit before tax = non-cancelled order subtotal minus logged expenses. Gross sales include tax; tax is shown separately and never subtracted from profit.
- Trend buckets: daily through 45 inclusive days, weekly Monday–Sunday for 46–180 days, monthly for 181+ days.
- Fixed categories, in this order: `ingredients`, `supplies`, `salaries`, `rent`, `utilities`, `marketing`, `other`.
- Reports and expenses are owner-only at the navigation, page, server-action, RLS, and RPC layers. Staff navigation must not change.
- The visible expense ledger is capped at 500 rows. Totals and category breakdowns always come from the aggregate RPC, never from the capped list.
- Recharts is used only by client components under `components/dashboard/reports/`; no chart component fetches data.
- Preserve existing dashboard, history, live orders, bills, menu, tables, staff, settings, admin, plan-expiry, print, and light/dark behavior.
- Do not run `next build` while the dev server is running against the same `.next` directory.
- Do not run `git clean -fdx`; `.superpowers` is ignored test scratch and must survive.
- Every task ends with `npm test`, `npm run lint`, `npm run build` (with the dev server stopped), and a focused verification before its commit. Existing baseline is 27 passing tests; the new tests are additional.
- The current Demo Cafe ID is `22222222-2222-2222-8222-222222222222`; test table tokens are `demotable001`–`demotable004`. Do not delete cafes `SRH` or `HEADD`, or their data.
- Regenerate browser auth cookies with `.superpowers/sdd/2026-12-05-table-sessions/auth-cookie.py` when the owner session is stale. Use `C:\Program Files\Git\bin\bash.exe` for helper scripts.

## Review Focus

1. **Owner-only access:** a staff user and an owner of another cafe must not read expenses or call `cafe_report` successfully. Check page redirects, RLS, RPC, and both `id` + `cafe_id` action filters.
2. **Profit and tax reconciliation:** cancelled orders are excluded; gross sales, subtotal, tax, expenses, and profit match the definitions; daily bucket sums reconcile to the summary.
3. **IST boundaries and range limits:** a late-night order falls on the correct IST day; empty days appear; backwards, impossible, malformed, and 367+-day ranges are rejected by both helpers and SQL.
4. **Expense integrity and capped totals:** invalid dates, zero/negative/oversized amounts, and long notes are rejected; 501 expenses still produce a 501-entry aggregate total while the UI list is capped at 500.
5. **Interactive chart failure modes:** no data, one hidden series, the last visible series, 366-day monthly buckets, mobile touch, dark mode, and the `<details>` text alternative all remain usable.

## File Structure

Create:

- `lib/reports.ts` — pure range, bucketing, label, and hour helpers.
- `lib/reports.test.ts` — helper tests.
- `lib/validations.test.ts` — expense schema tests.
- `supabase/migrations/003_reports_expenses.sql` — expenses, RLS, grants, RPC.
- `app/(dashboard)/dashboard/reports/page.tsx` — owner-only Reports page.
- `app/(dashboard)/dashboard/reports/actions.ts` — expense server actions.
- `components/dashboard/reports/report-summary.tsx` — summary cards and note.
- `components/dashboard/reports/table-performance.tsx` — compact table performance.
- `components/dashboard/reports/report-tabs.tsx` — Overview/Expenses links.
- `components/dashboard/reports/chart-colors.ts` — Recharts light/dark palette hook.
- `components/dashboard/reports/chart-skeleton.tsx` — fixed-height loading state.
- `components/dashboard/reports/chart-tooltip.tsx` — shared tooltip card.
- `components/dashboard/reports/sales-expenses-chart.tsx` — trend chart.
- `components/dashboard/reports/top-items-chart.tsx` — top-items chart.
- `components/dashboard/reports/busy-hours-chart.tsx` — busy-hours chart.
- `components/dashboard/reports/expense-category-chart.tsx` — category donut.
- `components/dashboard/reports/expense-manager.tsx` — add button, list, cap note.
- `components/dashboard/reports/expense-dialog.tsx` — add/edit form.
- `components/dashboard/reports/expense-list.tsx` — responsive ledger rows.

Modify:

- `lib/format.ts` — shared `validDateKey`.
- `lib/types.ts` — expense and report types.
- `lib/validations.ts` — category constant and expense schema.
- `lib/strings.ts` — `nav.reports` and the `reports` copy section.
- `app/(dashboard)/dashboard/orders/history/page.tsx` — import the shared date validator.
- `components/dashboard/dashboard-shell.tsx` — owner Reports navigation item.
- `package.json`, `package-lock.json` — Recharts.
- `README.md` — feature, migration, definitions, limits, limitations.

## Setup

- [ ] **Step 1: Confirm the design commit and clean starting point**

Run:

```powershell
git status --short
git log --oneline -3
```

Expected: the only change is the new plan file; HEAD is `1b59b81 docs: add reports analytics and expenses design`.

- [ ] **Step 2: Create the feature branch**

```powershell
git switch -c feat/reports-expenses
```

If the branch already exists, switch to it instead and confirm it is based on `1b59b81`.

- [ ] **Step 3: Commit this plan**

```powershell
git add docs/superpowers/plans/2026-12-08-reports-analytics-expenses.md
git commit -m "docs: add reports analytics and expenses plan"
```

Expected: one commit containing only the plan.

---

## Task 1: Shared Date, Report, and Expense Domain Helpers

**Files:**

- Modify: `lib/format.ts`
- Modify: `lib/types.ts`
- Modify: `lib/validations.ts`
- Modify: `app/(dashboard)/dashboard/orders/history/page.tsx`
- Create: `lib/reports.ts`
- Create: `lib/reports.test.ts`
- Create: `lib/validations.test.ts`

### Interfaces

`lib/format.ts` exports:

```ts
export function validDateKey(
  value: string | null | undefined,
): string | null;
```

`lib/types.ts` exports:

```ts
export type ExpenseCategory =
  | "ingredients"
  | "supplies"
  | "salaries"
  | "rent"
  | "utilities"
  | "marketing"
  | "other";

export interface Expense {
  id: string;
  cafe_id: string;
  category: ExpenseCategory;
  amount: number;
  spent_on: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type ExpenseRow = Omit<Expense, "amount"> & {
  amount: number | string;
};

export interface ReportSummary {
  sales: number;
  netSales: number;
  tax: number;
  orders: number;
  average: number;
  expenses: number;
  expenseCount: number;
  profit: number;
}

export interface ReportDailyRow {
  date: string;
  orders: number;
  sales: number;
  netSales: number;
  expenses: number;
  profit: number;
}

export interface ReportTopItem {
  name: string;
  quantity: number;
  revenue: number;
}

export interface ReportHourRow {
  hour: number;
  orders: number;
  sales: number;
}

export interface ReportTableRow {
  label: string;
  orders: number;
  sales: number;
}

export interface ReportExpenseCategoryRow {
  category: ExpenseCategory;
  total: number;
}

export interface ReportData {
  summary: ReportSummary;
  daily: ReportDailyRow[];
  topItems: ReportTopItem[];
  hours: ReportHourRow[];
  tables: ReportTableRow[];
  expenseCategories: ReportExpenseCategoryRow[];
}

export type ReportChartPeriod = "day" | "week" | "month";

export interface ReportChartBucket {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  orders: number;
  sales: number;
  expenses: number;
  profit: number;
}
```

`lib/reports.ts` exports:

```ts
export const REPORT_DEFAULT_DAYS = 30;
export const REPORT_MAX_DAYS = 366;
export const REPORT_DAILY_BUCKETS_MAX = 45;
export const REPORT_WEEKLY_BUCKETS_MAX = 180;

export type ReportRangeError = "invalid" | "too_long" | null;

export function addDaysToDateKey(value: string, days: number): string;
export function defaultReportRange(today?: string): {
  from: string;
  to: string;
};
export function reportRangeDays(from: string, to: string): number;
export function reportRangeError(from: string, to: string): ReportRangeError;
export function getReportChartPeriod(dayCount: number): ReportChartPeriod;
export function formatHourRange(hour: number): string;
export function bucketReportDaily(
  rows: ReportDailyRow[],
  from: string,
  to: string,
): ReportChartBucket[];
```

`lib/validations.ts` exports:

```ts
export const EXPENSE_CATEGORIES = [
  "ingredients",
  "supplies",
  "salaries",
  "rent",
  "utilities",
  "marketing",
  "other",
] as const satisfies readonly ExpenseCategory[];

export const expenseInputSchema = z.object({
  spentOn: z.string().refine(
    (value) => validDateKey(value) !== null,
    "Choose a valid date",
  ),
  category: z.enum(EXPENSE_CATEGORIES, { message: "Choose a category" }),
  amount: z.coerce
    .number({ message: "Enter a valid amount" })
    .positive("Enter an amount above zero")
    .max(10_000_000, "Amount is too high")
    .transform(roundMoney),
  note: z
    .string()
    .trim()
    .max(200, "Keep the note under 200 characters")
    .optional()
    .default("")
    .transform((value) => value || null),
});

export type ExpenseInput = z.infer<typeof expenseInputSchema>;
```

### Steps

- [ ] **Step 1: Write the failing helper tests**

Create `lib/reports.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { validDateKey } from "./format";
import {
  bucketReportDaily,
  defaultReportRange,
  formatHourRange,
  getReportChartPeriod,
  reportRangeDays,
  reportRangeError,
} from "./reports";
import type { ReportDailyRow } from "./types";

function daily(
  date: string,
  values: Partial<ReportDailyRow> = {},
): ReportDailyRow {
  return {
    date,
    orders: 0,
    sales: 0,
    netSales: 0,
    expenses: 0,
    profit: 0,
    ...values,
  };
}

describe("validDateKey", () => {
  it("accepts real IST calendar dates", () => {
    expect(validDateKey("2026-12-08")).toBe("2026-12-08");
  });

  it("rejects impossible or malformed dates", () => {
    expect(validDateKey("2026-02-30")).toBeNull();
    expect(validDateKey("08-12-2026")).toBeNull();
    expect(validDateKey(undefined)).toBeNull();
    expect(validDateKey(null)).toBeNull();
  });
});

describe("report ranges", () => {
  it("defaults to 30 inclusive IST days", () => {
    expect(defaultReportRange("2026-12-08")).toEqual({
      from: "2026-11-09",
      to: "2026-12-08",
    });
  });

  it("counts both ends", () => {
    expect(reportRangeDays("2026-12-08", "2026-12-08")).toBe(1);
  });

  it("rejects backwards, malformed, and too-long ranges", () => {
    expect(reportRangeError("2026-12-09", "2026-12-08")).toBe("invalid");
    expect(reportRangeError("2026-02-30", "2026-12-08")).toBe("invalid");
    expect(reportRangeError("2025-12-08", "2026-12-08")).toBeNull();
    expect(reportRangeError("2025-12-07", "2026-12-08")).toBe("too_long");
  });
});

describe("chart periods", () => {
  it("switches at 45 and 180 days", () => {
    expect(getReportChartPeriod(45)).toBe("day");
    expect(getReportChartPeriod(46)).toBe("week");
    expect(getReportChartPeriod(180)).toBe("week");
    expect(getReportChartPeriod(181)).toBe("month");
  });
});

describe("bucketReportDaily", () => {
  it("builds daily buckets with exact labels and profit", () => {
    const buckets = bucketReportDaily(
      [
        daily("2026-12-07", {
          orders: 1,
          sales: 105,
          netSales: 100,
          expenses: 20,
        }),
        daily("2026-12-08", {
          orders: 2,
          sales: 210,
          netSales: 200,
          expenses: 10,
        }),
      ],
      "2026-12-07",
      "2026-12-08",
    );

    expect(buckets).toHaveLength(2);
    expect(buckets[0]).toMatchObject({
      key: "2026-12-07",
      label: "7 Dec",
      startDate: "2026-12-07",
      endDate: "2026-12-07",
      orders: 1,
      sales: 105,
      expenses: 20,
      profit: 80,
    });
    expect(buckets[1].profit).toBe(190);
  });

  it("groups Monday–Sunday weeks and clamps partial edges", () => {
    const buckets = bucketReportDaily(
      [],
      "2026-11-02",
      "2026-12-17",
    );

    expect(buckets).toHaveLength(7);
    expect(buckets[0]).toMatchObject({
      key: "2026-11-02",
      label: "2–8 Nov",
      startDate: "2026-11-02",
      endDate: "2026-11-08",
    });
    expect(buckets[5]).toMatchObject({
      key: "2026-11-30",
      label: "30 Nov–6 Dec",
    });
    expect(buckets[6]).toMatchObject({
      key: "2026-12-14",
      label: "14–17 Dec",
      startDate: "2026-12-14",
      endDate: "2026-12-17",
    });
  });

  it("groups months and keeps zero buckets", () => {
    const buckets = bucketReportDaily(
      [
        daily("2026-01-15", {
          orders: 1,
          sales: 100,
          netSales: 80,
          expenses: 30,
        }),
      ],
      "2025-12-01",
      "2026-05-31",
    );

    expect(buckets.map((bucket) => bucket.label)).toEqual([
      "Dec 2025",
      "Jan 2026",
      "Feb 2026",
      "Mar 2026",
      "Apr 2026",
      "May 2026",
    ]);
    expect(buckets[0]).toMatchObject({
      orders: 0,
      sales: 0,
      expenses: 0,
      profit: 0,
    });
    expect(buckets[1].profit).toBe(50);
  });
});

describe("formatHourRange", () => {
  it("labels the hour and the next hour", () => {
    expect(formatHourRange(0)).toBe("12 AM–1 AM");
    expect(formatHourRange(12)).toBe("12 PM–1 PM");
    expect(formatHourRange(23)).toBe("11 PM–12 AM");
  });
});
```

Create `lib/validations.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  EXPENSE_CATEGORIES,
  expenseInputSchema,
} from "./validations";

const valid = {
  spentOn: "2026-12-08",
  category: "ingredients" as const,
  amount: "125.50",
  note: "  vegetables  ",
};

describe("expenseInputSchema", () => {
  it("accepts and normalizes a valid expense", () => {
    const result = expenseInputSchema.safeParse(valid);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        spentOn: "2026-12-08",
        category: "ingredients",
        amount: 125.5,
        note: "vegetables",
      });
    }
  });

  it("turns a blank note into null", () => {
    const result = expenseInputSchema.safeParse({
      ...valid,
      note: "   ",
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.note).toBeNull();
  });

  it("rounds the amount to two decimals", () => {
    const result = expenseInputSchema.safeParse({
      ...valid,
      amount: "12.345",
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.amount).toBe(12.35);
  });

  it("rejects invalid dates, categories, amounts, and notes", () => {
    const invalidInputs = [
      { ...valid, spentOn: "2026-02-30" },
      { ...valid, category: "travel" },
      { ...valid, amount: "0" },
      { ...valid, amount: "-1" },
      { ...valid, amount: "10000001" },
      { ...valid, amount: "abc" },
      { ...valid, note: "x".repeat(201) },
    ];

    for (const input of invalidInputs) {
      expect(expenseInputSchema.safeParse(input).success).toBe(false);
    }
  });

  it("has the seven fixed categories", () => {
    expect(EXPENSE_CATEGORIES).toEqual([
      "ingredients",
      "supplies",
      "salaries",
      "rent",
      "utilities",
      "marketing",
      "other",
    ]);
  });
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

```powershell
npm test -- lib/reports.test.ts lib/validations.test.ts
```

Expected: failures because `validDateKey`, `lib/reports.ts`, and `expenseInputSchema` do not exist yet.

- [ ] **Step 3: Extract `validDateKey` into `lib/format.ts`**

Move the existing history-page implementation into `lib/format.ts`, broaden the parameter type, and keep the exact behavior:

```ts
export function validDateKey(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = startOfISTDay(value);
  if (Number.isNaN(date.getTime())) return null;
  return istDateKey(date) === value ? value : null;
}
```

Update `app/(dashboard)/dashboard/orders/history/page.tsx` to import `validDateKey` from `@/lib/format` and remove its local copy. Leave all history range behavior unchanged.

- [ ] **Step 4: Add the report and expense types**

Add the interfaces and types from the Interfaces section to `lib/types.ts`, near the existing table-session types. Do not change existing types.

- [ ] **Step 5: Implement `lib/reports.ts`**

Use date-key arithmetic that is independent of the machine timezone:

- `addDaysToDateKey` parses `${value}T00:00:00.000Z`, adds UTC days, and slices the ISO string to `YYYY-MM-DD`.
- `defaultReportRange` returns `today - 29` through `today`, defaulting `today` to `istDateKey()`.
- `reportRangeDays` returns the inclusive count, or `0` for invalid keys or a backwards range.
- `reportRangeError` validates both keys, rejects `from > to`, and rejects counts above 366.
- `getReportChartPeriod` uses the 45/180 thresholds from the spec.
- `formatHourRange` formats both ends in 12-hour notation, e.g. `12 AM–1 AM`, `12 PM–1 PM`, `11 PM–12 AM`, with an en dash.
- `bucketReportDaily` must:
  - choose the period from the inclusive range length;
  - build a lookup from `rows` by `date`;
  - walk every date from `from` through `to` with `addDaysToDateKey`;
  - group by date for day, Monday date for week, or `YYYY-MM` for month;
  - compute each bucket's actual `startDate`/`endDate` clamped to `from`/`to`;
  - label day buckets like `7 Dec`, week buckets like `2–8 Nov` or `30 Nov–6 Dec` (a single-day edge bucket is `1 Nov`), and month buckets like `Dec 2025`;
  - sum orders, gross sales, net sales, and expenses using missing days as zero;
  - compute `profit = roundMoney(netSales - expenses)`;
  - round all money with `roundMoney`;
  - return buckets sorted by their first date.

- [ ] **Step 6: Add the expense category constant and schema**

At the bottom of `lib/validations.ts`, import `roundMoney` and `validDateKey` from `./format`, import `type { ExpenseCategory }` from `./types`, and add `EXPENSE_CATEGORIES`, `expenseInputSchema`, and `ExpenseInput` exactly as shown in the Interfaces section. Blank notes must become `null`; amounts must be coerced and rounded.

- [ ] **Step 7: Run the focused tests**

```powershell
npm test -- lib/reports.test.ts lib/validations.test.ts
```

Expected: all new tests pass.

- [ ] **Step 8: Run the full gates and commit**

Stop any dev server first.

```powershell
npm test
npm run lint
npm run build
git add lib/format.ts lib/types.ts lib/validations.ts lib/reports.ts lib/reports.test.ts lib/validations.test.ts "app/(dashboard)/dashboard/orders/history/page.tsx"
git commit -m "feat: add report and expense domain helpers"
```

Expected: all existing and new tests pass; lint and build are clean; the commit contains only the helper/type/validation/history-import changes.

---

## Task 2: Add and Apply Migration 003

**Files:**

- Create: `supabase/migrations/003_reports_expenses.sql`

### Interfaces

The migration creates:

- `public.expenses` with the exact columns, checks, index, and updated-at trigger from the spec.
- An owner-only `for all` RLS policy on `expenses`.
- `public.cafe_report(p_cafe_id uuid, p_from date, p_to date) returns jsonb` with the exact JSON shape and definitions from the spec.
- The grants and PostgREST schema reload from the spec.

### Steps

- [ ] **Step 1: Write the table, index, trigger, RLS, and grants**

Create `supabase/migrations/003_reports_expenses.sql` with the table and index exactly as specified:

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
```

Do not add `expenses` to the Realtime publication.

- [ ] **Step 2: Write the `cafe_report` RPC**

Implement the function with this signature and body outline:

```sql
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
```

If the CTE aliases conflict, rename them; keep the returned keys, filters, IST boundaries, limits, and rounding exactly as specified in the design.

- [ ] **Step 3: Add function grants and schema reload**

```sql
revoke all on function public.cafe_report(uuid, date, date)
  from public, anon, authenticated;
grant execute on function public.cafe_report(uuid, date, date)
  to authenticated;

notify pgrst, 'reload schema';
```

Do not grant execute to `anon` or `public`.

- [ ] **Step 4: Apply the migration to the linked project**

From the repository root:

```powershell
npx supabase db push --linked
```

If the CLI is not linked, apply `003_reports_expenses.sql` in the Supabase SQL Editor instead. Expected: one migration applied with no errors.

- [ ] **Step 5: Verify schema, RLS, grants, and the function signature**

Run these as SQL and confirm:

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'expenses'
order by ordinal_position;

select indexname from pg_indexes
where schemaname = 'public' and tablename = 'expenses';

select relrowsecurity from pg_class
where oid = 'public.expenses'::regclass;

select polname, polcmd from pg_policy
where polrelid = 'public.expenses'::regclass;

select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'expenses'
order by grantee, privilege_type;

select proname, pg_get_function_arguments(oid), pg_get_function_result(oid),
       prosecdef
from pg_proc
where proname = 'cafe_report';
```

Expected: RLS on, one owner policy, authenticated has select/insert/update/delete, anon has none, function is security definer, and the signature is `(uuid, date, date) returns jsonb`.

- [ ] **Step 6: Verify report semantics with a rollback fixture**

Run this as one transaction. It inserts a late-night IST order (00:00 IST on 8 Dec), a cancelled order, an order item, and one expense, then calls the RPC as the Demo owner. Expected values are in the assertions.

```sql
begin;

with inserted_order as (
  insert into public.orders (
    id, cafe_id, table_id, order_number, status,
    subtotal, tax_amount, total, created_at
  )
  values (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    '22222222-2222-2222-8222-222222222222',
    (select id from public.cafe_tables
      where cafe_id = '22222222-2222-2222-8222-222222222222'
        and qr_token = 'demotable001'),
    9001, 'served', 100, 5, 105, '2026-12-07T18:30:00Z'
  )
  returning id
)
insert into public.order_items (
  order_id, menu_item_id, item_name, unit_price, quantity, line_total
)
select id, null, 'Report test chai', 50, 2, 100
from inserted_order;

insert into public.orders (
  id, cafe_id, table_id, order_number, status,
  subtotal, tax_amount, total, created_at
)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  '22222222-2222-2222-8222-222222222222',
  (select id from public.cafe_tables
    where cafe_id = '22222222-2222-2222-8222-222222222222'
      and qr_token = 'demotable001'),
  9002, 'cancelled', 200, 10, 210, '2026-12-08T06:00:00Z'
);

insert into public.expenses (
  id, cafe_id, category, amount, spent_on, note
)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
  '22222222-2222-2222-8222-222222222222',
  'ingredients', 40, '2026-12-08', 'Report test expense'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-8111-111111111111","role":"authenticated"}',
  true
);

with report as (
  select public.cafe_report(
    '22222222-2222-2222-8222-222222222222',
    '2026-12-08',
    '2026-12-08'
  ) as body
)
select
  (body->'summary'->>'sales')::numeric as sales,
  (body->'summary'->>'netSales')::numeric as net_sales,
  (body->'summary'->>'tax')::numeric as tax,
  (body->'summary'->>'orders')::int as orders,
  (body->'summary'->>'average')::numeric as average,
  (body->'summary'->>'expenses')::numeric as expenses,
  (body->'summary'->>'expenseCount')::int as expense_count,
  (body->'summary'->>'profit')::numeric as profit,
  jsonb_array_length(body->'daily') as daily_count,
  body->'daily'->0->>'date' as first_day,
  (body->'daily'->0->>'orders')::int as first_day_orders,
  (body->'topItems'->0->>'quantity')::int as top_quantity,
  (body->'topItems'->0->>'revenue')::numeric as top_revenue,
  (body->'hours'->0->>'hour')::int as first_hour,
  (body->'tables'->0->>'label') as first_table,
  (body->'expenseCategories'->0->>'category') as first_category
from report;

rollback;
```

Expected: `sales 105`, `net_sales 100`, `tax 5`, `orders 1`, `average 105`, `expenses 40`, `expense_count 1`, `profit 60`, `daily_count 1`, `first_day 2026-12-08`, `first_day_orders 1`, `top_quantity 2`, `top_revenue 100`, `first_hour 0`, `first_table` is the `demotable001` label, `first_category ingredients`.

Then verify an out-of-range date returns zeros and that a 367-day range raises `INVALID_RANGE`.

- [ ] **Step 7: Verify the 500-row cap does not truncate aggregate totals**

Run in a rollback transaction:

```sql
begin;

insert into public.expenses (cafe_id, category, amount, spent_on)
select
  '22222222-2222-2222-8222-222222222222',
  'supplies',
  1,
  '2026-12-08'
from generate_series(1, 501);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-8111-111111111111","role":"authenticated"}',
  true
);

select
  (public.cafe_report(
    '22222222-2222-2222-8222-222222222222',
    '2026-12-08',
    '2026-12-08'
  )->'summary'->>'expenseCount')::int as total_entries,
  (public.cafe_report(
    '22222222-2222-2222-8222-222222222222',
    '2026-12-08',
    '2026-12-08'
  )->'summary'->>'expenses')::numeric as total_expenses;

rollback;
```

Expected: `total_entries 501`, `total_expenses 501`. The app's `.limit(500)` only affects the visible ledger query.

- [ ] **Step 8: Verify staff and cross-cafe access**

First find a non-Demo user ID as postgres:

```sql
select user_id
from public.cafe_members
where cafe_id <> '22222222-2222-2222-8222-222222222222'
limit 1;
```

Use that ID below. In separate transactions:

```sql
begin;
insert into public.cafe_members (cafe_id, user_id, role)
values (
  '22222222-2222-2222-8222-222222222222',
  '<non-demo-user-id>',
  'staff'
);
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<non-demo-user-id>","role":"authenticated"}',
  true
);
select count(*) from public.expenses;
rollback;
```

Expected: `0` rows.

```sql
begin;
insert into public.cafe_members (cafe_id, user_id, role)
values (
  '22222222-2222-2222-8222-222222222222',
  '<non-demo-user-id>',
  'staff'
);
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<non-demo-user-id>","role":"authenticated"}',
  true
);
insert into public.expenses (cafe_id, category, amount, spent_on)
values (
  '22222222-2222-2222-8222-222222222222',
  'other', 1, '2026-12-08'
);
rollback;
```

Expected: the insert fails with an RLS error.

```sql
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"<non-demo-user-id>","role":"authenticated"}',
  true
);
select public.cafe_report(
  '22222222-2222-2222-8222-222222222222',
  '2026-12-08',
  '2026-12-08'
);
rollback;
```

Expected: `NOT_ALLOWED`, because that user is not an owner of Demo Cafe.

Also verify the Demo owner can select/insert/update/delete an expense in a rollback transaction. Do not leave test rows behind.

- [ ] **Step 9: Run the full gates and commit**

```powershell
npm test
npm run lint
npm run build
git add supabase/migrations/003_reports_expenses.sql
git commit -m "feat: add reports and expenses migration"
```

Expected: clean gates; only the migration is committed.

---

## Task 3: Reports Page Shell, Summary, and Table Performance

**Files:**

- Create: `app/(dashboard)/dashboard/reports/page.tsx`
- Create: `components/dashboard/reports/report-summary.tsx`
- Create: `components/dashboard/reports/table-performance.tsx`
- Modify: `components/dashboard/dashboard-shell.tsx`
- Modify: `lib/strings.ts`

This task delivers a usable Overview shell: owner navigation, shared date range, summary cards, note, table performance, and error/empty states. Charts arrive in Task 4; the tab bar and Expenses tab arrive in Task 5. Do not leave placeholder tabs in this task.

### Interfaces

`app/(dashboard)/dashboard/reports/page.tsx`:

```tsx
export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) { /* ... */ }
```

`components/dashboard/reports/report-summary.tsx`:

```tsx
export function ReportSummaryCards({
  summary,
  currency,
}: {
  summary: ReportSummary;
  currency: string;
}) { /* ... */ }
```

`components/dashboard/reports/table-performance.tsx`:

```tsx
export function TablePerformance({
  tables,
  currency,
}: {
  tables: ReportTableRow[];
  currency: string;
}) { /* ... */ }
```

### Strings

Add `nav.reports: "Reports"` and a `reports` section to `lib/strings.ts`. Use these keys; later tasks extend this section.

```ts
reports: {
  title: "Reports",
  subtitle: "Where your money came from, and where it went.",
  from: "From",
  to: "To",
  apply: "Apply",
  reset: "Reset",
  invalidRange: "The start date must be on or before the end date.",
  rangeTooLong: "Choose a range of 366 days or less.",
  unavailableTitle: "Reports are not available yet",
  unavailableBody:
    "The reports migration may not be applied. Try again or check the database.",
  summary: {
    sales: "Sales",
    salesHint: "Includes tax",
    expenses: "Expenses",
    profit: "Profit before tax",
    loss: "Loss",
    orders: "Orders",
    average: "Average order",
    taxNote:
      "Sales include tax. Profit uses sales before tax. Tax collected in this period: {amount}.",
    profitNote: "Profit is sales before tax minus logged expenses.",
  },
  tables: {
    title: "Table performance",
    empty: "No orders in this range.",
    table: "Table",
    orders: "Orders",
    sales: "Sales",
    noTable: "No table",
  },
},
```

### Steps

- [ ] **Step 1: Add the navigation item**

In `components/dashboard/dashboard-shell.tsx`:

- Import `BarChart3` from `lucide-react`.
- Add `{ href: "/dashboard/reports", label: strings.nav.reports, icon: BarChart3 }` to `ownerNav` immediately after Order history.
- Leave `staffNav` unchanged.

- [ ] **Step 2: Implement the summary cards**

Create `components/dashboard/reports/report-summary.tsx` as a server-compatible component:

- Render five cards in a `grid gap-3 sm:grid-cols-2 lg:grid-cols-5` grid using `rounded-xl border bg-card p-4`.
- Order: Sales, Expenses, Profit/Loss, Orders, Average order.
- Sales card shows `formatCurrency(summary.sales, currency)` and a muted `strings.reports.summary.salesHint`.
- Expenses card shows `formatCurrency(summary.expenses, currency)`.
- Profit card:
  - If `summary.profit < 0`, label `strings.reports.summary.loss` and show `formatCurrency(Math.abs(summary.profit), currency)` with `text-destructive` and a visible "Loss" label.
  - Otherwise label `strings.reports.summary.profit` and show the positive value.
- Orders shows `summary.orders`.
- Average shows `formatCurrency(summary.average, currency)`.
- Below the grid, render one muted note:
  - If `summary.tax > 0`, use `strings.reports.summary.taxNote.replace("{amount}", formatCurrency(summary.tax, currency))`.
  - Otherwise use `strings.reports.summary.profitNote`.
- Use `font-display` for values, matching the history summary cards.

- [ ] **Step 3: Implement table performance**

Create `components/dashboard/reports/table-performance.tsx`:

- Render a section with heading `strings.reports.tables.title`.
- If `tables.length === 0`, render the existing dashed empty-state card pattern with `strings.reports.tables.empty`.
- Otherwise show the first 10 rows in a `rounded-xl border bg-card` container with a horizontally scrollable table.
- Columns: table, orders, sales.
- Use the row label or `strings.reports.tables.noTable`; right-align numeric columns.
- Format sales with `formatCurrency(row.sales, currency)`.
- Give the table an accessible caption or `aria-label` using the section title.

- [ ] **Step 4: Implement the page shell and data fetch**

Create `app/(dashboard)/dashboard/reports/page.tsx`:

- Call `requireOwner()` once.
- Compute defaults with `defaultReportRange()`.
- Use the raw search params (or defaults when absent) with `reportRangeError` so supplied malformed/impossible/backwards/too-long values are warned about instead of silently corrected.
- Keep safe fallback values for the date inputs with `validDateKey(raw) ?? default`.
- Map `rangeError` to `strings.reports.rangeTooLong` or `strings.reports.invalidRange`.
- Render the heading, subtitle, and a GET form with visible From/To labels, Apply, and Reset. The reset link is `/dashboard/reports`.
- If there is a range warning, render the existing amber inline alert pattern and do not query.
- If the range is valid, call:

```ts
const { data, error } = await supabase.rpc("cafe_report", {
  p_cafe_id: cafe.id,
  p_from: from,
  p_to: to,
});
```

- On error, `console.error("Could not load report", error)` and render an unavailable card using `strings.reports.unavailableTitle` / `unavailableBody` with the same tone as the bills-unavailable state.
- On success, cast to `ReportData | null`; treat null as unavailable.
- Render `<ReportSummaryCards summary={report.summary} currency={cafe.currency} />` and `<TablePerformance tables={report.tables} currency={cafe.currency} />`.
- Empty days/zero values are not an error; summary shows zeros and table shows its empty state.

- [ ] **Step 5: Add a temporary browser fixture and verify**

Create a scratch SQL file under `.superpowers/sdd/2026-12-08-reports-analytics-expenses/` (ignored by git) with one committed test order and one expense for `2026-12-08`. Use fixed IDs so cleanup is exact. Insert an order with subtotal 100, tax 5, total 105, status `served`, table `demotable001`, and one order item with quantity 2 and line total 100. Insert an expense of 40 in `ingredients`. Use a service-role REST script or the Supabase SQL Editor; never put the service role in app code.

Start the dev server, regenerate the owner cookie if needed, and verify in a browser:

- `/dashboard/reports?from=2026-12-08&to=2026-12-08` shows Sales 105, Expenses 40, Profit 60, Orders 1, Average 105.
- Table performance shows the `demotable001` label with 1 order and 105 sales.
- A valid empty range shows zero summary values and the table empty state.
- `from=2026-12-09&to=2026-12-08` shows the invalid-range warning and no report.
- A 367-day range shows the too-long warning.
- The Reports nav item is active on the page.
- 390 px and 1280 px show no horizontal page overflow; light and dark are readable.

Delete the fixture rows and confirm the Demo Cafe returns to 0 orders and 0 expenses.

- [ ] **Step 6: Run the full gates and commit**

Stop the dev server.

```powershell
npm test
npm run lint
npm run build
git add "app/(dashboard)/dashboard/reports/page.tsx" components/dashboard/reports/report-summary.tsx components/dashboard/reports/table-performance.tsx components/dashboard/dashboard-shell.tsx lib/strings.ts
git commit -m "feat: add reports overview page"
```

Expected: clean gates; the commit adds the owner Reports page, summary, table performance, nav, and copy.

---

## Task 4: Interactive Recharts Overview

**Files:**

- Modify: `package.json`, `package-lock.json`
- Modify: `app/(dashboard)/dashboard/reports/page.tsx`
- Modify: `lib/strings.ts`
- Create: `components/dashboard/reports/chart-colors.ts`
- Create: `components/dashboard/reports/chart-skeleton.tsx`
- Create: `components/dashboard/reports/chart-tooltip.tsx`
- Create: `components/dashboard/reports/sales-expenses-chart.tsx`
- Create: `components/dashboard/reports/top-items-chart.tsx`
- Create: `components/dashboard/reports/busy-hours-chart.tsx`

This task completes the Overview tab with the three interactive charts and accessible details tables. It does not add tabs or expenses yet.

### Interfaces

```tsx
export function SalesExpensesChart({
  buckets,
  currency,
}: {
  buckets: ReportChartBucket[];
  currency: string;
}) { /* ... */ }

export function TopItemsChart({
  items,
  currency,
}: {
  items: ReportTopItem[];
  currency: string;
}) { /* ... */ }

export function BusyHoursChart({
  hours,
  currency,
}: {
  hours: ReportHourRow[];
  currency: string;
}) { /* ... */ }
```

`chart-tooltip.tsx` exports:

```tsx
export function ChartTooltipCard({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ label: string; value: string; color?: string }>;
}) { /* ... */ }
```

`chart-colors.ts` exports `useReportChartColors()` for reuse by the expense donut. The category colors are part of the light/dark palette.

### Strings

Extend `strings.reports` with:

```ts
trend: {
  title: "Sales vs expenses",
  sales: "Sales",
  expenses: "Expenses",
  profit: "Profit",
  period: "Period",
  noData: "No sales or expenses in this range.",
  chartLabel:
    "Sales and expenses by period. Exact figures are in the table below.",
},
topItems: {
  title: "Top items",
  item: "Item",
  quantity: "Qty",
  revenue: "Revenue",
  empty: "No items sold in this range.",
  chartLabel:
    "Top items by revenue. Exact figures are in the table below.",
},
busyHours: {
  title: "Busiest hours",
  hour: "Hour",
  orders: "Orders",
  sales: "Sales",
  empty: "No orders in this range.",
  chartLabel:
    "Orders by hour of day. Exact figures are in the table below.",
},
viewFigures: "View exact figures",
```

### Steps

- [ ] **Step 1: Install Recharts**

```powershell
npm install recharts@^3.11.3
```

Expected: `package.json` and `package-lock.json` change; `npm ls recharts` shows a single compatible copy with React 18.

- [ ] **Step 2: Add the chart palette hook**

Create `components/dashboard/reports/chart-colors.ts` with `"use client"`:

- Use `useTheme()` from `next-themes`.
- Return a light and dark palette with explicit `sales`, `expenses`, `salesMuted`, `grid`, `axis`, `tooltipBackground`, `tooltipBorder`, and `categories` values.
- Use the existing green primary and amber expense colors; the `categories` array has seven distinguishable colors in both themes.
- Do not add global CSS tokens.

- [ ] **Step 3: Add the skeleton and tooltip primitives**

Create `components/dashboard/reports/chart-skeleton.tsx`:

- Render a fixed-height `animate-pulse` rounded block with `aria-hidden`.
- Default height `h-[300px]`; accept an optional `className`.

Create `components/dashboard/reports/chart-tooltip.tsx`:

- Render a small card with `role="tooltip"`, border, card background, shadow, title, and rows.
- Each row shows an optional color swatch, label, and value.
- Keep it server-importable but it will be used inside client charts; no hooks.

- [ ] **Step 4: Implement the sales-vs-expenses chart**

Create `components/dashboard/reports/sales-expenses-chart.tsx` with `"use client"`:

- Gate on a `mounted` state set in `useEffect`; before mount return `<ChartSkeleton />`.
- If `buckets.every((bucket) => bucket.sales === 0 && bucket.expenses === 0)`, render the section heading and `strings.reports.trend.noData` empty state instead of a chart.
- Use a `ComposedChart` with `accessibilityLayer`, `data={buckets}`, a `CartesianGrid` (horizontal only), `XAxis dataKey="label"`, compact-currency `YAxis`, a custom `Tooltip`, a `Bar dataKey="sales"`, and a `Line dataKey="expenses"`.
- Disable entry animations with `isAnimationActive={false}`.
- Above the chart, render two real toggle buttons labeled Sales and Expenses. Each has a visible color swatch, `aria-pressed`, and a click handler. Do not allow both to be false; the last visible series cannot be hidden.
- The custom tooltip always shows sales, expenses, and profit from the bucket payload, even when one series is hidden.
- Give the chart wrapper a `role="img"` or equivalent accessible layer plus `aria-label={strings.reports.trend.chartLabel}`.
- Do not render the accessible details table inside this client component; the server page renders it in Step 7 so the text alternative is present before chart hydration.
- Keep the chart in a fixed-height wrapper (`h-[300px]`) with no layout shift.
- X-axis labels should be a readable subset (`interval="preserveStartEnd"` or similar); do not render every label for long ranges.

- [ ] **Step 5: Implement the top-items chart**

Create `components/dashboard/reports/top-items-chart.tsx` with `"use client"`:

- Gate on mount with `<ChartSkeleton />`.
- Empty state when `items.length === 0`: `strings.reports.topItems.empty`.
- Use a horizontal `BarChart` with `layout="vertical"`, `accessibilityLayer`, item name on the category axis, revenue on the number axis, and up to 10 rows.
- Truncate long y-axis labels with an ellipsis; the custom tooltip shows the full item name, quantity, and revenue.
- Use `isAnimationActive={false}`.
- Add the accessible `aria-label` from `strings.reports.topItems.chartLabel`.
- Do not render the details table in this client component; the server page renders it in Step 7.
- Use a fixed-height wrapper.

- [ ] **Step 6: Implement the busy-hours chart**

Create `components/dashboard/reports/busy-hours-chart.tsx` with `"use client"`:

- Gate on mount with `<ChartSkeleton />`.
- Empty state when every hour has zero orders.
- Use a vertical `BarChart` with `accessibilityLayer`, all 24 hours as data, x-axis ticks every 3 hours, and a compact-currency y-axis.
- Change the bar fill for the single busiest hour; if all are zero, use the normal fill and show the empty state.
- The custom tooltip title is `formatHourRange(hour)` and shows orders and exact sales.
- Use `isAnimationActive={false}`.
- Add the accessible `aria-label` from `strings.reports.busyHours.chartLabel`.
- Do not render the details table in this client component; the server page renders it in Step 7.
- Use a fixed-height wrapper.

- [ ] **Step 7: Integrate the charts into the page**

In `app/(dashboard)/dashboard/reports/page.tsx`:

- Compute `const buckets = bucketReportDaily(report.daily, from, to);` once.
- Render each chart and its accessible `<details>` table as a server-rendered pair. The chart component is the client figure; the `<details>` table is ordinary server markup immediately after it:
  - Trend: Period, Sales, Expenses, Profit for every bucket.
  - Top items: Item, Qty, Revenue for every returned item.
  - Busiest hours: Hour, Orders, Sales for hours with orders.
- Use `strings.reports.viewFigures` as the `<details><summary>` text and exact `formatCurrency` values. The details tables are not inside the client chart components.
- Render `<SalesExpensesChart buckets={buckets} currency={cafe.currency} />` above the other sections.
- Render Top items and Busiest hours in a responsive two-column grid (`lg:grid-cols-2`), stacking on mobile.
- Keep Table performance below.
- Do not add tabs yet.

- [ ] **Step 8: Verify in the browser**

Extend the scratch fixture to at least three orders across three dates, at least two item names, two different hours, and two expenses in different categories. Then verify:

- Trend chart shows bars/line; hover or tap shows exact sales, expenses, and profit.
- Clicking Sales and Expenses hides/shows the corresponding series; the last visible series cannot be hidden; each toggle exposes `aria-pressed`.
- The trend `<details>` table matches the chart buckets.
- Top-items tooltip shows the full item name, quantity, and revenue.
- Busiest-hours tooltip shows labels like `12–1 PM`, orders, and sales; the busiest bar is visibly emphasized.
- All three charts show empty states on a zero range.
- A 46-day range uses weekly labels and a 181+-day range uses monthly labels; a 366-day range does not draw 366 bars.
- 390 px and 1280 px have no horizontal page overflow; touch/tap works; dark mode has readable axes/tooltips.
- No Recharts SSR/zero-width warnings appear in the browser console.

- [ ] **Step 9: Confirm the dependency is isolated**

Run `npm ls recharts` and inspect the production build output:

- Recharts is installed once.
- Only the Reports route loads the chart chunks; existing dashboard routes do not import Recharts.
- If Next creates a shared chunk containing Recharts, confirm it is referenced only by the Reports route and record the finding.

- [ ] **Step 10: Run the full gates and commit**

Stop the dev server.

```powershell
npm test
npm run lint
npm run build
git add package.json package-lock.json "app/(dashboard)/dashboard/reports/page.tsx" lib/strings.ts components/dashboard/reports/chart-colors.ts components/dashboard/reports/chart-skeleton.tsx components/dashboard/reports/chart-tooltip.tsx components/dashboard/reports/sales-expenses-chart.tsx components/dashboard/reports/top-items-chart.tsx components/dashboard/reports/busy-hours-chart.tsx
git commit -m "feat: add interactive report charts"
```

Expected: clean gates; build succeeds without Recharts SSR/type errors.

---

## Task 5: Expenses Tab, Ledger, and Category Donut

**Files:**

- Create: `app/(dashboard)/dashboard/reports/actions.ts`
- Create: `components/dashboard/reports/report-tabs.tsx`
- Create: `components/dashboard/reports/expense-category-chart.tsx`
- Create: `components/dashboard/reports/expense-manager.tsx`
- Create: `components/dashboard/reports/expense-dialog.tsx`
- Create: `components/dashboard/reports/expense-list.tsx`
- Modify: `app/(dashboard)/dashboard/reports/page.tsx`
- Modify: `lib/strings.ts`

This task adds the two-tab page shell, the Expenses tab aggregate cards/donut, and add/edit/delete. The Overview behavior stays the same.

### Interfaces

`app/(dashboard)/dashboard/reports/actions.ts`:

```ts
export type ExpenseActionResult = { error?: string };

export async function createExpense(
  input: unknown,
): Promise<ExpenseActionResult>;

export async function updateExpense(
  id: string,
  input: unknown,
): Promise<ExpenseActionResult>;

export async function deleteExpense(
  id: string,
): Promise<ExpenseActionResult>;
```

`components/dashboard/reports/report-tabs.tsx`:

```tsx
export function ReportTabs({
  active,
  from,
  to,
}: {
  active: "overview" | "expenses";
  from: string;
  to: string;
}) { /* ... */ }
```

`components/dashboard/reports/expense-manager.tsx`:

```tsx
export function ExpenseManager({
  expenses,
  currency,
  defaultDate,
  capped,
}: {
  expenses: Expense[];
  currency: string;
  defaultDate: string;
  capped: boolean;
}) { /* ... */ }
```

`components/dashboard/reports/expense-dialog.tsx`:

```tsx
export function ExpenseDialog({
  expense,
  defaultDate,
  trigger,
}: {
  expense?: Expense;
  defaultDate: string;
  trigger: React.ReactNode;
}) { /* ... */ }
```

`components/dashboard/reports/expense-list.tsx`:

```tsx
export function ExpenseList({
  expenses,
  currency,
  defaultDate,
}: {
  expenses: Expense[];
  currency: string;
  defaultDate: string;
}) { /* ... */ }
```

`components/dashboard/reports/expense-category-chart.tsx`:

```tsx
export function ExpenseCategoryChart({
  categories,
  currency,
}: {
  categories: ReportExpenseCategoryRow[];
  currency: string;
}) { /* ... */ }
```

### Strings

Extend `strings.reports` with:

```ts
tabs: {
  overview: "Overview",
  expenses: "Expenses",
},
expenseCategories: {
  ingredients: "Ingredients",
  supplies: "Supplies",
  salaries: "Salaries",
  rent: "Rent",
  utilities: "Utilities",
  marketing: "Marketing",
  other: "Other",
},
expenses: {
  add: "Add expense",
  edit: "Edit expense",
  delete: "Delete expense",
  date: "Date",
  category: "Category",
  amount: "Amount",
  amountHint: "₹",
  note: "Note",
  noteHint: "Optional. What was it for?",
  save: "Save expense",
  saved: "Expense saved",
  deleted: "Expense deleted",
  deleteTitle: "Delete expense?",
  deleteBody:
    "This removes {date} · {amount} from your reports. It cannot be undone.",
  emptyTitle: "No expenses in this range",
  emptyBody:
    "Log rent, ingredients, salaries and other costs to see profit.",
  entries: "Entries",
  byCategory: "By category",
  listTitle: "Expense entries",
  capNote:
    "Showing the 500 most recent entries. Totals above include every entry in this range.",
  unavailable:
    "Could not load the expense list. The totals above are still correct.",
  categoryEmpty: "No expenses in this range.",
  categoryChartLabel:
    "Expenses by category. Exact figures are in the table below.",
  percentage: "of period expenses",
},
```

### Steps

- [ ] **Step 1: Implement the expense server actions**

Create `app/(dashboard)/dashboard/reports/actions.ts` with `"use server"`:

- Import `revalidatePath`, `z`, `requireOwner`, `strings`, `createSupabaseServerClient`, `expenseInputSchema`, and `ExpenseActionResult`.
- Define `const idSchema = z.string().uuid();`.
- Define a `fail(error)` helper returning `strings.common.somethingWrong` for unknown errors.
- `createExpense(input)`:
  - Parse with `expenseInputSchema`; return the first issue message on failure.
  - `await requireOwner()`.
  - Insert `{ cafe_id: cafe.id, spent_on, category, amount, note }`.
  - Use `.select("id").single()`; return a safe error if the insert fails.
  - `revalidatePath("/dashboard/reports")`; return `{}`.
- `updateExpense(id, input)`:
  - Validate the UUID and parse the input.
  - `requireOwner()`.
  - Update by both `.eq("id", id)` and `.eq("cafe_id", cafe.id)`; select the id back.
  - If no row is returned, return `"Expense not found."`.
  - Revalidate and return `{}`.
- `deleteExpense(id)`:
  - Validate the UUID, `requireOwner()`, delete by both id and cafe id, select the id back.
  - If no row is returned, return `"Expense not found."`.
  - Revalidate and return `{}`.
- Never read `cafe_id` or `created_by` from the caller.

- [ ] **Step 2: Implement the expense dialog**

Create `components/dashboard/reports/expense-dialog.tsx` with `"use client"`:

- Follow the item-dialog pattern: `useState` open/pending/formError, `useForm`, `zodResolver`, `Controller` for the category select, `useEffect` reset on open.
- Use a local form schema with:
  - date string validated by `validDateKey`;
  - category `z.enum(EXPENSE_CATEGORIES)`;
  - amount string, trimmed and required, with `Number(value)` finite, greater than zero, at most 10,000,000;
  - note string, trimmed, max 200.
- Defaults: date = existing `spent_on` or `defaultDate`; category = existing or `ingredients`; amount = existing or `""`; note = existing or `""`.
- Fields: date input, category select, amount number input (`min="0.01"`, `max="10000000"`, `step="0.01"`, `inputMode="decimal"`) with a `₹` hint, note textarea rows 3 with the optional hint.
- Submit calls `updateExpense` or `createExpense`; pass `Number(values.amount)` or the raw string (the server schema coerces and rounds).
- On error, show the message inline and as a toast using existing patterns.
- On success: toast `strings.reports.expenses.saved`, close the dialog, call `router.refresh()`.
- Disable Save/Cancel while pending; show `Loader2` on Save.
- Add a dialog title (`Edit expense` / `Add expense`), description if useful, and visible labels.
- Trigger is `asChild`.

- [ ] **Step 3: Implement the expense list**

Create `components/dashboard/reports/expense-list.tsx` with `"use client"`:

- Use `useRouter` and `deleteExpense`.
- Each row shows date (`formatDate(expense.spent_on)`), category label from `strings.reports.expenseCategories`, note as plain text, amount (`formatCurrency`), and edit/delete actions.
- On mobile, stack the row into a card; on larger screens use a readable row/grid. Do not squeeze a table.
- Edit uses `ExpenseDialog` with the expense and an icon-only `Button` with `aria-label`.
- Delete uses `ConfirmButton` with:
  - `title={strings.reports.expenses.deleteTitle}`;
  - `description` built from `strings.reports.expenses.deleteBody.replace("{date}", ...).replace("{amount}", ...)`;
  - `successMessage={strings.reports.expenses.deleted}`;
  - `onConfirm` that calls `deleteExpense`, calls `router.refresh()` on success, and returns the result.
- Use icon-only edit/delete buttons with `aria-label`s.

- [ ] **Step 4: Implement the expense manager**

Create `components/dashboard/reports/expense-manager.tsx` with `"use client"`:

- This component owns the ledger list, not the page's top Add button.
- If `expenses.length === 0`, render the dashed empty state with `emptyTitle`/`emptyBody` and an `Add expense` button using `ExpenseDialog` with `defaultDate`.
- Otherwise render `ExpenseList`.
- If `capped`, render the cap note in a muted bordered note.
- Use the existing card/table visual language.

- [ ] **Step 5: Implement the category donut**

Create `components/dashboard/reports/expense-category-chart.tsx` with `"use client"`:

- Gate on mount with `<ChartSkeleton />`.
- Empty state when `categories.length === 0`: `strings.reports.expenses.categoryEmpty`.
- Compute the period total and each row's percentage; display percentages with at most one decimal.
- Use a Recharts `PieChart` + `Pie` with `innerRadius="55%"`, `outerRadius="80%"`, `paddingAngle={2}`, `isAnimationActive={false}`, `accessibilityLayer`.
- Use `useReportChartColors()`; assign colors by the category's index in `EXPENSE_CATEGORIES` from the active theme's `categories` array so a category keeps its color when totals reorder.
- Custom tooltip shows category label, exact amount, and percentage.
- Render a visible legend outside the donut listing category, amount, and percentage; the donut is not the only reading.
- Add `aria-label={strings.reports.expenses.categoryChartLabel}`.
- Do not render the details table in this client component; the server page renders it in Step 7.
- Fixed-height wrapper.

- [ ] **Step 6: Add the tab bar**

Create `components/dashboard/reports/report-tabs.tsx` as a server-compatible component:

- Render two ordinary links: `/dashboard/reports?tab=overview&from=...&to=...` and `?tab=expenses&from=...&to=...`.
- Use `URLSearchParams` so dates are encoded.
- Active link uses `aria-current="page"`, primary text/underline or equivalent visual distinction.
- Labels from `strings.reports.tabs`.

- [ ] **Step 7: Integrate tabs, range preservation, and the expense list query**

Modify `app/(dashboard)/dashboard/reports/page.tsx`:

- Extend search params to `{ tab?: string; from?: string; to?: string }`.
- Parse `tab = searchParams.tab === "expenses" ? "expenses" : "overview"`.
- Add `<ReportTabs active={tab} from={from} to={to} />` below the date form.
- Add a hidden `<input type="hidden" name="tab" value={tab} />` to the date form.
- Reset link: `/dashboard/reports?tab=${tab}`.
- When the range is valid:
  - Start the report RPC promise.
  - If `tab === "expenses"`, start the expense-list query in parallel:
    - `.from("expenses")`
    - `.select("id, cafe_id, category, amount, spent_on, note, created_at, updated_at")`
    - `.eq("cafe_id", cafe.id)`
    - `.gte("spent_on", from)`
    - `.lte("spent_on", to)`
    - `.order("spent_on", { ascending: false })`
    - `.order("created_at", { ascending: false })`
    - `.limit(500)`
  - Await both.
- If the report RPC fails, show the existing unavailable card; do not crash.
- Normalize expense rows with `Number(row.amount)` into `Expense[]`; `capped = rows.length === 500`.
- If the expense list query fails, log it and show `strings.reports.expenses.unavailable` in place of the ledger; still render the aggregate cards/donut if the RPC succeeded. Do not show the empty-state ledger when the query failed.
- For `tab === "overview"`, render the existing summary cards, charts, and table performance.
- For `tab === "expenses"`, render, in this order:
  - a top row with an `Add expense` button using `ExpenseDialog` with `defaultDate={to}` and a `Plus` icon;
  - a three-card summary row: Expenses total, Entries (`summary.expenseCount`), Profit/Loss using the same loss treatment;
  - `<ExpenseCategoryChart categories={report.expenseCategories} currency={cafe.currency} />`, followed immediately by a server-rendered `<details>` table with summary `strings.reports.viewFigures` and columns category, amount, percentage;
  - `<ExpenseManager expenses={expenses} currency={cafe.currency} defaultDate={to} capped={capped} />` for the ledger/empty state and cap note.
- Import `Plus`, `Button`, and `ExpenseDialog` in the page for the top Add button. Do not put the top Add button inside the category chart or list.
- If the range warning is present, render the tab bar and warning, but no report/expense data.
- Keep all page data fetching on the server. Only the chart components and expense manager/dialog/list are client components.

- [ ] **Step 8: Verify expense CRUD and tab behavior in the browser**

Use the scratch fixture (or clean data) and verify:

- Opening Reports from navigation lands on Overview with the default 30-day range.
- Switching Overview ⇄ Expenses preserves `from`/`to`; the active tab has `aria-current="page"`.
- Apply preserves the current tab; Reset returns to the current tab with the default 30-day range.
- Add an expense in the current range: dialog closes, toast appears, summary total, entries, profit, category donut, and ledger update.
- Add an expense outside the range: it saves, but the current ledger does not show it until the range includes it.
- Edit an expense: values prefill; saving updates the row and totals.
- Delete an expense: confirmation shows the date and amount; deletion refreshes and updates totals.
- A negative profit shows a text `Loss` label and destructive styling, readable in light and dark.
- The category donut tooltip/legend/details table agree; at 390 px the list stacks and there is no page overflow.
- The 500-row cap note uses `capped` and the aggregate totals remain from the RPC.
- An empty range shows the expense empty state and Add expense remains available.

Delete the scratch fixture and confirm Demo Cafe has 0 expenses, 0 orders, and 0 sessions after cleanup.

- [ ] **Step 9: Run the full gates and commit**

Stop the dev server.

```powershell
npm test
npm run lint
npm run build
git add "app/(dashboard)/dashboard/reports/actions.ts" "app/(dashboard)/dashboard/reports/page.tsx" components/dashboard/reports/report-tabs.tsx components/dashboard/reports/expense-category-chart.tsx components/dashboard/reports/expense-manager.tsx components/dashboard/reports/expense-dialog.tsx components/dashboard/reports/expense-list.tsx lib/strings.ts
git commit -m "feat: add expense tracking"
```

Expected: clean gates; the commit adds the tabs, expense aggregate view, CRUD, donut, and copy.

---

## Task 6: Documentation, Whole-Product Regression, and Final Verification

**Files:**

- Modify: `README.md`

### Steps

- [ ] **Step 1: Update the README**

Add:

- Reports to the feature list: owner-only Overview/Expenses, shared IST range, interactive Recharts charts with text alternatives, expense ledger.
- Migration `003_reports_expenses.sql` to the ordered migration list.
- What the migration creates: `expenses`, owner RLS, `cafe_report`.
- The profit/tax definition: gross sales include tax; profit is sales before tax minus logged expenses.
- The 30-day default, 366-day maximum, adaptive daily/weekly/monthly buckets, and 500-row expense list cap.
- A known limitation: reports reflect logged orders and expenses; they are not an accounting, GST, or tax-filing system.
- A note that Recharts is loaded only on the Reports route.

Keep the existing README structure and tone.

- [ ] **Step 2: Run the full automated gates**

Stop the dev server.

```powershell
npm test
npm run lint
npm run build
```

Expected: all tests pass; lint and build are clean.

- [ ] **Step 3: Run the owner browser matrix**

With the dev server running and the owner cookie regenerated if needed, verify at 390 px and 1280 px in light and dark:

- Reports navigation, default range, Apply, Reset, tab preservation, invalid/too-long warnings.
- Overview summary cards, note, all three charts, tooltips/tap, series toggles, last visible series, details tables, empty states, table performance.
- Expenses add/edit/delete, outside-range save, category donut, cap note, loss treatment, empty state.
- Existing dashboard, order history, live orders, bills/close-table, menu, tables/QR print, staff, settings, admin, plan-expiry, and print flows still work.
- No horizontal page overflow at 390 px; no page/console errors; charts do not shift layout.
- Demo Cafe is restored to 0 orders, 0 sessions, 0 requests, 0 expenses, accepting orders, and no plan expiry.

- [ ] **Step 4: Verify staff access in the browser**

Create a temporary staff auth user with the service-role admin API, add a `cafe_members` row for that user in Demo Cafe with role `staff`, and log in through the normal login page. Verify:

- Staff navigation contains only Live orders and Bills; Reports is absent.
- Direct navigation to `/dashboard/reports` redirects to `/dashboard/orders`.
- Staff cannot read expenses or call the report RPC (already verified at SQL level in Task 2).

Delete the temporary auth user through the admin API (membership cascades) and confirm no test staff remains.

- [ ] **Step 5: Commit the documentation**

```powershell
git add README.md
git commit -m "docs: document reports and expenses"
```

Expected: clean working tree on `feat/reports-expenses`.

- [ ] **Step 6: Request the whole-branch review**

Before merging, request a review of the full branch against `master`, focusing on the five Review Focus items. Address any findings with focused commits. Re-run the gates after the final fix.

- [ ] **Step 7: Integrate after approval**

From the existing checkout:

```powershell
git switch master
git merge --ff-only feat/reports-expenses
git status --short
```

Expected: `master` fast-forwards to the final reports commit; the working tree is clean; the Demo Cafe is restored; slice 2 payments remains untouched and parked.

---

## Plan Self-Check

- [ ] Every task names exact files, signatures, string keys, tests, and commands.
- [ ] The migration is additive and applied before the page relies on it.
- [ ] `validDateKey` extraction preserves history behavior.
- [ ] The helpers cover default range, invalid/too-long ranges, IST day keys, Monday weeks, month boundaries, zero buckets, profit, and hour labels.
- [ ] The page is owner-only, dynamic, server-rendered, and queries the RPC once per valid request.
- [ ] Expense actions derive cafe scope from `requireOwner()` and filter by both id and cafe id.
- [ ] The visible ledger cap cannot truncate aggregate totals.
- [ ] Every chart has a mount skeleton, fixed height, accessible label, accessible text table, empty state, and no client fetching.
- [ ] Staff navigation, existing financial pages, plan expiry, admin, print, and themes are explicitly regression-tested.
- [ ] Slice 2 payments is not modified.
