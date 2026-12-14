# TableTap

A multi-tenant QR menu and table-ordering app for small cafes.

Customers scan the QR code on their table, browse the menu on their phone, and
place a dine-in order without an app or a login. Orders appear immediately on a
live kitchen screen. Owners manage their menu, tables, QR codes, staff, and
sales from a dashboard, and the platform admin manages cafe subscriptions
manually.

## Features

- **Customer menu** at `/m/[qrToken]`: search, category filters, veg filter,
  out-of-stock states, tax-inclusive totals, and a localStorage cart.
- **Order tracking** at `/order/[publicToken]`: live status, itemised bill, and
  an "Order more" link.
- **Live kitchen screen** at `/dashboard/orders`: Realtime updates, sound and
  card highlighting for new orders, New → Preparing → Ready → Served flow,
  15-minute aging warnings, and a live waiter/bill request panel.
- **Shared table sessions**: every guest ordering at a table joins one open
  session. The table bill combines all orders, stays readable on each device,
  and is closed by staff once paid. A 6-hour stale fallback prevents abandoned
  sessions from blocking a table forever.
- **Waiter calls and bill requests** from the public menu, with a 60-second
  cooldown and per-table rate limits. Staff acknowledge or resolve requests from
  the kitchen screen; bill requests link straight to the table's bill.
- **Staff bills** at `/dashboard/bills`: all open table sessions, combined items
  and totals, active requests, and a close flow that refuses while an order is
  still new, preparing, or ready.
- **Role-based dashboard**: owners manage the team and cafe settings; managers
  run the dashboard, live orders, bills, history, menu, and tables; staff see
  live orders and bills; kitchen sees live orders only.
- **Owner dashboard**: today's stats, order history and filters, menu and
  category management with image uploads, tables and downloadable/printable QR
  codes, staff invites with role selection, and cafe settings.
- **Reports** at `/dashboard/reports`: owner-only Overview and Expenses tabs
  sharing an IST date range, interactive Recharts sales/expense, top-item,
  busy-hour, and category charts with text alternatives, table performance, and
  a manual expense ledger.
- **Super admin** at `/admin`: all cafes, owner email, 30-day order counts,
  active/inactive status, and plan expiry.
- **Plan expiry**: owners see a last-day renewal warning; after expiry the menu
  stays visible but new orders are paused until an admin extends the plan.
- **Appearance**: Light, Dark, and System themes across the app, with print
  output kept light.
- **Cafe branding**: owners choose one of six accessible menu accent presets
  for the public menu, cart, table bill, and order tracking. The existing logo
  is reused throughout the guest journey; dashboard, admin, and QR print stay
  TableTap-branded.
- **Security**: Row Level Security on every table, server-authoritative
  pricing, service role isolated to server-only code, random QR and public
  order tokens, zod validation, and a per-table order rate limit.

### Roles

| Role | Can use |
| --- | --- |
| Owner | Everything: dashboard, live orders, bills, history, reports, menu, tables, staff, and settings. Only owners can invite/change/remove team members, edit expenses, change cafe settings, or manage the plan. |
| Manager | Dashboard, live orders, bills, history, menu, tables, and QR print. No reports, expenses, staff, or settings. |
| Staff | Live orders and bills. |
| Kitchen | Live orders only. Kitchen can move an active order toward served or cancelled, but cannot read closed orders, close bills, or handle service requests. |

Enforcement is layered: navigation and pages hide or redirect unavailable
sections, server actions repeat the role check, and Postgres RLS/RPC checks
protect direct API access.

## Tech stack

- Next.js 14 App Router, React 18, TypeScript
- Tailwind CSS and shadcn/ui-style Radix primitives
- Supabase Postgres, Auth, Realtime, and Storage (`@supabase/ssr`)
- react-hook-form + zod
- Recharts for the interactive Reports charts, loaded only on that route
- `qrcode` + `jszip` for table QR downloads
- Vercel for hosting

## Prerequisites

- Node.js 20 or newer and npm
- A Supabase project
- A Vercel account for deployment (optional for local development)

## 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Open **Project Settings → API** and note:
   - Project URL
   - `anon` public key
   - `service_role` secret key
3. Keep the service role key on the server only. Never put it in a
   `NEXT_PUBLIC_*` variable or import `lib/supabase/admin.ts` from client code.

## 2. Run the database migrations

Run the files in order in the Supabase **SQL Editor**:

1. [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)
2. [`supabase/migrations/002_table_sessions.sql`](supabase/migrations/002_table_sessions.sql)
3. [`supabase/migrations/003_reports_expenses.sql`](supabase/migrations/003_reports_expenses.sql)
4. [`supabase/migrations/004_staff_roles.sql`](supabase/migrations/004_staff_roles.sql)
5. [`supabase/migrations/005_order_status_rpc.sql`](supabase/migrations/005_order_status_rpc.sql)
6. [`supabase/migrations/006_cafe_accent.sql`](supabase/migrations/006_cafe_accent.sql)

Or use the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

The migrations create:

- All application tables and indexes
- RLS policies and cafe-scoped helper functions
- The atomic `create_order` function, daily order numbering, and shared table
  session attachment
- Table sessions, combined bills, and the waiter/bill request RPCs
- The four roles (`owner`, `manager`, `staff`, `kitchen`), role helpers, and
  role-scoped RLS for menu, tables, orders, bills, requests, reports, expenses,
  staff, and storage. Manager writes are limited to menu, tables, and images;
  reports, expenses, staff, and settings stay owner-only.
- The kitchen-safe `update_order_status` RPC. Direct kitchen updates to a
  served/cancelled order would leave the new row outside the kitchen SELECT
  policy, so the validated security-definer function performs that transition.
- The cafe `accent_preset` column with six allowed values, a `forest` default,
  and an owner-updatable column grant. Existing cafes receive `forest`;
  managers and staff cannot change the accent.
- Manual `expenses` with owner-only RLS, plus the owner-scoped `cafe_report` RPC
  behind the Reports page
- The Realtime publication entries for `orders`, `table_sessions`, and
  `service_requests`, plus the replica identity and Realtime role grants needed
  for filtered and RLS-protected events
- The public `menu-images` storage bucket with a 2 MB limit and
  `image/jpeg`, `image/png`, and `image/webp` restrictions
- Storage policies that only allow owners and managers to write inside
  `<cafe_id>/`

Reports default to the last 30 days and accept ranges up to 366 days. The sales
trend groups longer ranges into weekly and then monthly buckets. Gross sales
include tax; profit is sales before tax minus logged expenses. The expense
ledger shows the 500 most recent entries in the range while totals still include
every entry.

If you apply the SQL manually, verify in the Supabase dashboard:

- **Database → Replication**: `supabase_realtime` includes `public.orders`,
  `public.table_sessions`, and `public.service_requests`. The migration attempts
  this, but the toggle must be on for live kitchen, request, and bills updates.
- **Storage**: the `menu-images` bucket is public. If you create it by hand,
  set the same 2 MB/file and MIME-type limits.
- **Authentication → Providers**: Email is enabled. Add
  `http://localhost:3000/auth/callback` (and the production equivalent later)
  to **Authentication → URL Configuration → Redirect URLs** so password-reset
  emails can return to the app.

## 3. Seed demo data (development only)

[`supabase/seed.sql`](supabase/seed.sql) creates:

- Demo owner: `demo@example.com` / `demo1234`
- Cafe: Demo Cafe
- Tables: `/m/demotable001` through `/m/demotable004`
- Three categories and ten menu items

Run the seed in the SQL Editor of a development project, or with the CLI after
`supabase start`:

```bash
supabase db reset
```

The seed writes an auth user directly, so **do not run it against a production
project**. Change the demo password before sharing an environment.

## 4. Environment variables

Copy the example file and fill in the values:

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. Used by browser and server clients, and to allow Supabase Storage images in `next/image`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public Supabase key. RLS still protects all data. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key used for public order creation, signup, staff management, and public menu loading. |
| `NEXT_PUBLIC_APP_URL` | Yes | Public origin used in QR links such as `http://localhost:3000` or `https://menu.example.com`. No trailing slash. |
| `SUPER_ADMIN_EMAILS` | No | Comma-separated platform-admin emails, for example `owner@example.com,ops@example.com`. |

`NEXT_PUBLIC_APP_URL` is embedded into generated QR codes. Set it to the real
public URL before generating or printing QR codes.

`next.config.mjs` reads `NEXT_PUBLIC_SUPABASE_URL` at build time to allow
Supabase Storage image URLs. Set it before building or restart the dev server
after changing it.

## 5. Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Demo login:

```text
demo@example.com
demo1234
```

Run the checks:

```bash
npm test
npm run lint
npm run build
```

### Appearance

Use the appearance control in **Settings** or any quick theme toggle to choose
Light, Dark, or System. The preference is per browser/device: it is stored in
`localStorage` under `tabletap-theme`, does not sync across devices, and applies
without a flash on reload. The public menu follows the customer's system
preference by default until they toggle it from the menu header. Printed QR
pages always render on white.

### Branding

Owners choose a **Menu accent** in **Settings**. It is saved on the cafe, not on
the owner's device, and appears on the public menu, cart, table bill, and order
tracking page. The six presets are Forest, Terracotta, Ocean, Plum, Amber, and
Ink; Forest is the default and matches the existing palette. Each preset has a
tuned shade for Light and Dark mode.

Branding uses the logo already uploaded in Settings. Dashboard, `/admin`, QR
print output, order status colours, and the TableTap logo keep the TableTap
palette. The accent is independent of the per-device Light/Dark/System setting.
Menu layout themes, custom hex colours, and custom domains are not part of this
slice.

## 6. Make yourself super admin

1. Add your login email to `SUPER_ADMIN_EMAILS` in `.env.local`:
   `SUPER_ADMIN_EMAILS=you@example.com`
2. Restart the dev server.
3. Sign up or log in with that email and open `/admin`.

The `/admin` layout and page both verify the signed-in email against
`SUPER_ADMIN_EMAILS` on the server. The admin actions repeat the check. Keep
this variable server-side and redeploy after changing it in Vercel.

## 7. Deploy to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the project at [vercel.com/new](https://vercel.com/new).
3. Add all five environment variables from the table above. Use the production
   Supabase URL and keys, and set `NEXT_PUBLIC_APP_URL` to the final domain.
4. Deploy.
5. In Supabase **Authentication → URL Configuration**, set the Site URL to the
   production domain and add `https://your-domain.com/auth/callback` to the
   redirect URLs so password-reset emails return to the app.
6. Visit the deployed site, sign in, and open the dashboard.
7. Open **Tables & QR codes**, download a QR, and scan it with a phone to
   confirm it points at the production URL.

Because the QR origin is taken from `NEXT_PUBLIC_APP_URL`, update it before you
print QR codes. Changing it later invalidates previously printed codes.

## 8. Manual end-to-end checklist

Run this after connecting a real Supabase project. The shared-session,
service-request, role, kitchen-board, and branding slices have been exercised
against the linked demo project; the rest of this checklist is the full
regression pass.

1. Sign up as a new owner; add 2 categories, 5 items, and 3 tables.
2. Open a table QR link on a phone; add items and place an order with a note.
3. Confirm the kitchen screen shows the order within a few seconds, plays the
   notification sound after **Enable sound**, and highlights the new card.
4. Move the order New → Preparing → Ready → Served and confirm the customer
   tracking page updates at each step.
5. Mark an item out of stock and confirm it cannot be added or ordered.
6. Change the price in the browser request and confirm the server ignores it
   and uses the database price.
7. Pause ordering in Settings and confirm the menu still renders with the
   paused message and order creation is blocked.
8. Set a cafe's plan expiry to today and confirm the owner dashboard shows the
   last-day warning. Set it to yesterday and confirm the menu stays visible but
   ordering is paused, including direct order requests. Extend the plan in
   `/admin` and confirm ordering resumes. Renewal is manual; there is no online
   payment flow.
9. Sign in as owner and invite one Manager, one Staff member, and one Kitchen
   member. Change a non-owner role, then remove one non-owner. The owner row
   must stay static. As owner, open every nav item, including Reports, Staff,
   and Settings.
10. Sign in as Manager. Confirm Dashboard, Live orders, Bills, History, Menu,
    and Tables work; Reports, Staff, and Settings redirect to the dashboard.
    Create/edit/delete a category, menu item (including an image), and table.
11. Sign in as Staff. Confirm only Live orders and Bills are in the nav; every
    other dashboard URL redirects to Live orders. Close a served table and
    acknowledge a service request.
12. Sign in as Kitchen. Confirm only Live orders is in the nav; every other
    dashboard URL redirects to Live orders. Move an order to served and confirm
    it disappears. Confirm the service-request panel is absent and kitchen
    cannot close a bill or acknowledge a request.
13. Sign in as a non-super-admin and confirm `/admin` is unavailable.
14. Confirm a cafe can never read or modify another cafe's rows. In Supabase,
    verify RLS is enabled on every public table and that the kitchen screen
    does not receive another cafe's Realtime events.
15. Request a password reset, open the email link, set a new password, and log
    in with it.
16. Run `npm test`, `npm run lint`, and `npm run build`; all must pass before
    deploying.

### Table session and service request checks

1. Open the same table QR link in two browser profiles. Place one order from
   each profile. Both guests should see the same combined bill total, and
   neither should see the other guest's private order note.
2. Request a waiter from one menu. The request should appear on
   `/dashboard/orders` for owner, manager, and staff without a reload, with a
   toast. The kitchen board must not show the request panel. Acknowledge it and
   confirm the guest sees **Staff on the way**. Resolve it and confirm the guest
   can request again after the cooldown.
3. Request the bill. Confirm the dashboard request panel shows the bill request
   and that **Open bill** goes to `/dashboard/bills`. Kitchen must not see it.
4. On the bills screen, try to close a table with a new, preparing, or ready
   order. Closing must be refused with an active-order message. Serve or cancel
   all orders, then close the table as owner, manager, or staff and confirm the
   guest bill is replaced by the recently-closed state and a new order starts a
   fresh session. Kitchen must be redirected away from bills.
5. Force `last_activity_at` more than 6 hours back while an order is still
   active. Confirm the table is blocked, a new order returns 409, and a waiter
   call is stored against the table without reviving the session. Serve the
   order and confirm the next state read closes the stale session and a new
   order opens a fresh one.
6. Check the public menu, bill, `/dashboard/orders`, and `/dashboard/bills` at
   390 px. There should be no horizontal overflow.

### Theme checks

1. In Settings, switch Light, Dark, and System. Confirm each change applies
   immediately, persists across reload, follows the OS in System mode, and
   produces no white flash on a hard reload in Dark.
2. Use every quick toggle (dashboard, admin, public menu, and landing) and
   confirm it matches Settings. Check text, muted text, buttons, links, focus
   rings, destructive alerts, plan banners, and status badges. Check dialogs,
   dropdowns, selects, toasts, disabled, hover, and empty states at desktop and
   ~390px mobile widths.
3. Visit `/`, the auth pages, dashboard, orders, bills, order history, menu,
   tables, staff, settings, `/admin`, a public menu and cart, the public bill,
   order tracking, and the error/not-found pages in both themes. Light mode
   should match the previous design apart from the new controls.
4. Open `/dashboard/tables/print` in Dark and check print preview: white sheet,
   dark QR, readable labels, and no plan banner. Scan a QR and confirm the public
   menu opens. Place and delete a test order, then restore the demo cafe's
   `plan_expires_at` to `null`.

### Branding checks

1. As owner, open **Settings → Menu accent**. Confirm all six presets are
   visible, Forest is selected, and the guest preview uses the current logo or
   the cafe initial.
2. Select each preset and confirm the preview's selected chip and Add capsule
   change together. Save Terracotta, reload, and confirm it persisted.
3. Open the public menu, cart, table bill, and order tracking in Light and Dark.
   Confirm the buttons, selected category chips, links, and focus rings use the
   same accent, the logo or initial is intact on the cart, and 390px has no
   horizontal overflow.
4. Confirm the dashboard, `/admin`, and `/dashboard/tables/print` remain
   TableTap green and print output stays white. The TableTap footer logo should
   not change colour.
5. Restore Forest after testing. Delete any test order, table session, or
   service request created for the check.

## Project structure

```text
app/                    Routes: public menu, auth, dashboard, admin, APIs
components/             UI primitives and feature components
lib/                    Supabase clients, auth, validation, formatting, strings
supabase/migrations/    Schema, RLS, database functions, Realtime, Storage
supabase/seed.sql       Development demo data
```

## Security notes

- All prices and totals are recalculated on the server from `menu_items` and
  `cafes.tax_percent`. Client prices are display-only.
- `POST /api/orders` and `POST /api/tables/[qrToken]/requests` are the public
  write paths. They use the service role after validating a table QR token and
  cafe status; orders enforce item availability, quantities, a limit of 5 per
  table per minute, and session/blocked-table rules. Requests enforce the
  60-second cooldown and 10-per-10-minute per-table limit.
- Public menu and order lookups use unguessable tokens and return only the
  requested cafe/order. Public table state omits customer notes.
- RLS denies anonymous table access. Anon grants are revoked in the migration.
- Staff can update active order status fields directly. Kitchen served and
  cancelled transitions go through the membership- and state-checked
  `update_order_status` RPC and then leave the kitchen's readable set. Table
  sessions are closed and service requests are acknowledged/resolved only
  through membership-checked RPCs; direct writes to those tables are revoked.
  Owners manage the team, cafe settings, expenses, and reports. Managers can
  write menu, table, and menu-image data only. Reports, expenses, staff, and
  settings are owner-only at both the page and RLS/RPC layers.
- Cafe settings writes are owner-only. The `cafes` update grant covers the
  profile fields plus `accent_preset`; billing and subscription fields such as
  `plan_expires_at` are not grantable to authenticated users and remain
  admin-managed.
- Uploads are restricted by size, MIME type, and the `<cafe_id>/` storage
  folder policy.

## Known limitations

- Production deployment and Vercel environment variables are not verified in
  this workspace. Re-run the manual checklist after deploying.
- Past orders keep their old table label only as long as the table exists.
  Deleting a table sets the order's `table_id` to `null` (`ON DELETE SET NULL`),
  so historical orders no longer show that table name. The delete confirmation
  says so.
- Orders placed before migration `002` have no table session. They remain in
  order history and staff order views, but are not included in
  `/dashboard/bills` or a combined public bill. Sessions begin with the first
  order placed after the migration.
- Subscription billing and customer online payments are intentionally out of
  scope for v1. Orders are pay-at-counter and cafe activation/expiry is managed
  manually in `/admin`. There is no online renewal flow; an admin extends
  `plan_expires_at` after an off-app payment.
- Reports reflect only the orders and expenses logged in this app. They are not
  an accounting, GST, or tax-filing system; use your accounting records for
  statutory filings.
- A user currently belongs to one cafe; the dashboard loads their first
  membership.
