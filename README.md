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
  card highlighting for new orders, New → Preparing → Ready → Served flow, and
  15-minute aging warnings.
- **Owner dashboard**: today's stats, order history and filters, menu and
  category management with image uploads, tables and downloadable/printable QR
  codes, staff invites, and cafe settings.
- **Super admin** at `/admin`: all cafes, owner email, 30-day order counts,
  active/inactive status, and plan expiry.
- **Plan expiry**: owners see a last-day renewal warning; after expiry the menu
  stays visible but new orders are paused until an admin extends the plan.
- **Appearance**: Light, Dark, and System themes across the app, with print
  output kept light.
- **Security**: Row Level Security on every table, server-authoritative
  pricing, service role isolated to server-only code, random QR and public
  order tokens, zod validation, and a per-table order rate limit.

## Tech stack

- Next.js 14 App Router, React 18, TypeScript
- Tailwind CSS and shadcn/ui-style Radix primitives
- Supabase Postgres, Auth, Realtime, and Storage (`@supabase/ssr`)
- react-hook-form + zod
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

## 2. Run the database migration

Run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) in
the Supabase **SQL Editor**, or use the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

The migration creates:

- All application tables and indexes
- RLS policies and cafe-scoped helper functions
- The atomic `create_order` function and daily order numbering
- The Realtime publication entry for `orders`
- The public `menu-images` storage bucket with a 2 MB limit and
  `image/jpeg`, `image/png`, and `image/webp` restrictions
- Storage policies that only allow owners to write inside `<cafe_id>/`

If you apply the SQL manually, verify in the Supabase dashboard:

- **Database → Replication**: `supabase_realtime` includes `public.orders`.
  The migration attempts this, but the toggle must be on for live kitchen
  updates.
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

Run this after connecting a real Supabase project. It has not been executed in
this workspace because no Supabase credentials were available during the
build.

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
9. Sign in as staff and confirm only `/dashboard/orders` is available; typing
   an owner URL redirects away.
10. Sign in as a non-super-admin and confirm `/admin` is unavailable.
11. Confirm a cafe can never read or modify another cafe's rows. In Supabase,
    verify RLS is enabled on every public table and that the kitchen screen
    does not receive another cafe's Realtime events.
12. Request a password reset, open the email link, set a new password, and log
    in with it.
13. Run `npm test`, `npm run lint`, and `npm run build`; all must pass before
    deploying.

### Theme checks

1. In Settings, switch Light, Dark, and System. Confirm each change applies
   immediately, persists across reload, follows the OS in System mode, and
   produces no white flash on a hard reload in Dark.
2. Use every quick toggle (dashboard, admin, public menu, and landing) and
   confirm it matches Settings. Check text, muted text, buttons, links, focus
   rings, destructive alerts, plan banners, and status badges. Check dialogs,
   dropdowns, selects, toasts, disabled, hover, and empty states at desktop and
   ~390px mobile widths.
3. Visit `/`, the auth pages, dashboard, orders, order history, menu, tables,
   staff, settings, `/admin`, a public menu and cart, order tracking, and the
   error/not-found pages in both themes. Light mode should match the previous
   design apart from the new controls.
4. Open `/dashboard/tables/print` in Dark and check print preview: white sheet,
   dark QR, readable labels, and no plan banner. Scan a QR and confirm the public
   menu opens. Place and delete a test order, then restore the demo cafe's
   `plan_expires_at` to `null`.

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
- `POST /api/orders` is the only public write path. It uses the service role
  after validating a table QR token, cafe active status, item availability,
  quantities, and a limit of 5 orders per table per minute.
- Public menu and order lookups use unguessable tokens and return only the
  requested cafe/order.
- RLS denies anonymous table access. Anon grants are revoked in the migration.
- Staff can update only order status fields. Owners manage their own cafe.
- Uploads are restricted by size, MIME type, and the `<cafe_id>/` storage
  folder policy.

## Known limitations

- **Live verification was not possible here.** This workspace has no Supabase
  project or credentials. Compilation, linting, and code review were used as
  the verification gate; database, Auth, Realtime, Storage, seed execution,
  mobile testing, and Vercel deployment still need the manual checklist above.
- Past orders keep their old table label only as long as the table exists.
  Deleting a table sets the order's `table_id` to `null` (`ON DELETE SET NULL`),
  so historical orders no longer show that table name. The delete confirmation
  says so.
- Subscription billing and customer online payments are intentionally out of
  scope for v1. Orders are pay-at-counter and cafe activation/expiry is managed
  manually in `/admin`. There is no online renewal flow; an admin extends
  `plan_expires_at` after an off-app payment.
- A user currently belongs to one cafe; the dashboard loads their first
  membership.
