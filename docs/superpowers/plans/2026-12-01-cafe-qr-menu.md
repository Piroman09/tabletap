# Cafe QR Menu & Ordering App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the multi-tenant cafe QR menu, ordering, kitchen display, owner dashboard, and super-admin app described in `D:\DDownloads\cafe-qr-menu-spec.md`.

**Architecture:** Next.js 14 App Router with server components for reads, server actions for owner mutations, and one public order-creation route that uses the Supabase service role. RLS isolates every cafe. The customer menu is rendered from a service-role server lookup by QR token; the kitchen screen uses Supabase Realtime under staff RLS. Customer order tracking polls the public order API every 10 seconds (anon realtime is intentionally blocked by RLS).

**Tech Stack:** Next.js 14.2 (TypeScript, App Router), Tailwind CSS 3.4, shadcn/ui-style components (Radix primitives, owned in `components/ui`), Supabase (Postgres, Auth, Realtime, Storage), `@supabase/ssr`, react-hook-form + zod, `qrcode`, `jszip`, `lucide-react`, `sonner`.

**Spec:** `D:\DDownloads\cafe-qr-menu-spec.md`

## Global Constraints

- Do not add features outside the spec; when ambiguous pick the simplest option and leave a `// TODO:`.
- Supabase is required for live E2E. This workspace has no Supabase project or credentials, so build against `.env.example` placeholders; verification here is `npm run build` + review. README documents wiring a real project.
- All tables use uuid PKs + `gen_random_uuid()` + `created_at timestamptz default now()`.
- RLS enabled on every table; no anon writes; service role only in server-only modules (`lib/supabase/admin.ts`).
- Prices are always recomputed server-side from DB rows; client price data is display-only.
- Order creation is atomic through the `create_order` Postgres function and is the only public write path.
- QR tokens and order public tokens use `crypto.randomBytes` (>= 12 chars).
- Currency is INR; format with `Intl.NumberFormat('en-IN')`; hide `.00` for whole amounts.
- Customer pages are mobile-first with >= 44px tap targets; light mode only; all UI strings live in `lib/strings.ts`.
- Staff can only see `/dashboard/orders`; owner-only pages and `/admin` are enforced server-side.
- Do not commit real secrets; `.env.local` is gitignored.

## Review Focus

- **Cross-cafe leakage:** a member of Cafe A must never read/update Cafe B's rows through UI, server action, RLS, or API. RLS helper functions and every mutation re-check cafe id.
- **Price tampering:** posting different prices must have no effect; totals come from `menu_items` and `cafes.tax_percent`.
- **Paused/inactive/out-of-stock ordering:** all three block order creation with clear messages, while the menu still renders.
- **QR/token edge cases:** invalid, inactive, or deleted table tokens show a friendly page; public order tokens reveal only that order.
- **Order-number race:** concurrent orders on the same day get distinct, sequential numbers via the DB function, and reset in Asia/Kolkata the next day.
- **Staff/owner authorization:** staff cannot open owner pages or admin, even by typing URLs; non-super-admin emails cannot open `/admin`.

---

### Task 1: Foundation, database, and design system

**Files:**
- Create: `.env.example`, `supabase/migrations/001_init.sql`, `supabase/seed.sql`
- Create: `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/admin.ts`, `middleware.ts`
- Create: `lib/types.ts`, `lib/format.ts`, `lib/strings.ts`, `lib/utils.ts`, `lib/auth.ts`, `lib/validations.ts`
- Create: `components/ui/{button,input,textarea,label,card,badge,dialog,select,switch,tabs,dropdown-menu,separator,skeleton,sonner}.tsx`
- Modify: `app/globals.css`, `tailwind.config.ts`, `app/layout.tsx`, `next.config.mjs`, `package.json`

**Interfaces:**
- Produces: `createClient()` (browser), `createSupabaseServerClient()` (cookie SSR), `createAdminClient()` (service role); domain types `Cafe`, `CafeTable`, `Category`, `MenuItem`, `Order`, `OrderItem`, `OrderStatus`, `SessionContext`; `formatCurrency`, `timeAgo`, `startOfTodayIST`, `cn`; `getSessionContext()` returning `{ user, membership, cafe } | null` and `requireOwner()`.
- DB produces: `is_cafe_member(uuid)`, `is_cafe_owner(uuid)`, `next_order_number(uuid)`, `create_order(...)`, `set_updated_at()` trigger.

**Steps:**
- [ ] Configure env placeholders, Supabase SSR clients, middleware session refresh + `/dashboard`/`/admin` protection, storage bucket and policies.
- [ ] Write migration with all tables, indexes, RLS policies, helper/order functions, realtime publication.
- [ ] Write seed: Demo Cafe, 4 tables, 3 categories, 10 items.
- [ ] Add shadcn-style UI primitives, brand tokens, fonts, toaster, 404.
- [ ] Verify `npm run build` compiles the shell.

### Task 2: Auth, signup/onboarding, dashboard shell

**Files:**
- Create: `app/(auth)/login/page.tsx`, `app/(auth)/signup/page.tsx`, `app/(auth)/forgot-password/page.tsx`, `app/(auth)/reset-password/page.tsx`, `app/(auth)/layout.tsx`
- Create: `app/auth/actions.ts`, `components/auth/*`, `app/(dashboard)/dashboard/layout.tsx`, `components/dashboard/sidebar.tsx`, `components/dashboard/user-menu.tsx`
- Create: `app/(dashboard)/dashboard/page.tsx` (placeholder stats until Task 8), `components/logo.tsx`

**Interfaces:**
- Consumes: Supabase clients, `getSessionContext`, `requireOwner`.
- Produces: server actions `signupAction`, `loginAction` (optional), `logoutAction`, `forgotPasswordAction`; role-aware dashboard shell.

**Steps:**
- [ ] Signup validates input, creates confirmed auth user via service role, unique cafe slug, cafe + owner membership, signs in, redirects to `/dashboard`.
- [ ] Login/logout/forgot/reset flows with friendly errors.
- [ ] Dashboard layout resolves membership; staff nav is Orders only; owner pages redirect staff to `/dashboard/orders`.
- [ ] Verify auth pages render and `npm run build` passes.

### Task 3: Menu management

**Files:**
- Create: `app/(dashboard)/dashboard/menu/page.tsx`, `app/(dashboard)/dashboard/menu/actions.ts`
- Create: `components/dashboard/menu/{category-list,category-dialog,item-form,item-list,image-upload}.tsx`

**Interfaces:**
- Consumes: `requireOwner`, `createClient`, storage bucket.
- Produces: actions for category create/rename/delete/toggle/reorder and item create/update/delete/toggle/reorder; client-side image compression to 800px + 2MB validation.

**Steps:**
- [ ] Category CRUD/reorder/hide with owner-only server actions and revalidation.
- [ ] Item CRUD with category, price, veg flag, availability, description, image upload.
- [ ] Empty states, inline availability toggle, optimized images via `next/image`.
- [ ] Verify build and storage path `<cafe_id>/...`.

### Task 4: Tables and QR codes

**Files:**
- Create: `app/(dashboard)/dashboard/tables/page.tsx`, `app/(dashboard)/dashboard/tables/actions.ts`, `app/(dashboard)/dashboard/tables/print/page.tsx`
- Create: `components/dashboard/tables/{tables-manager,qr-card,download-all}.tsx`

**Interfaces:**
- Produces: table actions (create with 12-char `qr_token`, rename, delete, toggle active); QR URL `${NEXT_PUBLIC_APP_URL}/m/${qr_token}`; PNG download, ZIP download, A4 print grid.

**Steps:**
- [ ] Table CRUD and QR preview/download.
- [ ] Download all as ZIP via `qrcode` + `jszip`.
- [ ] Print page with cafe name, table label, QR, A4 print CSS.
- [ ] Verify tokens are unique/random and build passes.

### Task 5: Customer menu and cart

**Files:**
- Create: `app/m/[qrToken]/page.tsx`, `app/m/[qrToken]/cart/page.tsx`, `app/order/[publicToken]/page.tsx` (placeholder until Task 6)
- Create: `components/menu/{menu-client,item-card,category-tabs,cart-bar,veg-mark}.tsx`
- Create: `components/cart/{cart-client,cart-line}.tsx`
- Create: `lib/cart.ts`, `app/api/menu/[qrToken]/route.ts` if needed

**Interfaces:**
- Consumes: service-role public menu loader, `formatCurrency`, cart localStorage keyed by `qrToken`.
- Produces: menu rendering with search, veg filter, sticky categories, qty steppers, paused/invalid states, floating cart bar, cart page.

**Steps:**
- [ ] Server-load table/cafe/categories/items only; do not expose owner data.
- [ ] Client menu interactions and localStorage cart with try/catch.
- [ ] Cart review, name/note fields, paused/empty states.
- [ ] Verify invalid QR and paused-cafe states, build passes.

### Task 6: Order creation and tracking

**Files:**
- Create: `app/api/orders/route.ts`, `app/api/orders/[publicToken]/route.ts`
- Create: `components/orders/order-tracker.tsx`
- Modify: `supabase/migrations/001_init.sql`

**Interfaces:**
- Consumes: `createAdminClient`, `orderSchema`, `create_order` RPC.
- Produces: `POST /api/orders` returning `{ publicToken, orderNumber }`; `GET /api/orders/[publicToken]`; tracking page polling every 10s.

**Steps:**
- [ ] Zod validation, table/cafe/item checks, server totals, 5/min per-table rate limit.
- [ ] Atomic RPC inserts order + item snapshots with public token and daily order number.
- [ ] Cart submit clears storage and redirects to tracking.
- [ ] Tracking shows status stepper, items, totals, pay-at-counter, order-more.
- [ ] Verify tampered price is ignored by review and build passes.

### Task 7: Kitchen display

**Files:**
- Create: `app/(dashboard)/dashboard/orders/page.tsx`, `components/dashboard/orders/{order-board,order-card,live-indicator,sound-toggle}.tsx`
- Create: `lib/use-orders-realtime.ts`
- Create: `public/notification.mp3` (generated chime)

**Interfaces:**
- Consumes: `createClient`, `Order`/`OrderItem` types.
- Produces: realtime kanban New/Preparing/Ready with status mutations, cancel confirmation, sound/highlight for new orders, aging amber, live/reconnecting state, mobile tabs.

**Steps:**
- [ ] Initial server fetch with table labels and items.
- [ ] Realtime subscribe filtered by cafe id, refetch on events, reconnect indicator, fallback poll.
- [ ] Status buttons, cancel confirm, sound enable + playback, 15-minute aging.
- [ ] Verify build and manual RLS review.

### Task 8: Dashboard stats, history, staff, settings

**Files:**
- Create: `app/(dashboard)/dashboard/orders/history/page.tsx`
- Create: `app/(dashboard)/dashboard/staff/page.tsx`, `actions.ts`, `components/dashboard/staff/*`
- Create: `app/(dashboard)/dashboard/settings/page.tsx`, `actions.ts`, `components/dashboard/settings/settings-form.tsx`
- Modify: `app/(dashboard)/dashboard/page.tsx`

**Interfaces:**
- Produces: today's orders/sales/AOV/top-5, onboarding checklist; history filters (date range, status) + details; staff invite/remove; settings update incl. logo, tax, ordering pause.

**Steps:**
- [ ] Stats queries scoped to cafe + IST day, excluding cancelled sales.
- [ ] History server filters and order detail.
- [ ] Staff invite via admin createUser with temp password / existing user lookup; remove membership; owner protected.
- [ ] Settings server action with owner check and image upload.
- [ ] Verify build and staff route guards.

### Task 9: Super admin and landing page

**Files:**
- Create: `app/admin/page.tsx`, `app/admin/actions.ts`, `components/admin/cafe-table.tsx`
- Replace: `app/(public)/page.tsx` (move landing from root), `app/page.tsx` redirect or landing
- Create: `app/(public)/layout.tsx`

**Interfaces:**
- Produces: super-admin check against `SUPER_ADMIN_EMAILS` server-side; cafe list with owner email, created date, 30-day order count, active toggle, expiry date; landing page with product/pricing/contact.

**Steps:**
- [ ] Server-side admin gate + service-role cafe queries and actions.
- [ ] Landing page with pricing and get-started CTA.
- [ ] Verify deactivation blocks ordering and non-admin gets 404/redirect.

### Task 10: Polish, docs, and verification

**Files:**
- Create: `README.md`, `.env.example`, `app/not-found.tsx`, `app/error.tsx`, `app/loading.tsx`
- Modify: metadata, landing SEO, responsive styles

**Steps:**
- [ ] Loading skeletons, empty/error states, mobile nav checks, 404.
- [ ] README: Supabase setup, migration/seed, realtime, storage bucket, env, local run, Vercel, super-admin setup, manual test checklist.
- [ ] Generate notification sound, run `npm run lint` and `npm run build`; fix all errors.
- [ ] Report what could not be verified without Supabase credentials.
