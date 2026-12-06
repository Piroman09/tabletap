# Table Sessions, Waiter Calls, and Combined Bills Design

**Date:** 2026-12-05
**Status:** Draft for approval
**Feature:** Shared table sessions, waiter calls, bill requests, and a combined table bill

## Intent

Make TableTap behave like a real dine-in table service, not a collection of
independent orders. When guests scan the same table QR, their orders belong to
one open table session. Everyone at the table can see the combined bill, call a
waiter, or ask for the bill from their own phone. Staff see service requests
immediately and can close the table after it has been settled.

This is slice 1 of the eight-feature request. It deliberately stops before
payments, expenses, granular staff permissions, and branding/domain work.

## Goals

- Create one open session per table and attach every new order to it.
- Let any guest at the table see the combined bill from their phone.
- Add "Call waiter" and "Request bill" actions with real-time staff alerts.
- Give staff a bills screen showing open tables, their orders, and their totals.
- Let staff acknowledge/resolve requests and close a table safely.
- Keep the existing menu, cart, order tracking, kitchen board, and history
  behaviour working.
- Keep the public flow login-free and usable on a cheap phone.
- Keep guest data scoped to the table and the cafe.

## Non-goals

- Payment collection, payment status, UPI references, or gateways. Staff close
  the table manually in this slice; payment collection is slice 2.
- Expense tracking, date-range analytics, or profit reports.
- Granular staff roles or permissions. All current cafe members can handle
  requests and close bills.
- Brand colours, menu themes, or custom domains.
- Split bills, per-guest payment, tips, discounts, or item-level bill splitting.
- Guest accounts, group invite codes, or joining a table from a different QR.
- Printing a bill. The combined bill is screen-only for now.
- Backfilling sessions for existing orders. Historical orders remain unchanged.
- Automatic table closing based on payment.

## Constraints

- Next.js 14 App Router, React 18, Supabase Postgres/Auth/Realtime, Tailwind CSS.
- Guests are anonymous. The table QR token is the access token for that table.
- Existing order totals are calculated on the server and stored per order.
  Combined bills must sum stored order values, not recalculate from menu prices.
- `orders` already has a per-table rate limit of five orders per minute.
- Existing RLS rules give authenticated cafe members read access and limited
  update access; anonymous users have no direct table access.
- Existing orders have no session. New orders may have `session_id = null` only
  when created outside the new flow or left from before the migration.
- The database is shared with the existing demo data. The migration must be
  additive and non-destructive.

## Approaches Considered

### A. Shared table session (chosen)

One open `table_sessions` row per table. The first order creates it, later orders
reuse it, and staff close it when the table is done. Every device scanning that
table QR reads the same session and combined bill.

**Why chosen:** It is the only option that handles multiple guests, repeated
orders, new parties, and a reliable combined bill without guessing. The table QR
already identifies the table, so joining is automatic.

**Cost:** One new session table, one nullable order link, and a small amount of
session lifecycle logic.

### B. Roll-up by time window — rejected

Group orders by table and a time window such as "since the last bill request".
This needs less schema, but two parties can be merged, and there is no reliable
moment when a bill is closed. It also makes "request bill" ambiguous.

### C. Host-created group — rejected

One guest creates a group and shares a code. This gives more control but adds
friction, requires another token and screen, and does not work automatically
from the table QR. It also does not solve new parties as cleanly as sessions.

## Design

### Session lifecycle

- A session is created by the order-creation RPC when the first order for a
  table arrives and no usable open session exists.
- A session is **open** while `closed_at is null`.
- A session is **blocked** when it is open, stale (no activity for six hours),
  and still has active orders. A blocked table does not expose its old bill and
  cannot accept new orders or bill requests until staff clear the active orders.
- New orders for the same table reuse the newest open session.
- Staff close a session from the bills screen after the table is settled.
- A session can only be closed when it has no active orders (`new`, `preparing`,
  or `ready`). Staff must serve or cancel those orders first. This prevents
  active orders from disappearing behind a closed bill.
- A new order after closure creates a fresh session.
- If the newest open session has had no activity for **6 hours**, it is treated
  as stale. A stale session with no active orders is closed automatically by the
  next order, the public state read, or the bills screen. A stale session that
  still has active orders is **not** auto-closed: it blocks new orders for that
  table and is flagged for staff attention. This keeps active orders from
  disappearing behind a closed bill.
- `last_activity_at` is refreshed on every new order and on service requests
  that belong to a non-stale session. Requests made on a stale table are
  table-level only, are created with `session_id = null`, and do not revive the
  stale session.
- Closing a session resolves every active service request for that **table**,
  including waiter calls that were created without a session.

The public UI only ever reads the **open** session. After staff close a table,
the guest bill page no longer shows that table's previous orders, so the next
party cannot see the previous party's bill. A recent `closed_at` timestamp is
returned separately so the guest who just paid sees a short closed state without
any previous order data.

### Close/order concurrency

Session closing and order creation must serialise on the same table lock.

- Both paths take a transaction-level advisory lock keyed by the table id.
- Both paths re-read the session row with `for update` after taking the lock.
- `create_order` re-checks `closed_at` after the lock. If the session closed
  while it waited, it creates a new session. If the session is stale and still
  has active orders, it raises `TABLE_NEEDS_ATTENTION` instead of merging a new
  party into the old bill.
- `close_table_session` re-checks the session and active orders after the lock.
  If an order won the race, the close fails with `ACTIVE_ORDERS` and the staff
  member is told to serve or cancel it first.
- Authenticated users cannot update `table_sessions` directly; closing goes
  through the security-definer RPC.

This removes the close/order race that would otherwise put an order into a
closed session. It also keeps a forgotten stale table from silently merging two
parties.

### Service requests

Two request types:

- `waiter` — "Someone please come to this table."
- `bill` — "We are ready to pay."

Request states are `open`, `acknowledged`, and `resolved`.

Rules:

- A table can have at most one active request of each type.
- A duplicate request returns the existing active request instead of creating
  another.
- After a request is resolved, the same table/type can be requested again after
  a 60-second cooldown.
- A table may create at most 10 requests in any 10-minute window.
- A bill request requires an open, non-stale session. A waiter call can exist
  without an order/session, including on a blocked table.
- A request links to a session only when the session is open and not stale. A
  waiter call on a stale table is table-level only; it does not attach to the
  stale session or refresh its `last_activity_at`.
- Staff can acknowledge or resolve a request from the live orders screen.
- Service requests remain available when the cafe has paused new orders or the
  plan has expired, as long as the cafe and table are active. Guests still need
  service and a way to settle; plan expiry only blocks new orders.
- Requests are table-scoped, not per-guest. There is no guest identity.

### Combined bill

- The public bill is at `/m/[qrToken]/bill`.
- It lists every non-cancelled order in the open session, newest last.
- Each order shows its number, optional guest name, status, items, and stored
  subtotal/tax/total.
- The summary sums the stored values of non-cancelled orders. Cancelled orders
  are not charged.
- Customer notes are **not** shown on the public combined bill. Staff can still
  see notes in the kitchen board and staff bill detail.
- The bill page polls the table state every 10 seconds and refreshes on tab
  visibility.
- If the session disappears because staff closed it, the client shows a short
  "Table closed — thank you" state instead of the old bill. The server also
  returns `recentlyClosedAt` for a closed session within the last 15 minutes, so
  the closed state survives a reload.
- If no open session exists and there is no recent close, the page shows an
  empty state with a link back to the menu.
- If the table is blocked by a stale session with active orders, the page shows
  "Please ask staff to clear this table" instead of the previous bill.

### Public menu actions

A compact table-service strip appears below the menu header:

- "Call waiter" button.
- "Request bill" button, only when an open session exists.
- "Table bill · ₹X" link when a session exists.

The strip shows the current request state:

- Open waiter: "Waiter notified".
- Acknowledged waiter: "Staff on the way".
- Open bill: "Bill requested".
- Acknowledged bill: "Preparing your bill".
- Resolved: action becomes available again after the cooldown.

If the cafe is inactive, the strip is hidden. If ordering is paused or the plan
has expired, the strip stays available but the menu/cart ordering controls
remain disabled exactly as they are today. If the table is blocked by a stale
session with active orders, the strip shows only "Call waiter" and a short
"Please ask staff to clear this table" message; ordering and bill requests stay
blocked until staff clear it.

The order tracking page gains a "View table bill" link when the order belongs to
an open session. `getPublicOrderByToken` loads the order normally, then queries
`orders.session_id` and `table_sessions(id, closed_at)` separately and
optionally. It returns
`tableBillUrl` only when the session exists and is still open; if the session
query fails or the migration is missing, tracking still works with a null
`tableBillUrl`.

### Staff experience

**Live orders screen**

- A service-request panel sits above the kitchen columns.
- It shows table, request type, age, and status.
- Actions: Acknowledge, Resolve, and for bill requests "Open bill".
- New requests arrive through Supabase Realtime and show a toast. The panel also
  reconciles by polling every 30 seconds.
- The existing kitchen order flow is unchanged.

**Bills screen**

- New route: `/dashboard/bills`.
- Added to the owner and staff navigation.
- Shows open sessions with table label, opened time, last activity, order count,
  item count, and combined total.
- A bill request badge appears on the relevant table.
- Opening a session shows all orders, items, notes, and totals in a dialog.
- Staff can close the table after a confirmation. If active orders remain, the
  close is rejected with a clear message; staff must serve or cancel them first.
- Closing calls the `close_table_session` RPC. The database resolves the table's
  active service requests.
- The screen uses Realtime plus a 30-second reconciliation poll.
- Stale sessions with no active orders are closed before the list is loaded.
  Stale sessions with active orders stay visible with a "Needs attention"
  warning; staff must serve or cancel the orders before closing.

### Data model

New table `table_sessions`:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `cafe_id` | uuid | References `cafes`, cascade delete |
| `table_id` | uuid | References `cafe_tables`, cascade delete |
| `opened_at` | timestamptz | Defaults to now |
| `last_activity_at` | timestamptz | Defaults to now |
| `closed_at` | timestamptz | Null while open |
| `closed_by` | uuid | References `auth.users`, set null on delete |
| `created_at` | timestamptz | Defaults to now |

Constraints and indexes:

- Unique partial index on `table_id` where `closed_at is null`.
- Index on `(cafe_id, opened_at desc)` where `closed_at is null`.
- Index on `table_id`.

New column `orders.session_id`:

- Nullable uuid referencing `table_sessions(id)` on delete set null.
- Indexed.
- Existing orders are not backfilled.

New table `service_requests`:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `cafe_id` | uuid | References `cafes`, cascade delete |
| `table_id` | uuid | References `cafe_tables`, cascade delete |
| `session_id` | uuid | Nullable; references `table_sessions`, set null on delete |
| `type` | text | `waiter` or `bill` |
| `status` | text | `open`, `acknowledged`, or `resolved` |
| `created_at` | timestamptz | Defaults to now |
| `acknowledged_at` | timestamptz | Nullable |
| `resolved_at` | timestamptz | Nullable |
| `resolved_by` | uuid | Nullable; references `auth.users`, set null on delete |

Constraints and indexes:

- Check constraint on `type`.
- Check constraint on `status`.
- Unique partial index on `(table_id, type)` where status is `open` or
  `acknowledged`.
- Index on `(cafe_id, created_at desc)` for active requests.
- Index on `(table_id, created_at desc)` for the request rate limit.

### Database functions and triggers

**`create_order`** keeps its existing public signature and ACL, and adds
`session_id` to its JSON result.

Inside the transaction:

1. Validate the table and cafe as today.
2. Acquire the existing cafe order-number advisory lock.
3. Keep the existing per-table rate limit.
4. Acquire the table-session advisory lock keyed by the table id.
5. Select the newest open session for the table with `for update`.
6. If none, insert a new session.
7. If the session is stale and has no active orders, close it and insert a new
   one.
8. If the session is stale and still has active orders, raise
   `TABLE_NEEDS_ATTENTION` so a new party is not merged into an old bill.
9. Re-check that the selected session is still open; if not, create a new one.
10. Refresh `last_activity_at`.
11. Insert the order with `session_id`.
12. Insert order items and return the public token, order number, and session id.

The advisory lock prevents two simultaneous first orders from creating two open
sessions. The partial unique index is the final guard. The order API maps
`TABLE_NEEDS_ATTENTION` to a 409 with a clear "please ask staff" message.

**`close_table_session(p_session_id uuid)`**:

- Security definer; validates that `auth.uid()` is a member of the session's
  cafe.
- Reads the table id, takes the same table-session advisory lock, then selects
  the session `for update`.
- Rejects with `ACTIVE_ORDERS` if any order in the session is `new`,
  `preparing`, or `ready`.
- Sets `closed_at = now()` and `closed_by = auth.uid()`.
- The close trigger resolves active requests for the table.
- Granted to `authenticated`; direct updates to `table_sessions` are revoked.

**`close_stale_table_sessions(p_cafe_id uuid)`**:

- Security definer; granted only to `service_role` (used by the public state
  helper and the staff bills page).
- Loops open sessions for the cafe whose `last_activity_at` is older than six
  hours.
- Takes the same table-session advisory lock for each session, re-reads it
  `for update`, and re-checks the cutoff and active orders.
- Closes only sessions with no `new`/`preparing`/`ready` orders. `closed_at` is
  backdated to `last_activity_at + 6 hours`, so the stale session does not appear
  as a recent close. The close trigger resolves its active requests.
- Stale sessions with active orders are left open and surface as blocked.

**`create_service_request(p_qr_token text, p_type text)`**:

- Security definer; granted only to `service_role`.
- Validates the QR token, active table, active cafe, and request type.
- Takes the same table-session advisory lock, then selects the open session
  `for update`.
- Applies stale/blocked rules: a stale session with no active orders is closed
  first; a stale session with active orders stays blocked. `bill` requires an
  open, non-stale session and otherwise returns a structured `NO_OPEN_BILL`
  error (not an exception, so a stale close in the same call is not rolled
  back).
- A waiter call on a stale/blocked table is inserted with `session_id = null`.
- Returns the existing active request for a duplicate instead of inserting.
- Enforces the 60-second post-resolution cooldown and the 10-requests-per-10-
  minutes table limit.
- Inserts the request, refreshes `last_activity_at` only for a linked non-stale
  session, and returns `{ request, already_open }`.
- Handles a concurrent unique-index conflict by returning the existing active
  request.

**`acknowledge_service_request(p_request_id uuid)`** and
**`resolve_service_request(p_request_id uuid)`**:

- Security definer; validate cafe membership.
- Acknowledge only moves `open` to `acknowledged` and sets `acknowledged_at`.
- Resolve moves `open` or `acknowledged` to `resolved`, sets `resolved_at` and
  `resolved_by = auth.uid()`.
- Already-resolved requests are a no-op.
- Granted to `authenticated`; direct updates to `service_requests` are revoked.

**`table_sessions_resolve_requests` trigger**:

- Fires only when `closed_at` changes from null to non-null.
- Resolves every active request for the same table, including sessionless waiter
  calls.
- Sets `resolved_at` and `resolved_by` from the closing user.

### API routes

New public routes:

- `GET /api/tables/[qrToken]/state`
  - Returns `{ cafe, table, session, recentlyClosedAt, blocked, requests }`.
  - `cafe` contains only name, logo URL, and currency.
  - `table` contains only the label.
  - `session` contains non-cancelled orders, item names/quantities/line totals,
    order totals, optional guest names, and combined totals.
  - `blocked` is true when a stale session still has active orders. The session
    payload is null in that case, so the previous bill is not exposed. Waiter
    calls remain possible; bill requests are rejected until staff clear the
    active orders.
  - Never selects or returns customer notes, addresses, phone numbers, or other
    cafe data.
  - Returns 404 for an invalid or inactive table/cafe.
  - Calls `close_stale_table_sessions(cafe_id)` before reading. That RPC takes
    the table lock, re-checks the cutoff and active orders, and closes only
    stale sessions with no active orders. Stale sessions with active orders are
    left open and reported as `blocked`.
  - Re-checks the session's `closed_at` after loading its orders, so a staff
    close during the read cannot return the previous party's bill.
  - Returns `recentlyClosedAt` when the latest closed session was closed within
    15 minutes, except when `blocked` is true.
  - Uses the service-role client, no guest auth.
  - `Cache-Control: no-store`.

- `POST /api/tables/[qrToken]/requests`
  - Body: `{ "type": "waiter" | "bill" }`.
  - Validates the body, then calls the service-role-only
    `create_service_request(p_qr_token, p_type)` RPC. The RPC owns the table
    lock, stale/blocked decision, duplicate check, cooldown, and rate limit, so
    a request cannot attach to a session that is closing concurrently.
  - Requires an open, non-stale session for `bill`; a stale or blocked table
    returns 409.
  - Allows a waiter call on a stale/blocked table, created with
    `session_id = null`.
  - Returns the active request if one already exists.
  - Returns 429 during the post-resolution cooldown or when the table exceeds
    10 requests in 10 minutes.
  - Maps `NO_OPEN_BILL`, `COOLDOWN`, and `TOO_MANY` to clear client errors.
  - Uses the service-role client.

Existing order APIs are unchanged from the caller's perspective.

The public state endpoint is read-only and is polled at 10 seconds. The QR token
is the capability; the payload excludes notes and contact data. Request creation
has three server-side limits: one active request per type, a 60-second
post-resolution cooldown, and 10 requests per table per 10 minutes.

### Security and RLS

- Enable RLS on `table_sessions` and `service_requests`.
- Authenticated cafe members can select rows for their cafe.
- Authenticated users cannot insert, update, or delete `table_sessions`
  directly. Closing uses `close_table_session`.
- Authenticated users cannot insert, update, or delete `service_requests`
  directly. Handling uses the acknowledge/resolve RPCs.
- Anonymous users get no table privileges.
- The public API creates requests through the service-role-only
  `create_service_request` RPC after validating the QR token.
- `close_stale_table_sessions` and `create_service_request` are revoked from
  `public`, `anon`, and `authenticated`; only `service_role` may execute them.
- The combined bill is visible to anyone holding the table QR. This is the same
  trust model as placing an order at that table.
- `resolved_by` and `closed_by` use `on delete set null` so deleting a staff auth
  user never blocks.

### Realtime

Add `table_sessions` and `service_requests` to the `supabase_realtime`
publication alongside the existing `orders` table. Use the same
subscribe-plus-poll pattern already used by the kitchen board:

- Service requests: Realtime insert/update + 30-second poll.
- Bills: Realtime for sessions, orders, and requests + 30-second poll.

### Edge cases

- Two guests order at once: advisory lock and unique partial index guarantee one
  open session.
- Staff closes while a guest is ordering: the close/order lock serialises them.
  If the order wins, close is rejected until the order is served or cancelled.
  If close wins, the next order creates a new session.
- Staff closes with an open bill request: trigger resolves it.
- Staff closes while a guest requests service: `create_service_request` takes the
  same table lock, so the request either lands before the close and is resolved
  by the trigger, or sees the closed session and is stored table-level (waiter)
  or rejected (bill).
- Guest requests the same waiter twice: duplicate returns the existing active
  request; no duplicate alert.
- Guest requests a bill with no open session: 409 with a clear message.
- A stale session with no active orders is closed by the next order, by the
  public state read, or by the bills screen. Its active requests are resolved by
  the trigger.
- A stale session with active orders is not auto-closed. It blocks new orders
  and bill requests for that table, hides the old bill from the public state,
  and stays visible to staff with a "Needs attention" warning. A waiter call on
  the blocked table is stored without a session and does not revive it.
- A stale session with no active orders is closed by the request endpoint before
  a request is created. A waiter call from that table is stored without a
  session; a bill request returns 409.
- A cancelled order stays out of the combined bill and totals.
- A table is deleted: sessions cascade; orders keep history with `session_id`
  set null.
- The cafe is inactive: menu shows its existing inactive state and the service
  strip is hidden.
- The cafe is paused or plan-expired: service requests remain available, new
  orders remain blocked.
- A request is acknowledged but never resolved: it stays visible until staff
  resolve it or the table closes.
- A guest loses network: the client keeps the last known bill and retries on the
  next poll/visibility change.
- A guest reloads after paying: the closed state survives for 15 minutes through
  `recentlyClosedAt`.

### Accessibility and responsive behaviour

- Service actions are real buttons with accessible names and visible focus.
- Status is conveyed with text and icons, not colour alone.
- The service strip wraps on narrow screens and does not overlap the sticky cart
  bar.
- Dialogs trap focus and have titles/descriptions using the existing dialog
  primitives.
- Live request counts use `aria-live="polite"` where appropriate.
- The bills screen remains usable at 390 px with cards, not a wide table.

## Implementation Boundaries

Expected touch points:

- `supabase/migrations/002_table_sessions.sql`
- `lib/types.ts`
- `lib/table-session.ts` (pure summary/stale helpers)
- `lib/table-session.test.ts`
- `lib/table-session-server.ts` (public state, stale cleanup)
- `lib/orders.ts`
- `lib/validations.ts` (request schema)
- `app/api/tables/[qrToken]/state/route.ts`
- `app/api/tables/[qrToken]/requests/route.ts`
- `app/api/orders/route.ts` (return session id if useful; no caller change)
- `app/m/[qrToken]/page.tsx`
- `app/m/[qrToken]/bill/page.tsx`
- `components/menu/menu-client.tsx`
- `components/table/table-service.tsx`
- `components/table/table-bill.tsx`
- `components/orders/order-tracker.tsx`
- `components/dashboard/orders/kitchen-board.tsx`
- `components/dashboard/orders/service-requests.tsx`
- `app/(dashboard)/dashboard/orders/page.tsx`
- `app/(dashboard)/dashboard/bills/page.tsx`
- `components/dashboard/bills/bills-board.tsx`
- `components/dashboard/dashboard-shell.tsx`
- `lib/strings.ts`
- `README.md`

No changes to menu pricing, cart calculation, order history filters, admin, plan
banner, theme system, or the print page.

## Testing and Verification

Automated:

- Existing `npm test` suite stays green (18 tests).
- Add focused tests for:
  - Combined summary excludes cancelled orders.
  - Combined summary sums subtotal, tax, and total and counts items.
  - Stale-session detection at the six-hour boundary.
  - Empty session summary returns zeroes.
- `npm run lint`.
- `npm run build`.
- Apply the migration to the configured Supabase project and verify:
  - The partial unique index allows only one open session per table.
  - `create_order` reuses an open session and creates a new one after close.
  - A stale session with no active orders is closed and replaced by the next
    order.
  - A stale session with active orders blocks a new order with
    `TABLE_NEEDS_ATTENTION` and stays visible to staff.
  - A waiter call on a stale table (blocked or no active orders) is created
    without a session and does not refresh `last_activity_at`.
  - A bill request on a stale table returns 409.
  - A stale session with no active orders is closed by the request endpoint
    before the request is created.
  - `close_stale_table_sessions` closes only stale sessions with no active
    orders and backdates `closed_at`.
  - `close_table_session` rejects a session with active orders.
  - The close/order lock prevents an order from landing in a closed session.
  - The close/request lock prevents a request from attaching to a closing
    session.
  - Duplicate service requests return the existing row.
  - The request rate limits return 429.
  - Closing a session resolves its active requests, including sessionless
    waiter calls.
  - RLS blocks a non-member and allows a member of the cafe.
  - The public state endpoint does not return customer notes.
  - A stale session is not returned by the public state endpoint.
  - A close between the session read and the order read is not returned as an
    open bill.

Manual browser checks:

- Scan `/m/demotable001`, place an order, and confirm the table-service strip
  shows the combined bill.
- Open the same QR in a second browser profile, place another order, and confirm
  both orders appear in the combined bill.
- Call a waiter and request the bill; confirm the live orders screen shows both
  requests and the bill badge appears on `/dashboard/bills`.
- Acknowledge and resolve each request; confirm the guest UI updates.
- Close the table from `/dashboard/bills`; confirm the guest bill shows the
  closed state and the next order opens a fresh session.
- Try to close a table with an active order and confirm the close is rejected
  with a clear message.
- Force a stale session with an active order and confirm the public page shows
  the blocked state, a new order is rejected, and the bills screen flags it.
- Confirm cancelled orders are excluded from the combined total.
- Confirm the existing kitchen flow, order tracking, order history, menu, cart,
  theme, plan banners, and print page are unchanged.
- Check 390 px mobile layout for the menu strip, bill page, service panel, and
  bills dialog.
- Confirm service requests still work when ordering is paused and when the plan
  is expired, while new orders remain blocked.
- Clean up test orders/sessions and restore any temporary cafe state afterwards.

## Rollout

- Add one additive migration; no destructive changes.
- Existing orders keep `session_id = null` and remain visible in history.
- The feature is available immediately to all cafes after deployment.
- No new environment variables.
- If the migration is not applied, the new screens should fail closed rather than
  break existing ordering. The implementation should handle missing session
  tables gracefully during local setup.
- Payment collection, expenses, permissions, and branding remain for later
  slices.

## Decisions Left to the Builder

- Exact visual treatment of the service strip and request cards, provided they
  fit the existing warm/jade design system and stay usable at 390 px.
- Whether the bills detail uses one dialog with a scrollable order list or a
  dedicated detail route. A dialog is preferred for speed.
- Whether the kitchen service panel uses the existing notification sound in
  addition to a toast. Visual alerts are required; sound is optional.
- Exact copy for the closed-table and no-open-bill states.
- Whether the public bill shows a compact per-order breakdown or a single
  aggregated item list. Per-order breakdown is preferred for clarity.
