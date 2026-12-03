# Plan expiry warning — design

## Intent

Give cafe owners a clear last-day warning and pause new orders after their plan
expires, while keeping the menu visible. Renewal stays manual: after payment
outside the app, the platform admin extends the expiry date from `/admin`.

## Goals

- On the last day (IST), the cafe owner sees a prominent warning on every owner
  dashboard page.
- After expiry, the owner sees an expired warning. Customers can still view the
  menu, but cannot place new orders.
- Existing orders, the kitchen screen, and order tracking keep working.
- Extending the expiry date in `/admin` restores ordering immediately.
- No payment integration and no database schema change.

## Non-goals

- Online payment or automatic recharge.
- Invoices, receipts, taxes, or automatic plan changes.
- Blocking dashboard access or menu editing after expiry.
- Showing the last-day warning to staff or customers.

## Behaviour

- `plan_expires_at = null` means no expiry.
- **Last day:** `plan_expires_at` is on today's IST date and has not passed.
  - Owner dashboard shows an amber banner:
    "Today is your last day. Contact us to renew and keep your cafe online."
  - Ordering is still allowed until the end of the day.
- **Expired:** `plan_expires_at` is before now.
  - Owner dashboard shows a red banner:
    "Your plan expired on {date}. New orders are paused. Contact us to renew."
  - Customers see the menu with:
    "This cafe's plan has expired. Ordering is paused."
  - Add-to-cart and checkout are disabled.
  - `POST /api/orders` returns `409` with the plan-expired message.
- Both banners link to a `mailto:` address using the first email in
  `SUPER_ADMIN_EMAILS`. No new environment variable.
- The dashboard warning is shown to owners only, not staff.
- Precedence when several reasons block ordering:
  1. Cafe deactivated by admin (`is_active = false`)
  2. Plan expired
  3. Owner paused ordering (`is_accepting_orders = false`)
- The admin can extend the expiry from `/admin`. If the cafe was also
  deactivated, the admin must still reactivate it.

## Implementation outline

- Add a shared `lib/plan.ts` helper with:
  - `isPlanExpired(planExpiresAt, now?)`
  - `planStatus(planExpiresAt, now?)` returning `none`, `active`, `last_day`,
    or `expired`, using IST dates.
- Add user-facing strings to `lib/strings.ts`.
- Render a server-side `PlanBanner` inside the dashboard layout for owners.
- Include `plan_expires_at` when loading the public menu and expose a computed
  `planExpired` flag in `PublicMenuData`.
- Include plan expiry in `canOrder` and the paused message in both menu and cart
  clients.
- Include and check `plan_expires_at` in `POST /api/orders`.
- No migration; the column already exists.

## Verification

- Set expiry to today: amber banner appears, ordering still works.
- Set expiry to yesterday: red banner appears, menu is visible, add/checkout is
  disabled, and the order API returns `409`.
- Extend expiry to a future date: banner disappears and ordering works again.
- Leave expiry empty: no banner and no blocking.
- Run lint and build.

## Decisions

- Manual renewal only; no online payment in this version.
- Use the first super-admin email as the support contact.
- Keep the dashboard and menu accessible after expiry; only new orders pause.
- Use IST everywhere, matching the existing admin expiry date handling.
