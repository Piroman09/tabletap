# Table Sessions, Waiter Calls, and Combined Bills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add shared table sessions, waiter/bill requests, a combined public table bill, and a staff bills screen without changing existing ordering, history, themes, or print behaviour.

**Architecture:** Add one additive Supabase migration with `table_sessions`, `service_requests`, session-aware `create_order`, and security-definer close/request RPCs. A service-role public state helper and two public API routes power a menu service strip and bill page; staff get a live request panel and a bills screen using Realtime plus polling.

**Tech Stack:** Next.js 14 App Router, React 18, Supabase Postgres/Auth/Realtime, Tailwind CSS, shadcn-style components, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-05-table-sessions-design.md`

## Global Constraints

- Work on the existing `feat/table-sessions` branch in the current checkout. Do not create a worktree.
- Add one migration: `supabase/migrations/002_table_sessions.sql`. Do not edit `001_init.sql`.
- Existing light/dark themes, menu pricing, cart totals, order history, admin, plan banners, and print output must remain unchanged.
- Session stale threshold is 6 hours. Recently closed state lasts 15 minutes. Request cooldown is 60 seconds. Request limit is 10 per table per 10 minutes. Existing order limit is 5 per table per minute.
- A session cannot be closed while it has `new`, `preparing`, or `ready` orders. A stale session with active orders blocks new orders and bill requests and must not expose its old bill.
- Public state must never return customer notes, addresses, phone numbers, or other cafe data.
- Use the service-role client only in server helpers/routes. Anonymous users get no direct table access.
- Do not run `npm run build` while the dev server is running. Stop the dev server first.
- Every task ends with `npm test`, `npm run lint`, and `npm run build` passing, plus the task's manual checks.
- Existing tests are 18. Task 1 adds 9 focused tests; expected final suite is 27.

## Review Focus

These are the failure modes most likely to hurt a real cafe:

1. **Close/order race:** staff close a table while a guest submits an order. The order must never land in a closed session; the close must fail while active orders remain.
2. **Stale/blocked table:** a forgotten table from a previous party must not show its old bill to new guests, merge a new order into the old bill, or be revived by a waiter call.
3. **Duplicate/rapid requests:** double-tapping "Call waiter" or "Request bill" must not create duplicate alerts, return a 500, or bypass the cooldown/rate limit.
4. **Combined total:** cancelled orders must be excluded, and the combined subtotal/tax/total must equal the sum of stored order values.
5. **Cross-cafe access:** a member of another cafe must not read, close, or acknowledge this cafe's sessions or requests.

The tests/verifications that pin these are in Task 1 (cancelled totals), Task 2 (RLS and constraints), Task 4 (duplicate/rate limits), Task 6 (close/order), and Task 8 (stale/blocked and request/close).

---

## Setup

- [ ] **Step 1: Confirm the branch and clean tree**

```powershell
git status --short
git branch --show-current
```

Expected: branch `feat/table-sessions`; only the design/plan files are untracked or modified.

- [ ] **Step 2: Commit the approved design and this plan**

```powershell
git add docs/superpowers/specs/2026-12-05-table-sessions-design.md docs/superpowers/plans/2026-12-05-table-sessions.md
git commit -m "docs: add table sessions design and plan"
```

---

### Task 1: Session Domain Types and Pure Helpers

**Files:**
- Modify: `lib/types.ts`
- Create: `lib/table-session.ts`
- Create: `lib/table-session.test.ts`

**Interfaces:**
- Consumes: `OrderStatus` and `OrderWithDetails` from `lib/types.ts`.
- Produces:
  - `summariseSessionOrders(orders: SessionSummaryOrder[]): SessionSummary`
  - `isSessionStale(lastActivityAt: string | Date, now?: Date, maxHours?: number): boolean`
  - `isSessionBlocked(input: { lastActivityAt: string | Date; activeOrders: number; now?: Date }): boolean`
  - Types: `ServiceRequestType`, `ServiceRequestStatus`, `TableSession`, `ServiceRequest`, `SessionBillItem`, `SessionBillOrder`, `SessionBill`, `ServiceRequestSummary`, `PublicTableState`, `ServiceRequestWithTable`, `TableSessionWithDetails`.

- [ ] **Step 1: Write the failing tests**

Create `lib/table-session.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  isSessionBlocked,
  isSessionStale,
  summariseSessionOrders,
} from "./table-session";

const orders = [
  {
    status: "served" as const,
    subtotal: 100,
    tax_amount: 5,
    total: 105,
    order_items: [{ quantity: 2 }, { quantity: 1 }],
  },
  {
    status: "cancelled" as const,
    subtotal: 200,
    tax_amount: 10,
    total: 210,
    order_items: [{ quantity: 3 }],
  },
  {
    status: "new" as const,
    subtotal: 50.5,
    tax_amount: 2.53,
    total: 53.03,
    order_items: [{ quantity: 1 }],
  },
];

describe("summariseSessionOrders", () => {
  it("excludes cancelled orders", () => {
    const summary = summariseSessionOrders(orders);
    expect(summary.orderCount).toBe(2);
    expect(summary.itemCount).toBe(4);
  });

  it("sums stored subtotal, tax, and total", () => {
    expect(summariseSessionOrders(orders)).toEqual({
      subtotal: 150.5,
      taxAmount: 7.53,
      total: 158.03,
      itemCount: 4,
      orderCount: 2,
    });
  });

  it("returns zeroes for an empty session", () => {
    expect(summariseSessionOrders([])).toEqual({
      subtotal: 0,
      taxAmount: 0,
      total: 0,
      itemCount: 0,
      orderCount: 0,
    });
  });
});

describe("isSessionStale", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");

  it("is false just before six hours", () => {
    expect(isSessionStale("2026-12-05T04:00:01.000Z", now)).toBe(false);
  });

  it("is true at six hours and after", () => {
    expect(isSessionStale("2026-12-05T04:00:00.000Z", now)).toBe(true);
    expect(isSessionStale("2026-12-05T03:00:00.000Z", now)).toBe(true);
  });

  it("is false for an invalid date", () => {
    expect(isSessionStale("not-a-date", now)).toBe(false);
  });
});

describe("isSessionBlocked", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");

  it("is true only for a stale session with active orders", () => {
    expect(
      isSessionBlocked({
        lastActivityAt: "2026-12-05T03:00:00.000Z",
        activeOrders: 1,
        now,
      }),
    ).toBe(true);
  });

  it("is false for a stale session with no active orders", () => {
    expect(
      isSessionBlocked({
        lastActivityAt: "2026-12-05T03:00:00.000Z",
        activeOrders: 0,
        now,
      }),
    ).toBe(false);
  });

  it("is false for a fresh session with active orders", () => {
    expect(
      isSessionBlocked({
        lastActivityAt: "2026-12-05T09:30:00.000Z",
        activeOrders: 2,
        now,
      }),
    ).toBe(false);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- lib/table-session.test.ts`

Expected: FAIL because `lib/table-session.ts` does not exist.

- [ ] **Step 3: Add the domain types to `lib/types.ts`**

Add these exports without changing existing types:

```ts
export type ServiceRequestType = "waiter" | "bill";
export type ServiceRequestStatus = "open" | "acknowledged" | "resolved";

export interface TableSession {
  id: string;
  cafe_id: string;
  table_id: string;
  opened_at: string;
  last_activity_at: string;
  closed_at: string | null;
  closed_by: string | null;
  created_at: string;
}

export interface ServiceRequest {
  id: string;
  cafe_id: string;
  table_id: string;
  session_id: string | null;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
}

export interface SessionSummaryOrder {
  status: OrderStatus;
  subtotal: number | string;
  tax_amount: number | string;
  total: number | string;
  order_items: Array<{ quantity: number }>;
}

export interface SessionSummary {
  subtotal: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  orderCount: number;
}

export interface SessionBillItem {
  id: string;
  name: string;
  quantity: number;
  lineTotal: number;
}

export interface SessionBillOrder {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  customerName: string | null;
  subtotal: number;
  taxAmount: number;
  total: number;
  createdAt: string;
  items: SessionBillItem[];
}

export interface SessionBill {
  id: string;
  openedAt: string;
  lastActivityAt: string;
  orders: SessionBillOrder[];
  subtotal: number;
  taxAmount: number;
  total: number;
  itemCount: number;
  orderCount: number;
}

export interface ServiceRequestSummary {
  id: string;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  createdAt: string;
  acknowledgedAt: string | null;
}

export interface PublicTableState {
  cafe: {
    name: string;
    logoUrl: string | null;
    currency: string;
  };
  table: {
    label: string;
  };
  session: SessionBill | null;
  recentlyClosedAt: string | null;
  blocked: boolean;
  requests: ServiceRequestSummary[];
}

export type ServiceRequestTableJoin =
  | { label: string }
  | { label: string }[]
  | null
  | undefined;

export type ServiceRequestWithTable = ServiceRequest & {
  cafe_tables?: ServiceRequestTableJoin;
};

export type TableSessionWithDetails = TableSession & {
  cafe_tables?: ServiceRequestTableJoin;
  orders: OrderWithDetails[];
};
```

- [ ] **Step 4: Implement `lib/table-session.ts`**

```ts
import { roundMoney } from "./format";
import type {
  OrderStatus,
  SessionSummary,
  SessionSummaryOrder,
} from "./types";

const activeStatuses: OrderStatus[] = ["new", "preparing", "ready"];

export function isActiveOrderStatus(status: OrderStatus) {
  return activeStatuses.includes(status);
}

export function summariseSessionOrders(
  orders: SessionSummaryOrder[],
): SessionSummary {
  const billable = orders.filter((order) => order.status !== "cancelled");

  return {
    subtotal: roundMoney(
      billable.reduce((sum, order) => sum + Number(order.subtotal), 0),
    ),
    taxAmount: roundMoney(
      billable.reduce((sum, order) => sum + Number(order.tax_amount), 0),
    ),
    total: roundMoney(
      billable.reduce((sum, order) => sum + Number(order.total), 0),
    ),
    itemCount: billable.reduce(
      (sum, order) =>
        sum +
        order.order_items.reduce(
          (lineSum, item) => lineSum + Number(item.quantity),
          0,
        ),
      0,
    ),
    orderCount: billable.length,
  };
}

export function isSessionStale(
  lastActivityAt: string | Date,
  now: Date = new Date(),
  maxHours = 6,
) {
  const last =
    lastActivityAt instanceof Date
      ? lastActivityAt.getTime()
      : new Date(lastActivityAt).getTime();
  if (Number.isNaN(last)) return false;
  return now.getTime() - last >= maxHours * 60 * 60 * 1000;
}

export function isSessionBlocked(input: {
  lastActivityAt: string | Date;
  activeOrders: number;
  now?: Date;
}) {
  return (
    input.activeOrders > 0 &&
    isSessionStale(input.lastActivityAt, input.now)
  );
}
```

`SessionSummaryOrder` and `SessionSummary` are defined once in `lib/types.ts` and imported here; do not duplicate them.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test -- lib/table-session.test.ts`

Expected: PASS, 9 tests.

- [ ] **Step 6: Run the full checks and commit**

```powershell
npm test
npm run lint
npm run build
git add lib/types.ts lib/table-session.ts lib/table-session.test.ts
git commit -m "feat: add table session domain helpers"
```

---

### Task 2: Additive Database Migration

**Files:**
- Create: `supabase/migrations/002_table_sessions.sql`
- Verify: `supabase/migrations/001_init.sql` is unchanged.

**Interfaces:**
- Produces:
  - Tables `table_sessions`, `service_requests`
  - `orders.session_id`
  - RPCs `create_order`, `close_table_session(uuid)`, `acknowledge_service_request(uuid)`, `resolve_service_request(uuid)`, `close_stale_table_sessions(uuid)`, `create_service_request(text, text)`
  - Trigger `table_sessions_resolve_requests`
  - RLS select policies for both new tables
  - Realtime publication entries for both new tables

- [ ] **Step 1: Write the migration schema**

Implement the data model from the spec's **Data model** section exactly:

- `table_sessions` with `id`, `cafe_id`, `table_id`, `opened_at`, `last_activity_at`, `closed_at`, `closed_by`, `created_at`.
- Unique partial index named `table_sessions_one_open_per_table` on `table_id` where `closed_at is null`.
- Index on `(cafe_id, opened_at desc)` where `closed_at is null`, and on `table_id`.
- `orders.session_id` nullable uuid with `on delete set null`, plus an index.
- `service_requests` with the columns, checks, unique partial active index, and indexes from the spec.
- `resolved_by` and `closed_by` must use `on delete set null`.

- [ ] **Step 2: Add the close trigger**

```sql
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

drop trigger if exists table_sessions_resolve_requests on public.table_sessions;
create trigger table_sessions_resolve_requests
  after update of closed_at on public.table_sessions
  for each row
  when (old.closed_at is null and new.closed_at is not null)
  execute function public.resolve_table_session_requests();
```

- [ ] **Step 3: Replace `create_order` with session-aware logic**

Keep the exact existing signature:

```sql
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
```

Preserve the existing validation, rate limit, order-number allocation, item insertion, and return fields. Add the session block after the rate-limit check:

```sql
declare
  v_session public.table_sessions;
begin
  -- ... existing table validation and rate limit ...

  perform pg_advisory_xact_lock(hashtext('table-session'), hashtext(p_table_id::text));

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
  elsif v_session.last_activity_at < now() - interval '6 hours' then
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
end;
```

Include `session_id` in the `orders` insert and return it in the JSON result:

```sql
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
```

```sql
return jsonb_build_object(
  'id', v_order.id,
  'order_number', v_order.order_number,
  'public_token', v_order.public_token,
  'session_id', v_session.id
);
```

- [ ] **Step 4: Add the close, stale-cleanup, and request RPCs**

Implement exactly the semantics in the spec's **Database functions and triggers** section.

`close_table_session(p_session_id uuid)`:

- Validates membership, then takes the **same** lock key used by `create_order`:
  `perform pg_advisory_xact_lock(hashtext('table-session'), hashtext(v_table_id::text));`
- Selects the session `for update`, rejects `ACTIVE_ORDERS`, sets
  `closed_at = now()` and `closed_by = auth.uid()`.

`close_stale_table_sessions(p_cafe_id uuid)`:

- Security definer, service-role only.
- Loops open sessions for the cafe with `last_activity_at < now() - interval '6 hours'`.
- For each, takes the same table-session advisory lock, re-reads the session
  `for update`, re-checks the cutoff and active orders, and closes only sessions
  with no `new`/`preparing`/`ready` orders.
- Sets `closed_at = last_activity_at + interval '6 hours'` so the stale session
  is not treated as a recent close.

`create_service_request(p_qr_token text, p_type text)`:

- Security definer, service-role only.
- Validates the active table, active cafe, and request type.
- Takes the same table-session advisory lock, then selects the open session
  `for update`.
- Applies stale/blocked rules: close a stale session with no active orders;
  `bill` requires an open, non-stale session and otherwise raises
  `NO_OPEN_BILL`; a waiter call on a stale/blocked table inserts with
  `session_id = null`.
- Returns the existing active request for a duplicate.
- Enforces the 60-second `resolved_at` cooldown and the 10-requests-per-10-minute
  table limit.
- Inserts the request, refreshes `last_activity_at` only for a linked non-stale
  session, and returns `{ request, already_open }`.
- Handles a concurrent unique conflict by returning the existing active request.

`acknowledge_service_request(p_request_id uuid)` and
`resolve_service_request(p_request_id uuid)`:

- Security definer; validate membership.
- Acknowledge moves `open` to `acknowledged` and sets `acknowledged_at`.
- Resolve moves `open`/`acknowledged` to `resolved`, setting `resolved_at` and
  `resolved_by = auth.uid()`.
- Already-resolved requests are a no-op.

All functions use `set search_path = public`. Every security-definer function
must explicitly `revoke execute ... from public, anon` before granting execute
to the intended role; granting to `authenticated` or `service_role` alone leaves
the default PUBLIC execute in place.

- [ ] **Step 5: Add RLS, grants, and realtime**

```sql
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
```

Revoke direct writes from `anon` and `authenticated`; grant `select` on the new tables to `authenticated` and all on the new tables to `service_role`. Grant execute on `close_table_session`, `acknowledge_service_request`, and `resolve_service_request` to `authenticated`. Grant execute on `close_stale_table_sessions` and `create_service_request` to `service_role` only. Re-grant execute on `create_order` to `service_role` after `create or replace`.

Add both tables to the `supabase_realtime` publication with a `DO` block that checks `pg_publication_tables` before adding each table, so the migration is idempotent and does not fail if Realtime is already enabled. Finish with:

```sql
notify pgrst, 'reload schema';
```

- [ ] **Step 6: Apply the migration**

Use the existing linked Supabase workflow:

```powershell
npx supabase db push --linked
```

If the CLI prompts for a database password that is not available, paste `supabase/migrations/002_table_sessions.sql` into the Supabase SQL editor for the linked project instead. Do not edit `001_init.sql`.

- [ ] **Step 7: Verify the schema**

Run these in the Supabase SQL editor and confirm every result:

```sql
select tablename
from pg_tables
where schemaname = 'public'
  and tablename in ('table_sessions', 'service_requests');

select column_name
from information_schema.columns
where table_name = 'orders' and column_name = 'session_id';

select indexdef
from pg_indexes
where indexname = 'table_sessions_one_open_per_table';

select proname
from pg_proc
where proname in (
  'close_table_session',
  'close_stale_table_sessions',
  'create_service_request',
  'acknowledge_service_request',
  'resolve_service_request',
  'resolve_table_session_requests'
);

select tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and tablename in ('table_sessions', 'service_requests');
```

- [ ] **Step 8: Verify the constraints and RLS metadata**

```sql
select relname, relrowsecurity
from pg_class
where relname in ('table_sessions', 'service_requests');

select polname
from pg_policy
where polrelid in (
  'public.table_sessions'::regclass,
  'public.service_requests'::regclass
);
```

Expected: RLS enabled; only select policies exist on the new tables.

- [ ] **Step 9: Verify a non-member is blocked**

Run this in the Supabase SQL editor. The random UUID has no cafe membership:

```sql
begin;
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}';
select count(*) from public.table_sessions;
select count(*) from public.service_requests;
rollback;
```

Expected: both counts are `0`. A different cafe uses the same `is_cafe_member`
predicate, so this pins the cross-cafe RLS path.

Then copy a demo session id and an active request id while running as the
database owner, and call the staff RPCs as the non-member:

```sql
begin;
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.close_table_session('<demo-session-id>');
rollback;

begin;
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.acknowledge_service_request('<active-request-id>');
rollback;
```

Expected: both calls raise `NOT_ALLOWED` (or the equivalent membership error)
and the rollback leaves the rows unchanged.

- [ ] **Step 10: Run checks and commit**

Stop the dev server if it is running, then:

```powershell
npm test
npm run lint
npm run build
git add supabase/migrations/002_table_sessions.sql
git commit -m "feat: add table sessions migration"
```

---

### Task 3: Public Table State Helper and Order Error Mapping

**Files:**
- Create: `lib/table-session-server.ts`
- Modify: `app/api/orders/route.ts`
- Modify: `lib/strings.ts`

**Interfaces:**
- Consumes: `isSessionStale`, `isSessionBlocked`, `summariseSessionOrders` from `lib/table-session.ts`; types from `lib/types.ts`.
- Produces:
  - `getPublicTableState(qrToken: string): Promise<PublicTableState | null>`
  - `closeStaleSessionsForCafe(cafeId: string): Promise<void>`
  - `strings.menu.tableNeedsAttention`

- [ ] **Step 1: Implement `lib/table-session-server.ts`**

Use `import "server-only"`, `unstable_noStore as noStore`, and `createAdminClient`.

Add a private `loadPublicTable(qrToken)` that returns `{ table, cafe }` or `null`. It must select the table's `id`, `cafe_id`, `label`, `is_active`, and the cafe's `id`, `name`, `logo_url`, `currency`, `is_active`. Return `null` if the table or cafe is inactive.

Implement `getPublicTableState(qrToken)`:

1. Call `loadPublicTable`; return `null` if invalid.
2. Call the service-role-only RPC `close_stale_table_sessions` with the cafe id. This RPC takes the table lock and closes only stale sessions with no active orders. If the RPC is missing because the migration has not been applied, log and return `null` so the menu strip hides without breaking the menu.
3. Query the newest open session for the table (`closed_at is null`, order by `opened_at desc`).
4. If an open session exists, count its orders with status in `new`, `preparing`, `ready`.
5. If the session is stale:
   - If active orders > 0, return a state with `session: null`, `blocked: true`, and the table's active requests.
   - If active orders are 0, it should have been closed by the RPC; treat it as no open session defensively.
6. If a non-stale open session exists, load its non-cancelled orders with items ordered by `created_at` ascending, map them to `SessionBillOrder`, and use `summariseSessionOrders` for totals. Do not select `customer_note`.
7. Re-query the session row with `.eq("id", session.id).is("closed_at", null).maybeSingle()`. If it is gone, treat it as no open session so a close during the read cannot return the previous bill.
8. Load active requests for the table (`open` or `acknowledged`) and map them to `ServiceRequestSummary`.
9. If there is no open session and the table is not blocked, load the latest closed session's `closed_at` for the table; return it only if it is within the last 15 minutes. When blocked, return `recentlyClosedAt: null` so the blocked message wins.
10. Return `{ cafe, table, session, recentlyClosedAt, blocked, requests }`.

Implement `closeStaleSessionsForCafe(cafeId)`:

- Call the same `close_stale_table_sessions` RPC. Do not implement the stale check with separate reads and writes.

- [ ] **Step 2: Map the new order RPC error**

In `app/api/orders/route.ts`, when `rpcError.message` includes `TABLE_NEEDS_ATTENTION`, return HTTP 409 with:

```ts
strings.menu.tableNeedsAttention
```

Add to `lib/strings.ts`:

```ts
tableNeedsAttention:
  "This table needs staff attention before a new order can be placed. Please ask the counter.",
```

- [ ] **Step 3: Verify with a real order**

Start the dev server, place one order from `/m/demotable001`, then run in the Supabase SQL editor:

```sql
select o.order_number, o.session_id, s.closed_at
from public.orders o
left join public.table_sessions s on s.id = o.session_id
order by o.created_at desc
limit 5;
```

Expected: the newest order has a non-null `session_id`, and its session has `closed_at is null`.

- [ ] **Step 4: Run checks and commit**

Stop the dev server if it is running, then:

```powershell
npm test
npm run lint
npm run build
git add lib/table-session-server.ts app/api/orders/route.ts lib/strings.ts
git commit -m "feat: add public table state helper"
```

---

### Task 4: Public Table State and Request APIs

**Files:**
- Create: `app/api/tables/[qrToken]/state/route.ts`
- Create: `app/api/tables/[qrToken]/requests/route.ts`
- Modify: `lib/table-session-server.ts`
- Modify: `lib/validations.ts`
- Modify: `lib/strings.ts`

**Interfaces:**
- Consumes: `getPublicTableState`, `createPublicServiceRequest`.
- Produces:
  - `serviceRequestSchema` in `lib/validations.ts`
  - `createPublicServiceRequest(qrToken: string, type: ServiceRequestType): Promise<CreateServiceRequestResult>`
  - `GET /api/tables/[qrToken]/state`
  - `POST /api/tables/[qrToken]/requests`

```ts
export type CreateServiceRequestResult =
  | { ok: true; request: ServiceRequestSummary; alreadyOpen: boolean }
  | { ok: false; status: number; error: string };
```

- [ ] **Step 1: Add the request schema**

In `lib/validations.ts`:

```ts
export const serviceRequestSchema = z.object({
  type: z.enum(["waiter", "bill"]),
});
```

- [ ] **Step 2: Add `createPublicServiceRequest`**

In `lib/table-session-server.ts`, make `createPublicServiceRequest` a thin wrapper around the atomic RPC:

```ts
const admin = createAdminClient();
const { data, error } = await admin.rpc("create_service_request", {
  p_qr_token: qrToken,
  p_type: type,
});
```

- If `error` is present, map `COOLDOWN` to 429 with `strings.service.cooldown`, `TOO_MANY` to 429 with `strings.service.tooMany`, and `TABLE_NOT_FOUND`/`CAFE_INACTIVE` to 404. Unknown errors return 500.
- If `data` is `{ error: "NO_OPEN_BILL" }`, return 409 with `strings.service.noOpenBill`. The RPC returns this as data, not an exception, so a stale close in the same call is not rolled back.
- If successful, cast `data` to `{ request: ServiceRequest; already_open: boolean }`, map the request to `ServiceRequestSummary`, and return `{ ok: true, request, alreadyOpen: already_open }`.
- Do not duplicate the stale/blocked, duplicate, cooldown, or rate-limit logic in TypeScript. The RPC owns it and holds the table-session lock.

Add the three service strings to `lib/strings.ts`:

```ts
service: {
  noOpenBill: "There is no open bill at this table. Please ask the staff for help.",
  cooldown: "Please wait a moment before requesting again.",
  tooMany: "Too many requests from this table. Please ask the staff directly.",
},
```

- [ ] **Step 3: Add the state route**

Create `app/api/tables/[qrToken]/state/route.ts`:

```ts
import { NextResponse } from "next/server";
import { getPublicTableState } from "@/lib/table-session-server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { qrToken: string } },
) {
  try {
    const state = await getPublicTableState(params.qrToken);
    if (!state) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }
    return NextResponse.json(state, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("public table state failed", error);
    return NextResponse.json(
      { error: "Could not load the table" },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 4: Add the request route**

Create `app/api/tables/[qrToken]/requests/route.ts`:

```ts
import { NextResponse } from "next/server";
import { createPublicServiceRequest } from "@/lib/table-session-server";
import { serviceRequestSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { qrToken: string } },
) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = serviceRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  try {
    const result = await createPublicServiceRequest(
      params.qrToken,
      parsed.data.type,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json(
      { request: result.request, alreadyOpen: result.alreadyOpen },
      { status: result.alreadyOpen ? 200 : 201 },
    );
  } catch (error) {
    console.error("service request failed", error);
    return NextResponse.json(
      { error: "Could not create the request" },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 5: Verify the APIs**

With the dev server running:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/tables/demotable001/state" | ConvertTo-Json -Depth 8
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/tables/demotable001/requests" -ContentType "application/json" -Body '{"type":"waiter"}'
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/tables/demotable001/requests" -ContentType "application/json" -Body '{"type":"waiter"}'
```

Expected:

- State returns `cafe`, `table`, `session`, `recentlyClosedAt`, `blocked`, and `requests`.
- The state JSON contains no `customer_note`.
- The first waiter call returns 201; the second returns 200 with `alreadyOpen: true` and the same request id.
- A bill request with no open session returns 409.

- [ ] **Step 6: Verify the rate limits**

Use the SQL editor to create a request, mark it `resolved` with `resolved_at = now()`, then call the endpoint again within 60 seconds; confirm 429. For the 10-per-10-minute limit, insert 10 `resolved` rows for the same table with distinct `created_at` values inside the last 10 minutes (do not try to insert 10 active rows; the partial unique index will reject that), then confirm the next call returns 429. Delete the test requests afterwards.

- [ ] **Step 7: Run checks and commit**

Stop the dev server if it is running, then:

```powershell
npm test
npm run lint
npm run build
git add app/api/tables lib/table-session-server.ts lib/validations.ts lib/strings.ts
git commit -m "feat: add public table service APIs"
```

---

### Task 5: Public Service Strip, Combined Bill Page, and Tracking Link

**Files:**
- Modify: `app/m/[qrToken]/page.tsx`
- Modify: `components/menu/menu-client.tsx`
- Create: `components/table/table-service.tsx`
- Create: `app/m/[qrToken]/bill/page.tsx`
- Create: `components/table/table-bill.tsx`
- Modify: `lib/orders.ts`
- Modify: `lib/types.ts`
- Modify: `components/orders/order-tracker.tsx`
- Modify: `lib/strings.ts`

**Interfaces:**
- Consumes: `getPublicTableState`, `PublicTableState`, `SessionBill`, `ServiceRequestSummary`.
- Produces:
  - `TableService({ qrToken, initialState, currency }: { qrToken: string; initialState: PublicTableState | null; currency: string })`
  - `TableBill({ qrToken, initialState, currency }: { qrToken: string; initialState: PublicTableState; currency: string })`
  - `PublicOrder.tableBillUrl: string | null`

- [ ] **Step 1: Add the UI strings**

Merge `strings.bill` and `strings.tracking.tableBill` into the existing objects, and add the missing UI keys to the existing `strings.service` object from Task 4. Do not replace `strings.service`; it already has `noOpenBill`, `cooldown`, and `tooMany`.

```ts
service: {
  // keep noOpenBill, cooldown, tooMany from Task 4
  callWaiter: "Call waiter",
  waiterNotified: "Waiter notified",
  staffOnWay: "Staff on the way",
  requestBill: "Request bill",
  billRequested: "Bill requested",
  preparingBill: "Preparing your bill",
  tableBill: "Table bill",
  blocked: "Please ask staff to clear this table.",
  closed: "Table closed — thank you.",
  orderMore: "Order more",
},
bill: {
  title: "Table bill",
  subtitle: "Everything ordered at this table.",
  noOpenTitle: "No open bill",
  noOpenBody: "This table has no open orders. Browse the menu to start one.",
  closedTitle: "Table closed",
  closedBody: "Thank you. Start a new order from the menu whenever you are ready.",
  orders: "Orders",
  items: "items",
  subtotal: "Subtotal",
  tax: "Tax",
  total: "Total",
},
tracking: {
  // keep existing tracking strings
  tableBill: "View table bill",
},
```

Keep all existing strings; merge the new keys into the existing objects.

- [ ] **Step 2: Fetch the initial state on the menu page**

In `app/m/[qrToken]/page.tsx`, after `getPublicMenu` succeeds, call:

```ts
let tableState = null;
try {
  tableState = await getPublicTableState(params.qrToken);
} catch (error) {
  console.error("table state load failed", error);
}
```

Pass `tableState` to `MenuClient`. A missing migration or state error must hide the strip, not break the menu.

- [ ] **Step 3: Render the service strip**

In `components/menu/menu-client.tsx`, accept `tableState` and render:

```tsx
<TableService
  qrToken={qrToken}
  initialState={tableState}
  currency={data.cafe.currency}
/>
```

Place it below the header and above the paused/ordering message. The strip must:

- Render nothing when `initialState` is null (invalid/inactive table or unavailable state), so a missing migration or inactive cafe never shows a broken service strip.
- Show "Call waiter" when the cafe is active.
- Show "Request bill" and a "Table bill · ₹X" link only when `state.session` exists and `state.blocked` is false.
- Show the blocked message and only "Call waiter" when `state.blocked` is true.
- Poll `/api/tables/${qrToken}/state` every 10 seconds and on `visibilitychange`.
- Disable the active button while submitting and show the correct pending/acknowledged label.
- Use `toast` for success and error.
- Wrap cleanly at 390 px and not overlap the sticky cart bar.

- [ ] **Step 4: Create the bill page**

`app/m/[qrToken]/bill/page.tsx`:

- Return `MenuSetupMissing` when Supabase admin is not configured.
- Load `getPublicMenu` and `getPublicTableState`; return `InvalidQr` if either is missing.
- Render `<TableBill qrToken={params.qrToken} initialState={tableState} currency={menu.cafe.currency} />`.
- Set metadata title `Table bill`, `robots: { index: false, follow: false }`, and `dynamic = "force-dynamic"`.

`components/table/table-bill.tsx` must:

- Show the cafe name/logo, table label, and "Table bill".
- Poll the same state endpoint every 10 seconds and on visibility.
- If `blocked`, show the blocked message and a "Call waiter" button.
- If no session and `recentlyClosedAt`, show the closed state.
- If no session and no recent close, show the empty state with a menu link.
- If a session exists, list each order with order number, optional guest name, status badge, items, and stored totals; show combined subtotal/tax/total.
- Include "Order more", "Call waiter", and "Request bill" actions.
- Show "Bill requested" / "Preparing your bill" from the active request state.
- When a poll returns no session after the page previously had one, switch to the closed state immediately.
- Never show customer notes.

- [ ] **Step 5: Add the order tracking link**

In `lib/orders.ts`:

- Add `session_id` to the existing order select and `PublicOrderRow` type.
- Keep the existing order/table/cafe query working without `table_sessions`. Do not add the session join to the main order query, because a missing migration must not break order tracking.
- After the order is loaded, if `order.session_id` is present, query `table_sessions` separately for `id, closed_at`; wrap it in `try/catch`. If the table is missing or the query errors, set `tableBillUrl = null`.
- Add `tableBillUrl` to `PublicOrder` in `lib/types.ts`.
- Return `tableBillUrl` only when the session exists, `closed_at` is null, and the table QR token is active: `${APP_URL}/m/${table.qr_token}/bill`.

In `components/orders/order-tracker.tsx`, render a secondary "View table bill" button when `order.tableBillUrl` exists, before or after the "Order more" button.

- [ ] **Step 6: Verify in the browser**

With the dev server running:

- Open `/m/demotable001` in two browser profiles.
- Place an order in each; both should appear on `/m/demotable001/bill`.
- Confirm the menu strip shows the combined total.
- Call a waiter; confirm the strip shows "Waiter notified" and the button is disabled.
- Request the bill; confirm "Bill requested" appears.
- Confirm the bill page has no customer notes and no horizontal overflow at 390 px.
- Open the order tracking page and confirm "View table bill" links to the bill page.

- [ ] **Step 7: Run checks and commit**

Stop the dev server if it is running, then:

```powershell
npm test
npm run lint
npm run build
git add app/m components/table components/menu/menu-client.tsx lib/orders.ts lib/types.ts components/orders/order-tracker.tsx lib/strings.ts
git commit -m "feat: add public table service and combined bill"
```

---

### Task 6: Staff Bills Screen and Navigation

**Files:**
- Create: `app/(dashboard)/dashboard/bills/page.tsx`
- Create: `components/dashboard/bills/bills-board.tsx`
- Modify: `components/dashboard/dashboard-shell.tsx`
- Modify: `lib/strings.ts`

**Interfaces:**
- Consumes: `closeStaleSessionsForCafe`, `TableSessionWithDetails`, `ServiceRequestWithTable`, `isSessionStale`, `summariseSessionOrders`.
- Produces:
  - `/dashboard/bills`
  - `BillsBoard({ cafeId, currency, initialSessions, initialRequests }: { cafeId: string; currency: string; initialSessions: TableSessionWithDetails[]; initialRequests: ServiceRequestWithTable[] })`

- [ ] **Step 1: Add the nav entry**

In `components/dashboard/dashboard-shell.tsx`:

- Import `ReceiptText`.
- Add `{ href: "/dashboard/bills", label: strings.nav.bills, icon: ReceiptText }` to `ownerNav` after live orders and to `staffNav`.
- Add `bills: "Bills"` to `strings.nav`.

- [ ] **Step 2: Load open sessions**

`app/(dashboard)/dashboard/bills/page.tsx`:

```ts
const { membership, cafe } = await requireUser();
if (!membership || !cafe) redirect("/dashboard");

await closeStaleSessionsForCafe(cafe.id);

const supabase = createSupabaseServerClient();
const [{ data: sessions }, { data: requests }] = await Promise.all([
  supabase
    .from("table_sessions")
    .select("*, cafe_tables(label), orders(*, order_items(*))")
    .eq("cafe_id", cafe.id)
    .is("closed_at", null)
    .order("opened_at", { ascending: true }),
  supabase
    .from("service_requests")
    .select("*, cafe_tables(label)")
    .eq("cafe_id", cafe.id)
    .in("status", ["open", "acknowledged"])
    .order("created_at", { ascending: true }),
]);
```

Pass the rows and `cafe.currency` to `BillsBoard`. Add a page title/subtitle using new `strings.bills` copy.

Wrap `closeStaleSessionsForCafe` and both queries in `try/catch`. If the migration is missing or a query fails, log the error and render a compact \"Bills are not available yet\" card with a link back to the dashboard instead of throwing a 500.

- [ ] **Step 3: Build `BillsBoard`**

- Show cards for each open session: table label, opened time, last activity, order count, item count, combined total, and a bill-request badge when a matching active request exists.
- Mark a session "Needs attention" when `isSessionStale(session.last_activity_at)` is true.
- Clicking a card opens a dialog with:
  - All orders and their items, statuses, guest names, and notes.
  - Stored subtotal/tax/total per order.
  - Combined subtotal/tax/total.
- "Close table" opens a confirmation step in the dialog. The final "Confirm close" button calls `supabase.rpc("close_table_session", { p_session_id: session.id })`.
- On RPC error containing `ACTIVE_ORDERS`, show: "Serve or cancel all active orders before closing this table."
- On success, remove the session from state and show a toast.
- Subscribe to `table_sessions`, `orders`, and `service_requests` changes filtered by `cafe_id`; refresh the same queries used by the page. Poll every 30 seconds as a fallback.
- Empty state when there are no open sessions.

- [ ] **Step 4: Verify in the browser**

- Place two orders at one table and open `/dashboard/bills`; confirm the combined total and both orders.
- Try to close while an order is `new`/`preparing`/`ready`; confirm the error message.
- Serve the orders, then close the table; confirm the card disappears and the guest bill shows the closed state.
- Place a new order from the same QR; confirm it opens a fresh session with no previous orders.
- Request a bill before closing; confirm the badge and that closing resolves the request.
- Check the dialog and cards at 390 px.
- Concurrency check: with a cart ready in one browser tab, open the bill dialog in another and submit the order at the same time as confirming close. Confirm either the close is rejected with `ACTIVE_ORDERS` or the order opens a new session; never an order attached to a closed session.

- [ ] **Step 5: Run checks and commit**

Stop the dev server if it is running, then:

```powershell
npm test
npm run lint
npm run build
git add "app/(dashboard)/dashboard/bills/page.tsx" components/dashboard/bills/bills-board.tsx components/dashboard/dashboard-shell.tsx lib/strings.ts
git commit -m "feat: add staff bills screen"
```

---

### Task 7: Staff Service Request Panel

**Files:**
- Create: `components/dashboard/orders/service-requests.tsx`
- Modify: `components/dashboard/orders/kitchen-board.tsx`
- Modify: `app/(dashboard)/dashboard/orders/page.tsx`
- Modify: `lib/strings.ts`

**Interfaces:**
- Consumes: `ServiceRequestWithTable`, `createClient`, the acknowledge/resolve RPCs.
- Produces:
  - `ServiceRequestsPanel({ cafeId, initialRequests }: { cafeId: string; initialRequests: ServiceRequestWithTable[] })`
  - `KitchenBoard` accepts `initialRequests: ServiceRequestWithTable[]`.

- [ ] **Step 1: Load initial requests on the orders page**

In `app/(dashboard)/dashboard/orders/page.tsx`, query:

```ts
supabase
  .from("service_requests")
  .select("*, cafe_tables(label)")
  .eq("cafe_id", cafe.id)
  .in("status", ["open", "acknowledged"])
  .order("created_at", { ascending: true });
```

Pass the rows to `KitchenBoard` as `initialRequests`. Wrap this query in `try/catch`; if the migration is missing or the query fails, pass `[]` so the existing kitchen board still loads.

- [ ] **Step 2: Build the panel**

`components/dashboard/orders/service-requests.tsx`:

- Use `createClient()` and a `useEffect` that subscribes to `service_requests` inserts/updates filtered by `cafe_id`.
- On insert, refresh the request list, then show a toast using the refreshed row's table label (`New waiter call · Table T1` or `Bill requested · Table T1`); if the label is not available yet, use `New waiter call` / `Bill requested` without the table label.
- Poll every 30 seconds.
- Render a compact bordered panel above the kitchen columns. If there are no active requests, render nothing.
- For each request show the table label, type, age, and status.
- "Acknowledge" calls `supabase.rpc("acknowledge_service_request", { p_request_id: request.id })`.
- "Resolve" calls `supabase.rpc("resolve_service_request", { p_request_id: request.id })`.
- Bill requests also show an "Open bill" link to `/dashboard/bills`.
- Use `Bell`, `ReceiptText`, `Check`, `CheckCheck`, and `Loader2` icons from `lucide-react`.
- Update local state optimistically; on RPC error, restore and show a toast.
- Use text labels, not colour-only status.

- [ ] **Step 3: Wire it into the kitchen board**

Add `initialRequests` to `KitchenBoard` props and render:

```tsx
<ServiceRequestsPanel cafeId={cafeId} initialRequests={initialRequests} />
```

Place it after the header/actions and before the mobile/desktop kitchen columns.

- [ ] **Step 4: Verify in the browser**

- Place an order and request a waiter from `/m/demotable001`.
- Open `/dashboard/orders`; the request appears without a reload and shows a toast.
- Acknowledge it; the guest strip updates to "Staff on the way".
- Resolve it; the guest action becomes available again after 60 seconds.
- Request the bill; confirm the panel shows the bill request and "Open bill" links to `/dashboard/bills` (now created in Task 6).

- [ ] **Step 5: Run checks and commit**

Stop the dev server if it is running, then:

```powershell
npm test
npm run lint
npm run build
git add components/dashboard/orders/service-requests.tsx components/dashboard/orders/kitchen-board.tsx "app/(dashboard)/dashboard/orders/page.tsx" lib/strings.ts
git commit -m "feat: add live service request panel"
```

---

### Task 8: Documentation and Final Verification

**Files:**
- Modify: `README.md`
- Verify: all previous files.

- [ ] **Step 1: Update the README**

Add a feature bullet for:

- Shared table sessions and combined bill.
- Waiter calls and bill requests.
- Staff bills screen.
- Session close rules and the 6-hour stale fallback.

Add a short manual-check section covering two guests, combined bill, request handling, close with active orders, closed state, and 390 px.

- [ ] **Step 2: Run the full automated suite**

Stop the dev server if it is running, then:

```powershell
npm test
npm run lint
npm run build
```

Expected: 27 tests pass, lint clean, build successful.

- [ ] **Step 3: Run the full browser matrix**

- Landing, login, signup, dashboard home, live orders, order history, menu, tables, staff, settings, admin.
- `/m/demotable001`, `/m/demotable001/cart`, `/m/demotable001/bill`, an order tracking page.
- `/dashboard/orders` service panel and `/dashboard/bills`.
- Light and dark themes.
- 390 px width.
- Plan paused/expired states: service requests still work; new orders blocked.
- Print page still light and unchanged.

- [ ] **Step 4: Verify the Review Focus cases**

- Close/order race: run the Task 6 concurrency check (submit an order while confirming close). Confirm the order never attaches to a closed session. Also confirm a close with an existing active order is rejected, and after serving, the next order opens a new session.
- Stale/blocked: force an old `last_activity_at` with an active order; confirm the public page shows blocked, a new order returns 409, and a waiter call does not revive the session. Then remove the active order and force the same stale timestamp; confirm the next public state read closes the session and a new order opens a fresh session.
- Request/close race: request a waiter while closing the table. Confirm the request is either resolved by the close trigger or stored table-level; it must not remain attached to a closed session.
- Duplicate/rapid requests: double-submit waiter/bill; confirm one active row and no 500. Confirm cooldown and 10/10-minute limits using the resolved-row setup from Task 4.
- Combined total: cancel one order and confirm it is excluded.
- Cross-cafe access: run the non-member JWT-claims query from Task 2 Step 9 and confirm zero rows. If a second cafe/member account is available, also confirm it cannot read or close this cafe's sessions at runtime.

- [ ] **Step 5: Clean up test data**

Delete test orders, sessions, and service requests created during verification. Restore any temporary cafe state (plan expiry, accepting orders). Stop the dev server.

- [ ] **Step 6: Commit**

```powershell
git add README.md
git commit -m "docs: document table sessions and service requests"
git status --short
```

Expected: clean working tree.

---

## Self-Review

- Spec coverage: sessions, lifecycle, close/order locking, service requests, combined bill, public APIs, staff panel, bills screen, RLS, realtime, stale/blocked handling, order tracking link, docs, and verification each have a task.
- Type consistency: `PublicTableState`, `SessionBill`, `ServiceRequestSummary`, `ServiceRequestWithTable`, and `TableSessionWithDetails` are defined in Task 1 and reused in Tasks 3–7. `createPublicServiceRequest` returns `CreateServiceRequestResult` as defined in Task 4.
- Review Focus tests: cancelled totals in Task 1; RLS/constraints and non-member SQL in Task 2; duplicate/rate limits in Task 4; close/order in Task 6; stale/blocked and request/close in Task 8.
- No task edits `001_init.sql`, changes existing order pricing, or modifies the theme/print systems.
