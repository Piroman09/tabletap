# Plan Expiry Warning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Warn cafe owners on their plan's last day and pause new orders after expiry, with manual renewal from `/admin`.

**Architecture:** Add a small pure plan-status helper, then use it in the dashboard layout, public menu/cart clients, and order API. No database changes: `cafes.plan_expires_at` is already the source of truth.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, Supabase, Vitest for pure helper tests.

**Spec:** `docs/superpowers/specs/2026-12-02-plan-expiry-warning-design.md`

## Global Constraints

- Use IST (`Asia/Kolkata`) for last-day and expired decisions.
- `plan_expires_at = null` means unlimited; never warn or block.
- Do not change the database schema or add online payments.
- Keep the menu visible after expiry; only new orders pause.
- Show the dashboard warning to owners only, not staff.
- Use the first address in `SUPER_ADMIN_EMAILS` as the support contact.
- Precedence when ordering is blocked: inactive > plan expired > paused.
- Keep existing messages for admin-deactivated and owner-paused cafes.

## Review Focus

- IST midnight boundary: last-day must become expired at 00:00 IST.
- Direct API bypass: an expired cafe must return `409` even if the UI is skipped.
- Menu visibility: expired menu still renders; add-to-cart and checkout are disabled.
- Renewal: extending the expiry date restores ordering without another change.
- Precedence: inactive wins over plan expired, and plan expired wins over paused.

---

### Task 1: Plan status helper and tests

**Files:**
- Create: `lib/plan.ts`
- Create: `lib/plan.test.ts`
- Modify: `package.json` (add `test` script and `vitest` dev dependency)
- Modify: `package-lock.json` via `npm install`

**Interfaces:**
- Produces:
  - `type PlanStatus = "none" | "active" | "last_day" | "expired"`
  - `isPlanExpired(planExpiresAt: string | null | undefined, now?: Date): boolean`
  - `planStatus(planExpiresAt: string | null | undefined, now?: Date): PlanStatus`
  - `type OrderingBlock = "inactive" | "plan_expired" | "paused" | null`
  - `orderingBlockReason(input: { isActive: boolean; isAcceptingOrders: boolean; planExpired: boolean }): OrderingBlock`

- [ ] **Step 1: Add Vitest**

Run:

```bash
npm install -D vitest
```

Add to `package.json` scripts:

```json
"test": "vitest run"
```

- [ ] **Step 2: Write the failing tests**

Create `lib/plan.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  isPlanExpired,
  orderingBlockReason,
  planStatus,
} from "./plan";

const now = new Date("2026-12-02T10:00:00+05:30");
const endOfToday = "2026-12-02T23:59:59.999+05:30";
const endOfTomorrow = "2026-12-03T23:59:59.999+05:30";
const endOfYesterday = "2026-12-01T23:59:59.999+05:30";

describe("isPlanExpired", () => {
  it("returns false when there is no plan", () => {
    expect(isPlanExpired(null, now)).toBe(false);
  });

  it("returns false before expiry", () => {
    expect(isPlanExpired(endOfTomorrow, now)).toBe(false);
  });

  it("returns true after expiry", () => {
    expect(isPlanExpired(endOfYesterday, now)).toBe(true);
  });

  it("returns true exactly at expiry", () => {
    expect(isPlanExpired(endOfToday, new Date(endOfToday))).toBe(true);
  });

  it("returns false for an invalid date", () => {
    expect(isPlanExpired("not-a-date", now)).toBe(false);
  });
});

describe("planStatus", () => {
  it("returns none when there is no plan", () => {
    expect(planStatus(null, now)).toBe("none");
  });

  it("returns active before the expiry date", () => {
    expect(planStatus(endOfTomorrow, now)).toBe("active");
  });

  it("returns last_day on the expiry date", () => {
    expect(planStatus(endOfToday, now)).toBe("last_day");
  });

  it("returns expired after the expiry date", () => {
    expect(planStatus(endOfYesterday, now)).toBe("expired");
  });

  it("changes from last_day to expired at IST midnight", () => {
    expect(planStatus(endOfToday, new Date("2026-12-02T23:59:00+05:30"))).toBe(
      "last_day",
    );
    expect(planStatus(endOfToday, new Date("2026-12-03T00:00:00+05:30"))).toBe(
      "expired",
    );
  });
});

describe("orderingBlockReason", () => {
  it("prefers inactive over everything else", () => {
    expect(
      orderingBlockReason({
        isActive: false,
        isAcceptingOrders: false,
        planExpired: true,
      }),
    ).toBe("inactive");
  });

  it("prefers plan expired over paused", () => {
    expect(
      orderingBlockReason({
        isActive: true,
        isAcceptingOrders: false,
        planExpired: true,
      }),
    ).toBe("plan_expired");
  });

  it("returns paused when only ordering is paused", () => {
    expect(
      orderingBlockReason({
        isActive: true,
        isAcceptingOrders: false,
        planExpired: false,
      }),
    ).toBe("paused");
  });

  it("returns null when ordering is allowed", () => {
    expect(
      orderingBlockReason({
        isActive: true,
        isAcceptingOrders: true,
        planExpired: false,
      }),
    ).toBe(null);
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test`

Expected: FAIL because `lib/plan.ts` does not exist.

- [ ] **Step 4: Implement `lib/plan.ts`**

Create `lib/plan.ts` with the five interfaces above. Import `istDateKey` from `./format`.

Rules:
- Invalid dates behave like no plan.
- `isPlanExpired` uses `expires.getTime() <= now.getTime()`.
- `planStatus` returns `expired` before checking the date, then `last_day` when
  `istDateKey(expires) === istDateKey(now)`, otherwise `active`.
- `orderingBlockReason` applies the precedence in this exact order:
  inactive, plan expired, paused, then `null`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test`

Expected: PASS, 14 tests.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json lib/plan.ts lib/plan.test.ts
git commit -m "feat: add plan expiry status helpers"
```

---

### Task 2: Owner dashboard warning

**Files:**
- Modify: `lib/strings.ts`
- Create: `components/dashboard/plan-banner.tsx`
- Modify: `app/(dashboard)/dashboard/layout.tsx`

**Interfaces:**
- Consumes: `planStatus` from Task 1.
- Produces: `PlanBanner({ planExpiresAt, supportEmail }: { planExpiresAt: string | null; supportEmail: string | null })`.

- [ ] **Step 1: Add the strings**

Add a top-level `plan` section to `lib/strings.ts`:

```ts
plan: {
  lastDayTitle: "Today is your last day",
  lastDayBody: "Contact us to renew and keep your cafe online.",
  expiredTitle: "Your plan has expired",
  expiredBody: "New orders are paused. Contact us to renew.",
  expiredOn: "Expired on",
  contact: "Contact to renew",
  menuPaused: "This cafe's plan has expired. Ordering is paused.",
},
```

- [ ] **Step 2: Create the banner**

Create `components/dashboard/plan-banner.tsx` as a server component (no
`"use client"`).

Behaviour:
- Return `null` when `planStatus` is `none` or `active`.
- Last day: amber styling, `Clock` icon, title `strings.plan.lastDayTitle`,
  body `strings.plan.lastDayBody`.
- Expired: red styling, `AlertTriangle` icon, title
  `strings.plan.expiredTitle`, body `strings.plan.expiredOn + " " +
  formatDate(planExpiresAt) + ". " + strings.plan.expiredBody`.
- If `supportEmail` exists, render a `mailto:` link using
  `mailto:${supportEmail}?subject=${encodeURIComponent("Renew my cafe plan")}`.
  Link text is `strings.plan.contact`.
- Keep the banner compact and full width inside the dashboard content.

- [ ] **Step 3: Wire the banner into the owner dashboard**

In `app/(dashboard)/dashboard/layout.tsx`:
- Compute the first support email from `SUPER_ADMIN_EMAILS`:
  split on commas, trim, filter empty, take the first, otherwise `null`.
- Inside `DashboardShell`, before `{children}`, render:
  `<PlanBanner planExpiresAt={context.cafe.plan_expires_at} supportEmail={supportEmail} />`
  only when `context.membership.role === "owner"`.

- [ ] **Step 4: Run lint**

Run: `npm run lint`

Expected: PASS.

- [ ] **Step 5: Manual check**

Using `/admin`, set the demo cafe's plan expiry to today. Open `/dashboard` and
confirm the amber banner. Set it to yesterday and confirm the red banner. Clear
the expiry and confirm no banner. Restore the original value.

- [ ] **Step 6: Commit**

```bash
git add lib/strings.ts components/dashboard/plan-banner.tsx "app/(dashboard)/dashboard/layout.tsx"
git commit -m "feat: warn cafe owners about plan expiry"
```

---

### Task 3: Pause public ordering after expiry

**Files:**
- Modify: `lib/types.ts`
- Modify: `lib/menu.ts`
- Modify: `components/menu/menu-client.tsx`
- Modify: `components/cart/cart-client.tsx`
- Modify: `app/api/orders/route.ts`

**Interfaces:**
- Consumes: `isPlanExpired`, `orderingBlockReason` from Task 1.
- `PublicMenuData` gains `planExpired: boolean`.
- `PublicMenuData["cafe"]` gains `plan_expires_at: string | null`.

- [ ] **Step 1: Expose the expiry state in the public menu**

In `lib/types.ts`:
- Add `"plan_expires_at"` to the `PublicMenuData["cafe"]` pick.
- Add `planExpired: boolean` to `PublicMenuData`.

In `lib/menu.ts`:
- Add `plan_expires_at` to the `cafes(...)` select.
- Import `isPlanExpired`.
- Return `planExpired: isPlanExpired(cafe.plan_expires_at)`.

- [ ] **Step 2: Block add-to-cart and checkout in the clients**

In both `components/menu/menu-client.tsx` and
`components/cart/cart-client.tsx`:
- Import `orderingBlockReason`.
- Replace the `canOrder` / `pausedMessage` logic with:

```ts
const block = orderingBlockReason({
  isActive: data.cafe.is_active,
  isAcceptingOrders: data.cafe.is_accepting_orders,
  planExpired: data.planExpired,
});
const canOrder = block === null;
const pausedMessage =
  block === "inactive"
    ? strings.menu.cafeInactive
    : block === "plan_expired"
      ? strings.plan.menuPaused
      : block === "paused"
        ? strings.menu.orderingPaused
        : null;
```

Keep the existing disabled states and cart submission guard.

- [ ] **Step 3: Block the order API**

In `app/api/orders/route.ts`:
- Add `plan_expires_at: string | null` to `CafeRow`.
- Add `plan_expires_at` to the cafe select.
- Import `isPlanExpired`, `orderingBlockReason`, and `strings`.
- Move the cafe fetch and block check before the per-table rate-limit query, so
  an expired cafe always gets `409` instead of `429`.
- Compute:

```ts
const block = orderingBlockReason({
  isActive: cafe.is_active,
  isAcceptingOrders: cafe.is_accepting_orders,
  planExpired: isPlanExpired(cafe.plan_expires_at),
});
```

- If `block === "plan_expired"`, return status `409` with
  `{ error: strings.plan.menuPaused }`.
- If `block` is `"inactive"` or `"paused"`, return the existing paused message.
- Keep the rest of the order flow unchanged.

- [ ] **Step 4: Run lint and build**

Run:

```bash
npm run lint
npm run build
```

Expected: both PASS.

- [ ] **Step 5: Manual check**

Using `/admin`, set the demo cafe's expiry to yesterday. Open
`/m/demotable001`:
- The menu is still visible.
- The plan-expired message appears.
- Add buttons are disabled.
- A direct `POST /api/orders` returns `409` with the plan-expired message:

```bash
curl -i -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  --data '{"qrToken":"demotable001","items":[{"menuItemId":"55555555-5555-5555-8555-555555555501","quantity":1}]}'
```

Set the expiry to tomorrow and confirm adding items and placing an order works
again. Clear the expiry and confirm ordering still works.

- [ ] **Step 6: Commit**

```bash
git add lib/types.ts lib/menu.ts components/menu/menu-client.tsx components/cart/cart-client.tsx app/api/orders/route.ts
git commit -m "feat: pause ordering when a cafe plan expires"
```

---

### Task 4: Documentation and final verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document the behaviour**

Add a short note to the README product/feature list and the manual checklist:
- Owners see a last-day warning on the dashboard.
- After expiry, the menu stays visible but new orders are paused until an admin
  extends the plan.
- Renewal is manual; there is no online payment.

- [ ] **Step 2: Final verification**

Run:

```bash
npm test
npm run lint
npm run build
```

Expected: all PASS.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document plan expiry behaviour"
```
