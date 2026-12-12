# Staff Roles and Granular Permissions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add owner, manager, staff, and kitchen roles so an owner can delegate day-to-day work without exposing reports, expenses, staff management, settings, or bill handling to the wrong people.

**Architecture:** Add one additive migration with a widened role constraint, role helpers, manager write policies, and billing/kitchen RLS boundaries. Server-side role gates and role-aware navigation use a small shared permission module; the Staff page owns invite, role-change, and removal. Kitchen hides the service-request panel and sees active orders only.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, Supabase Postgres/Auth/RLS, Tailwind CSS, Radix `Select`/`Dialog`/`Badge`, react-hook-form + zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-staff-roles-design.md`

## Global Constraints

- Work in the existing checkout at `D:\opencode\cafe-qr-menu`, not a worktree. The approved design is `docs/superpowers/specs/2026-12-11-staff-roles-design.md`.
- Create and use the feature branch `feat/staff-roles`; do not merge to `master` until the whole-branch review passes.
- Add exactly one migration: `supabase/migrations/004_staff_roles.sql`. Do not edit migrations `001`, `002`, or `003`.
- Four roles only: `owner`, `manager`, `staff`, `kitchen`. Existing `staff` rows must keep working with no backfill.
- Owner sees everything. Manager sees Dashboard, Live orders, Bills, Order history, Menu, Tables; not Reports, expenses, Staff, or Settings. Staff sees Live orders and Bills. Kitchen sees Live orders only.
- Role gates are server-side. Sensitive writes and operations are also enforced by RLS/RPCs, not only navigation.
- Preserve public menu/order flow, table sessions, combined bills, reports, plan expiry, admin, QR print, and light/dark behavior.
- Payments remain parked. Branding, menu themes, and custom domains are a separate workstream.
- Baseline is 42 passing Vitest tests. Every task ends with its focused test/verification and the gates named in that task.
- Do not run `next build` while the dev server is running against the same `.next` directory.
- Do not run `git clean -fdx`; `.superpowers` is ignored scratch and must survive.
- The Demo Cafe ID is `22222222-2222-2222-8222-222222222222`; demo owner ID is `11111111-1111-1111-8111-111111111111`; table tokens are `demotable001`–`demotable004`. Do not delete `SRH` or `HEADD`, or their data.
- Browser-test memberships, orders, sessions, requests, and expenses must be cleaned up. Restore Demo Cafe to 0 orders/sessions/requests/expenses, accepting orders, and `plan_expires_at = null`.
- Apply the database migration with `npx supabase db push --linked --yes` when the project is linked. If the CLI cannot reach the project, paste `004_staff_roles.sql` into the Supabase SQL Editor. Verify with `npx supabase db query --remote --read-only "<SQL>"` or the SQL Editor.
- Do not commit scratch scripts or credentials under `.superpowers/`.

## Review Focus

1. **Role escalation:** a manager must not reach Reports, expenses, Staff, or Settings; Staff and Kitchen must not reach manager pages; only the owner can invite, change roles, or remove members. Tests live in Tasks 3, 4, and 5.
2. **Kitchen isolation:** Kitchen must not read table sessions, service requests, served/cancelled orders, or order items for served/cancelled orders, and must not close a bill or resolve a request through an RPC. Tests live in Task 5.
3. **Manager write boundary:** Manager menu/category/table/image writes must work, while cafe settings, staff rows, expenses, and `cafe_report` stay owner-only. Tests live in Tasks 3 and 5.
4. **Owner continuity:** the owner row cannot be demoted or removed; existing Staff members keep their current behavior; role changes are visible and restore on failure. Tests live in Task 4.
5. **Navigation and redirects:** each role lands on the right home, kitchen has no dead bill or request links, and desktop/mobile/dark layouts remain usable. Tests live in Tasks 3, 5, and 6.

---

## File Structure

Create:

- `lib/permissions.ts` — role type helpers, role sets, role homes.
- `lib/permissions.test.ts` — pure role tests.
- `supabase/migrations/004_staff_roles.sql` — role constraint, helpers, RLS, RPC checks.
- `components/dashboard/staff/staff-role-select.tsx` — inline role-change control.

Modify:

- `lib/types.ts` — `MemberRole`.
- `lib/validations.ts` — staff invite/update schemas.
- `lib/validations.test.ts` — role schema tests.
- `lib/auth.ts` — `requireRole`, `requireManager`.
- `components/dashboard/dashboard-shell.tsx` — role-aware navigation and logo home.
- `components/dashboard/staff/staff-manager.tsx` — role labels and inline select.
- `components/dashboard/staff/staff-invite-dialog.tsx` — role choice.
- `app/(dashboard)/dashboard/staff/actions.ts` — invite with role, update role, remove non-owner.
- `app/(dashboard)/dashboard/page.tsx` — manager gate.
- `app/(dashboard)/dashboard/bills/page.tsx` — billing gate.
- `app/(dashboard)/dashboard/orders/page.tsx` — all-member gate and kitchen request handling.
- `app/(dashboard)/dashboard/orders/history/page.tsx` — manager gate.
- `app/(dashboard)/dashboard/menu/page.tsx` — manager gate.
- `app/(dashboard)/dashboard/tables/page.tsx` — manager gate.
- `app/(dashboard)/dashboard/tables/print/page.tsx` — manager gate.
- `app/(dashboard)/dashboard/menu/actions.ts` — manager gate.
- `app/(dashboard)/dashboard/tables/actions.ts` — manager gate.
- `components/dashboard/orders/kitchen-board.tsx` — hide requests for kitchen.
- `lib/strings.ts` — role names and staff-management copy.
- `README.md` — migration, roles, security notes, manual checklist.

Do not change `app/(dashboard)/dashboard/reports/page.tsx`, `reports/actions.ts`, `settings/page.tsx`, `settings/actions.ts`, or `staff/page.tsx` access gates; they remain owner-only. The staff page itself only changes if a prop or import requires it.

---

## Setup

- [ ] **Step 1: Confirm the starting point**

Run:

```powershell
git status --short
git log --oneline -3
```

Expected: HEAD is `6826541 fix: harden reports actions and chart layout`; the only changes are the approved spec and this plan. Do not proceed if unrelated work is modified.

- [ ] **Step 2: Create the feature branch**

```powershell
git switch -c feat/staff-roles
```

If the branch already exists, switch to it and confirm it is based on `6826541`.

- [ ] **Step 3: Commit the approved spec and plan**

```powershell
git add docs/superpowers/specs/2026-12-11-staff-roles-design.md docs/superpowers/plans/2026-12-12-staff-roles.md
git commit -m "docs: add staff roles design and plan"
```

Expected: one docs commit containing only the spec and plan.

---

## Task 1: Role Model, Permission Sets, and Validation

**Files:**

- Modify: `lib/types.ts`
- Create: `lib/permissions.ts`
- Create: `lib/permissions.test.ts`
- Modify: `lib/validations.ts`
- Modify: `lib/validations.test.ts`

### Interfaces

`lib/types.ts` exports:

```ts
export type MemberRole = "owner" | "manager" | "staff" | "kitchen";
```

`lib/permissions.ts` exports:

```ts
export const STAFF_ROLES = ["manager", "staff", "kitchen"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const OWNER_ROLES = ["owner"] as const;
export const MANAGER_ROLES = ["owner", "manager"] as const;
export const BILLING_ROLES = ["owner", "manager", "staff"] as const;
export const ALL_ROLES = ["owner", "manager", "staff", "kitchen"] as const;

export function roleHome(
  role: MemberRole,
): "/dashboard" | "/dashboard/orders";

export function hasRole(
  role: MemberRole,
  allowed: readonly MemberRole[],
): boolean;
```

`lib/validations.ts` exports:

```ts
export const staffRoleSchema = z.enum(STAFF_ROLES);

export const staffInviteSchema = z.object({
  email: emailSchema,
  role: staffRoleSchema.default("staff"),
});

export const staffRoleUpdateSchema = z.object({
  id: z.string().uuid(),
  role: staffRoleSchema,
});
```

### Steps

- [ ] **Step 1: Write the failing role tests**

Create `lib/permissions.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  ALL_ROLES,
  BILLING_ROLES,
  MANAGER_ROLES,
  OWNER_ROLES,
  STAFF_ROLES,
  hasRole,
  roleHome,
} from "./permissions";
import type { MemberRole } from "./types";

describe("staff role model", () => {
  it("maps each role to its home", () => {
    expect(roleHome("owner")).toBe("/dashboard");
    expect(roleHome("manager")).toBe("/dashboard");
    expect(roleHome("staff")).toBe("/dashboard/orders");
    expect(roleHome("kitchen")).toBe("/dashboard/orders");
  });

  it("keeps kitchen out of billing and manager sets", () => {
    expect(hasRole("kitchen", BILLING_ROLES)).toBe(false);
    expect(hasRole("kitchen", MANAGER_ROLES)).toBe(false);
    expect(hasRole("kitchen", ALL_ROLES)).toBe(true);
  });

  it("gives managers operational access but not owner-only access", () => {
    expect(hasRole("manager", MANAGER_ROLES)).toBe(true);
    expect(hasRole("manager", BILLING_ROLES)).toBe(true);
    expect(hasRole("manager", OWNER_ROLES)).toBe(false);
  });

  it("exposes the exact role sets", () => {
    expect(STAFF_ROLES).toEqual(["manager", "staff", "kitchen"]);
    expect(OWNER_ROLES).toEqual(["owner"]);
    expect(MANAGER_ROLES).toEqual(["owner", "manager"]);
    expect(BILLING_ROLES).toEqual(["owner", "manager", "staff"]);
    expect(ALL_ROLES).toEqual([
      "owner",
      "manager",
      "staff",
      "kitchen",
    ]);
  });

  it("types every role", () => {
    const roles: MemberRole[] = ["owner", "manager", "staff", "kitchen"];
    expect(roles).toHaveLength(4);
  });
});
```

Add to `lib/validations.test.ts`:

```ts
import {
  staffInviteSchema,
  staffRoleUpdateSchema,
} from "./validations";

describe("staff role schemas", () => {
  it("defaults an invite to staff", () => {
    const result = staffInviteSchema.safeParse({
      email: "team@example.com",
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.role).toBe("staff");
  });

  it("accepts manager, staff, and kitchen", () => {
    for (const role of ["manager", "staff", "kitchen"]) {
      expect(
        staffInviteSchema.safeParse({
          email: "team@example.com",
          role,
        }).success,
      ).toBe(true);
    }
  });

  it("rejects owner and unknown roles", () => {
    for (const role of ["owner", "cook", ""]) {
      expect(
        staffInviteSchema.safeParse({
          email: "team@example.com",
          role,
        }).success,
      ).toBe(false);
    }
  });

  it("requires a uuid and a valid role for updates", () => {
    expect(
      staffRoleUpdateSchema.safeParse({
        id: "not-a-uuid",
        role: "manager",
      }).success,
    ).toBe(false);
    expect(
      staffRoleUpdateSchema.safeParse({
        id: "11111111-1111-4111-8111-111111111111",
        role: "owner",
      }).success,
    ).toBe(false);
    expect(
      staffRoleUpdateSchema.safeParse({
        id: "11111111-1111-4111-8111-111111111111",
        role: "kitchen",
      }).success,
    ).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```powershell
npx vitest run lib/permissions.test.ts lib/validations.test.ts
```

Expected: FAIL because `lib/permissions.ts` and the new validation exports do not exist yet.

- [ ] **Step 3: Implement the role model**

Update `MemberRole` in `lib/types.ts`.

Create `lib/permissions.ts`:

```ts
import type { MemberRole } from "./types";

export const STAFF_ROLES = ["manager", "staff", "kitchen"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const OWNER_ROLES = ["owner"] as const;
export const MANAGER_ROLES = ["owner", "manager"] as const;
export const BILLING_ROLES = ["owner", "manager", "staff"] as const;
export const ALL_ROLES = [
  "owner",
  "manager",
  "staff",
  "kitchen",
] as const;

export function roleHome(
  role: MemberRole,
): "/dashboard" | "/dashboard/orders" {
  return role === "owner" || role === "manager"
    ? "/dashboard"
    : "/dashboard/orders";
}

export function hasRole(
  role: MemberRole,
  allowed: readonly MemberRole[],
): boolean {
  return allowed.includes(role);
}
```

Update `lib/validations.ts`; keep the existing `staffInviteSchema` name and replace its body with the interface above. Put `staffRoleSchema` before the invite schema.

- [ ] **Step 4: Run the focused tests to verify they pass**

Run:

```powershell
npx vitest run lib/permissions.test.ts lib/validations.test.ts
```

Expected: all new tests pass.

- [ ] **Step 5: Run the full gates**

```powershell
npm test
npm run lint
```

Expected: all tests pass and lint is clean. The baseline is 42 tests plus the new tests.

- [ ] **Step 6: Commit**

```powershell
git add lib/types.ts lib/permissions.ts lib/permissions.test.ts lib/validations.ts lib/validations.test.ts
git commit -m "feat: add staff role model"
```

---

## Task 2: Add and Apply Migration 004

**Files:**

- Create: `supabase/migrations/004_staff_roles.sql`
- Verify: `supabase/migrations/001_init.sql`, `002_table_sessions.sql`, `003_reports_expenses.sql` are unchanged.

### Interfaces

The migration exposes these SQL helpers:

```sql
public.cafe_role(cafe uuid) returns text
public.is_cafe_manager_or_owner(cafe uuid) returns boolean
public.is_cafe_billing_member(cafe uuid) returns boolean
public.is_storage_folder_manager(object_name text) returns boolean
```

The role constraint accepts exactly `owner`, `manager`, `staff`, `kitchen`.

### Steps

- [ ] **Step 1: Write the migration schema and helpers**

Create `supabase/migrations/004_staff_roles.sql` with:

```sql
-- Granular staff roles: owner, manager, staff, kitchen.
-- Additive migration: no backfill, no new tables.

begin;

alter table public.cafe_members
  drop constraint if exists cafe_members_role_check,
  add constraint cafe_members_role_check
    check (role in ('owner', 'manager', 'staff', 'kitchen'));

create or replace function public.cafe_role(cafe uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select m.role
  from public.cafe_members m
  where m.cafe_id = cafe
    and m.user_id = auth.uid()
  limit 1;
$$;

create or replace function public.is_cafe_manager_or_owner(cafe uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.cafe_role(cafe) in ('owner', 'manager'),
    false
  );
$$;

create or replace function public.is_cafe_billing_member(cafe uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.cafe_role(cafe) in ('owner', 'manager', 'staff'),
    false
  );
$$;

create or replace function public.is_storage_folder_manager(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  folder text;
begin
  folder := (storage.foldername(object_name))[1];
  if folder is null
     or folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.is_cafe_manager_or_owner(folder::uuid);
end;
$$;

revoke all on function public.cafe_role(uuid) from public, anon;
revoke all on function public.is_cafe_manager_or_owner(uuid) from public, anon;
revoke all on function public.is_cafe_billing_member(uuid) from public, anon;
revoke all on function public.is_storage_folder_manager(text) from public, anon;
grant execute on function public.cafe_role(uuid) to authenticated;
grant execute on function public.is_cafe_manager_or_owner(uuid) to authenticated;
grant execute on function public.is_cafe_billing_member(uuid) to authenticated;
grant execute on function public.is_storage_folder_manager(text) to authenticated;
```

- [ ] **Step 2: Add manager write policies**

Append the manager policies and drop the old owner-only write policies:

```sql
-- Tables, categories, and menu items: members read; managers write.
drop policy if exists "cafe_tables_insert_owner" on public.cafe_tables;
drop policy if exists "cafe_tables_update_owner" on public.cafe_tables;
drop policy if exists "cafe_tables_delete_owner" on public.cafe_tables;
create policy "cafe_tables_insert_manager" on public.cafe_tables
  for insert to authenticated
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "cafe_tables_update_manager" on public.cafe_tables
  for update to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id))
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "cafe_tables_delete_manager" on public.cafe_tables
  for delete to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id));

drop policy if exists "categories_insert_owner" on public.categories;
drop policy if exists "categories_update_owner" on public.categories;
drop policy if exists "categories_delete_owner" on public.categories;
create policy "categories_insert_manager" on public.categories
  for insert to authenticated
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "categories_update_manager" on public.categories
  for update to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id))
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "categories_delete_manager" on public.categories
  for delete to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id));

drop policy if exists "menu_items_insert_owner" on public.menu_items;
drop policy if exists "menu_items_update_owner" on public.menu_items;
drop policy if exists "menu_items_delete_owner" on public.menu_items;
create policy "menu_items_insert_manager" on public.menu_items
  for insert to authenticated
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "menu_items_update_manager" on public.menu_items
  for update to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id))
  with check (public.is_cafe_manager_or_owner(cafe_id));
create policy "menu_items_delete_manager" on public.menu_items
  for delete to authenticated
  using (public.is_cafe_manager_or_owner(cafe_id));
```

- [ ] **Step 3: Add manager image-upload policies**

Append:

```sql
drop policy if exists "menu_images_owner_insert" on storage.objects;
drop policy if exists "menu_images_owner_update" on storage.objects;
drop policy if exists "menu_images_owner_delete" on storage.objects;
create policy "menu_images_manager_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  );
create policy "menu_images_manager_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  )
  with check (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  );
create policy "menu_images_manager_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_storage_folder_manager(name)
  );
```

- [ ] **Step 4: Add order visibility and billing policies**

Append:

```sql
-- Kitchen may read only active orders and active order items.
drop policy if exists "orders_select_members" on public.orders;
create policy "orders_select_members" on public.orders
  for select to authenticated
  using (
    public.is_cafe_member(cafe_id)
    and (
      public.cafe_role(cafe_id) <> 'kitchen'
      or status in ('new', 'preparing', 'ready')
    )
  );

drop policy if exists "orders_update_members" on public.orders;
create policy "orders_update_members" on public.orders
  for update to authenticated
  using (
    public.is_cafe_member(cafe_id)
    and (
      public.cafe_role(cafe_id) <> 'kitchen'
      or status in ('new', 'preparing', 'ready')
    )
  )
  with check (public.is_cafe_member(cafe_id));

drop policy if exists "order_items_select_members" on public.order_items;
create policy "order_items_select_members" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_id
        and public.is_cafe_member(o.cafe_id)
        and (
          public.cafe_role(o.cafe_id) <> 'kitchen'
          or o.status in ('new', 'preparing', 'ready')
        )
    )
  );

drop policy if exists "table_sessions_select_members" on public.table_sessions;
create policy "table_sessions_select_members" on public.table_sessions
  for select to authenticated
  using (public.is_cafe_billing_member(cafe_id));

drop policy if exists "service_requests_select_members" on public.service_requests;
create policy "service_requests_select_members" on public.service_requests
  for select to authenticated
  using (public.is_cafe_billing_member(cafe_id));
```

- [ ] **Step 5: Restrict the billing RPCs**

Copy the exact function bodies from `supabase/migrations/002_table_sessions.sql` into migration 004, then change only these checks:

- `close_table_session` (lines 254–315): both `public.is_cafe_member(v_session.cafe_id)` checks become `public.is_cafe_billing_member(v_session.cafe_id)`.
- `acknowledge_service_request` (lines 557–585): `public.is_cafe_member(v_request.cafe_id)` becomes `public.is_cafe_billing_member(v_request.cafe_id)`.
- `resolve_service_request` (lines 592–621): `public.is_cafe_member(v_request.cafe_id)` becomes `public.is_cafe_billing_member(v_request.cafe_id)`.

Keep the existing `create or replace function`, return types, `security definer`, `set search_path`, and grants unchanged. Do not change `close_stale_table_sessions`; it stays service-role-only.

End the migration with:

```sql
notify pgrst, 'reload schema';

commit;
```

- [ ] **Step 6: Apply the migration**

Run:

```powershell
npx supabase db push --linked --yes
```

Expected: migration 004 applies with no errors. If the CLI is not linked or prompts for credentials, paste `supabase/migrations/004_staff_roles.sql` into the Supabase SQL Editor for the linked project.

- [ ] **Step 7: Verify the schema**

Run:

```powershell
npx supabase db query --remote --read-only "select conname, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = 'public.cafe_members'::regclass and conname = 'cafe_members_role_check';"
npx supabase db query --remote --read-only "select proname from pg_proc where proname in ('cafe_role','is_cafe_manager_or_owner','is_cafe_billing_member','is_storage_folder_manager') order by proname;"
npx supabase db query --remote --read-only "select polname from pg_policy where polrelid in ('public.cafe_tables'::regclass,'public.categories'::regclass,'public.menu_items'::regclass,'public.orders'::regclass,'public.order_items'::regclass,'public.table_sessions'::regclass,'public.service_requests'::regclass) order by polname;"
```

Expected: the constraint definition contains all four roles; all four functions are listed; the policy list includes `cafe_tables_insert_manager`, `menu_items_*_manager`, `orders_select_members`, `order_items_select_members`, `table_sessions_select_members`, and `service_requests_select_members`.

- [ ] **Step 8: Lint the database**

```powershell
npx supabase db lint --remote --schema public --fail-on error
```

Expected: no SQL errors.

- [ ] **Step 9: Run app gates and commit**

```powershell
npm test
npm run lint
npm run build
git add supabase/migrations/004_staff_roles.sql
git commit -m "feat: add staff roles migration"
```

Expected: existing tests/build pass; only the migration is committed.

---

## Task 3: Role Gates, Navigation, and Manager Actions

**Files:**

- Modify: `lib/auth.ts`
- Modify: `components/dashboard/dashboard-shell.tsx`
- Modify: `app/(dashboard)/dashboard/page.tsx`
- Modify: `app/(dashboard)/dashboard/bills/page.tsx`
- Modify: `app/(dashboard)/dashboard/orders/page.tsx`
- Modify: `app/(dashboard)/dashboard/orders/history/page.tsx`
- Modify: `app/(dashboard)/dashboard/menu/page.tsx`
- Modify: `app/(dashboard)/dashboard/tables/page.tsx`
- Modify: `app/(dashboard)/dashboard/tables/print/page.tsx`
- Modify: `app/(dashboard)/dashboard/menu/actions.ts`
- Modify: `app/(dashboard)/dashboard/tables/actions.ts`

### Interfaces

`lib/auth.ts` exports:

```ts
export type AuthorizedSessionContext = SessionContext & {
  membership: CafeMember;
  cafe: Cafe;
};

export async function requireRole(
  allowed: readonly MemberRole[],
): Promise<AuthorizedSessionContext>;

export async function requireOwner(): Promise<AuthorizedSessionContext>;

export async function requireManager(): Promise<AuthorizedSessionContext>;
```

`requireOwner()` remains owner-only. `requireManager()` allows owner and manager. Unauthorised members redirect to `roleHome(role)`.

### Steps

- [ ] **Step 1: Implement the auth gates**

In `lib/auth.ts`, import `MANAGER_ROLES`, `OWNER_ROLES`, `hasRole`, and `roleHome` from `@/lib/permissions`, and import `MemberRole` from `@/lib/types`. Replace the existing `requireOwner` body with:

```ts
export type AuthorizedSessionContext = SessionContext & {
  membership: CafeMember;
  cafe: Cafe;
};

export async function requireRole(
  allowed: readonly MemberRole[],
): Promise<AuthorizedSessionContext> {
  const context = await requireUser();

  if (!context.membership || !context.cafe) redirect("/dashboard");

  if (!hasRole(context.membership.role, allowed)) {
    redirect(roleHome(context.membership.role));
  }

  return {
    ...context,
    membership: context.membership,
    cafe: context.cafe,
  };
}

export async function requireOwner(): Promise<AuthorizedSessionContext> {
  return requireRole(OWNER_ROLES);
}

export async function requireManager(): Promise<AuthorizedSessionContext> {
  return requireRole(MANAGER_ROLES);
}
```

- [ ] **Step 2: Make the dashboard navigation role-aware**

In `components/dashboard/dashboard-shell.tsx`:

```tsx
import { roleHome } from "@/lib/permissions";
import type { MemberRole } from "@/lib/types";

const managerNav = [
  { href: "/dashboard", label: strings.nav.dashboard, icon: LayoutDashboard },
  { href: "/dashboard/orders", label: strings.nav.orders, icon: ClipboardList },
  { href: "/dashboard/bills", label: strings.nav.bills, icon: ReceiptText },
  {
    href: "/dashboard/orders/history",
    label: strings.nav.history,
    icon: History,
  },
  { href: "/dashboard/menu", label: strings.nav.menu, icon: UtensilsCrossed },
  { href: "/dashboard/tables", label: strings.nav.tables, icon: QrCode },
];

const staffNav = [
  { href: "/dashboard/orders", label: strings.nav.orders, icon: ClipboardList },
  { href: "/dashboard/bills", label: strings.nav.bills, icon: ReceiptText },
];

const kitchenNav = [
  { href: "/dashboard/orders", label: strings.nav.orders, icon: ClipboardList },
];

const navByRole: Record<MemberRole, typeof ownerNav> = {
  owner: ownerNav,
  manager: managerNav,
  staff: staffNav,
  kitchen: kitchenNav,
};
```

Replace `const nav = role === "owner" ? ownerNav : staffNav;` with `const nav = navByRole[role] ?? staffNav;` so an unexpected value falls back to the staff view. Replace both logo links (`/dashboard`) with `href={roleHome(role)}`.

- [ ] **Step 3: Update page gates**

Change the imports and calls:

- `app/(dashboard)/dashboard/page.tsx`: `requireOwner` → `requireManager`.
- `app/(dashboard)/dashboard/bills/page.tsx`: import `requireRole` and `BILLING_ROLES`; replace the `requireUser`/membership block with `const { cafe } = await requireRole(BILLING_ROLES);`; remove the now-unused `redirect` import.
- `app/(dashboard)/dashboard/orders/page.tsx`: import `requireRole` and `ALL_ROLES`; replace the `requireUser`/membership block with `const { cafe } = await requireRole(ALL_ROLES);`; remove the now-unused `redirect` import.
- `app/(dashboard)/dashboard/orders/history/page.tsx`: `requireOwner` → `requireManager`.
- `app/(dashboard)/dashboard/menu/page.tsx`: `requireOwner` → `requireManager`.
- `app/(dashboard)/dashboard/tables/page.tsx`: `requireOwner` → `requireManager`.
- `app/(dashboard)/dashboard/tables/print/page.tsx`: `requireOwner` → `requireManager`.

Leave Reports, Staff, and Settings on `requireOwner`.

- [ ] **Step 4: Update manager server actions**

Replace every `requireOwner()` with `requireManager()` in:

- `app/(dashboard)/dashboard/menu/actions.ts`
- `app/(dashboard)/dashboard/tables/actions.ts`

Keep all cafe-scoped filters and validation unchanged.

- [ ] **Step 5: Run gates**

```powershell
npm test
npm run lint
npm run build
```

Expected: all pass. Stop the dev server before `next build`.

- [ ] **Step 6: Browser smoke check with the existing owner and staff sessions**

With the app running:

1. Owner sees every navigation item and can open Dashboard, Reports, Staff, Settings, Menu, and Tables.
2. Staff sees only Live orders and Bills. Directly visiting `/dashboard`, `/dashboard/menu`, `/dashboard/tables`, `/dashboard/orders/history`, `/dashboard/reports`, `/dashboard/staff`, and `/dashboard/settings` redirects to `/dashboard/orders`.
3. Owner can still create/rename/delete a table and create/edit/delete a menu category/item.
4. Staff can still load Live orders and Bills.

Do not create manager/kitchen members yet; Task 4 adds that UI and Task 5 verifies those roles.

- [ ] **Step 7: Commit**

```powershell
git add lib/auth.ts components/dashboard/dashboard-shell.tsx app/(dashboard)/dashboard/page.tsx app/(dashboard)/dashboard/bills/page.tsx app/(dashboard)/dashboard/orders/page.tsx app/(dashboard)/dashboard/orders/history/page.tsx app/(dashboard)/dashboard/menu/page.tsx app/(dashboard)/dashboard/tables/page.tsx app/(dashboard)/dashboard/tables/print/page.tsx app/(dashboard)/dashboard/menu/actions.ts app/(dashboard)/dashboard/tables/actions.ts
git commit -m "feat: enforce role-based dashboard access"
```

---

## Task 4: Staff Invite, Role Change, and Removal

**Files:**

- Modify: `lib/strings.ts`
- Modify: `app/(dashboard)/dashboard/staff/actions.ts`
- Modify: `components/dashboard/staff/staff-manager.tsx`
- Modify: `components/dashboard/staff/staff-invite-dialog.tsx`
- Create: `components/dashboard/staff/staff-role-select.tsx`
- Verify: `app/(dashboard)/dashboard/staff/page.tsx` remains owner-only.

### Interfaces

`app/(dashboard)/dashboard/staff/actions.ts` exports:

```ts
export async function inviteStaff(input: unknown): Promise<StaffActionResult>;
export async function updateStaffRole(
  id: string,
  role: string,
): Promise<StaffActionResult>;
export async function removeStaff(id: string): Promise<StaffActionResult>;
```

`components/dashboard/staff/staff-role-select.tsx` exports:

```tsx
export function StaffRoleSelect({
  memberId,
  value,
  label,
}: {
  memberId: string;
  value: StaffRole;
  label: string;
}): JSX.Element;
```

### Steps

- [ ] **Step 1: Update staff actions**

In `app/(dashboard)/dashboard/staff/actions.ts`:

- Import `staffInviteSchema` and `staffRoleUpdateSchema`.
- Remove the local `inviteSchema`.
- In `inviteStaff`, parse `staffInviteSchema` and use `parsed.data.role` in both `cafe_members` inserts (existing user and new user).
- Change `removeStaff` from `.eq("role", "staff")` to `.neq("role", "owner")` while keeping `.eq("id", id)` and `.eq("cafe_id", cafe.id)`.
- Add:

```ts
export async function updateStaffRole(
  id: string,
  role: string,
): Promise<StaffActionResult> {
  const parsed = staffRoleUpdateSchema.safeParse({ id, role });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const { cafe } = await requireOwner();
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("cafe_members")
      .update({ role: parsed.data.role })
      .eq("id", parsed.data.id)
      .eq("cafe_id", cafe.id)
      .neq("role", "owner")
      .select("id")
      .maybeSingle();

    if (error) return { error: error.message };
    if (!data) return { error: "Invalid staff member" };

    revalidatePath("/dashboard/staff");
    return {};
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : strings.common.somethingWrong,
    };
  }
}
```

- [ ] **Step 2: Add the inline role selector**

Create `components/dashboard/staff/staff-role-select.tsx`:

```tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { updateStaffRole } from "@/app/(dashboard)/dashboard/staff/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STAFF_ROLES, type StaffRole } from "@/lib/permissions";
import { strings } from "@/lib/strings";

const roleLabel: Record<StaffRole, string> = {
  manager: strings.staff.manager,
  staff: strings.staff.staff,
  kitchen: strings.staff.kitchen,
};

export function StaffRoleSelect({
  memberId,
  value,
  label,
}: {
  memberId: string;
  value: StaffRole;
  label: string;
}) {
  const [role, setRole] = useState<StaffRole>(value);
  const [pending, setPending] = useState(false);

  async function changeRole(next: string) {
    const previous = role;
    const nextRole = next as StaffRole;
    setRole(nextRole);
    setPending(true);

    const result = await updateStaffRole(memberId, nextRole);
    setPending(false);

    if (result.error) {
      setRole(previous);
      toast.error(result.error);
      return;
    }

    toast.success(strings.staff.roleUpdated);
  }

  return (
    <Select
      value={role}
      onValueChange={(next) => void changeRole(next)}
      disabled={pending}
    >
      <SelectTrigger
        className="w-32"
        aria-label={`${strings.staff.role}: ${label}`}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STAFF_ROLES.map((role) => (
          <SelectItem key={role} value={role}>
            {roleLabel[role]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
```

- [ ] **Step 3: Update the member list**

In `components/dashboard/staff/staff-manager.tsx`:

- Import `StaffRoleSelect`.
- Change `staffCount` to `staff.filter((member) => member.role !== "owner").length`.
- For owner rows, keep the Owner badge.
- For non-owner rows, replace the static Staff badge with:

```tsx
<StaffRoleSelect
  memberId={member.id}
  value={member.role as StaffRole}
  label={label}
/>
```

- Keep the existing remove action for non-owner rows and the You badge.
- Import `StaffRole` from `@/lib/permissions`.

- [ ] **Step 4: Add role choice to the invite dialog**

In `components/dashboard/staff/staff-invite-dialog.tsx`:

- Import `Controller` from `react-hook-form`, `Select` components, and `STAFF_ROLES`.
- Extend the client schema:

```ts
const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email")
    .max(160),
  role: z.enum(STAFF_ROLES),
});
```

- Add `defaultValues: { email: "", role: "staff" }`.
- Add a `Controller` field for `role` above the form error:

```tsx
<div>
  <Label htmlFor="staff-role">{strings.staff.role}</Label>
  <Controller
    name="role"
    control={control}
    render={({ field }) => (
      <Select value={field.value} onValueChange={field.onChange}>
        <SelectTrigger id="staff-role" className="mt-1.5">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {STAFF_ROLES.map((role) => (
            <SelectItem key={role} value={role}>
              {strings.staff[role]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )}
  />
  <p className="mt-1 text-xs text-muted-foreground">
    {strings.staff.roleHint}
  </p>
</div>
```

- In `onSubmit`, call `inviteStaff(values)` instead of `inviteStaff({ email: values.email })`.
- Destructure `control` from `useForm`.

- [ ] **Step 5: Update strings**

In `lib/strings.ts`, update the `staff` section:

```ts
subtitle:
  "Managers run day-to-day operations. Staff can take orders and bills. Kitchen sees live orders only.",
invite: "Invite member",
inviteTitle: "Invite a team member",
inviteBody: "Choose a role. We'll create a login for them.",
roleHint:
  "Managers can run the menu and tables. Staff can take orders and bills. Kitchen sees live orders only.",
manager: "Manager",
kitchen: "Kitchen",
roleUpdated: "Role updated",
noStaff: "No team members yet. Invite someone to help on the counter.",
removeTitle: "Remove team member?",
removeBody: "They will lose access to this cafe immediately.",
invited: "Team account ready",
tempPasswordHint:
  "Share this securely. The team member can change it after logging in.",
removed: "Team member removed",
```

Keep `email`, `role`, `owner`, `staff`, `you`, `joined`, `created`, `alreadyMember`, and the password copy. Adjust `email` to `"Team email"` and keep the existing role label keys consistent.

- [ ] **Step 6: Run gates**

```powershell
npm test
npm run lint
npm run build
```

Expected: all pass.

- [ ] **Step 7: Browser check as owner**

1. Invite a test member as Staff; confirm the row shows Staff and the temp password.
2. Change that member to Manager; confirm the toast and the row update.
3. Change that member to Kitchen; confirm the toast and the row update.
4. Change back to Staff and remove the member; confirm the row disappears.
5. Confirm the owner row has no role select and no remove button.
6. Confirm a failed role change (for example, use a stale member id) shows an error and restores the select.

Use unique test emails and record temp passwords in `.superpowers/` scratch. Do not leave test members in Demo Cafe.

- [ ] **Step 8: Commit**

```powershell
git add lib/strings.ts app/(dashboard)/dashboard/staff/actions.ts components/dashboard/staff/staff-manager.tsx components/dashboard/staff/staff-invite-dialog.tsx components/dashboard/staff/staff-role-select.tsx
git commit -m "feat: manage staff roles"
```

---

## Task 5: Kitchen Order Board and Role Boundary Verification

**Files:**

- Modify: `app/(dashboard)/dashboard/orders/page.tsx`
- Modify: `components/dashboard/orders/kitchen-board.tsx`
- Verify: `lib/strings.ts`, `components/dashboard/orders/service-requests.tsx` unchanged unless a prop requires it.

### Interfaces

`KitchenBoard` accepts:

```tsx
canHandleRequests: boolean;
```

The orders page passes `false` for Kitchen and `true` for owner, manager, and staff.

### Steps

- [ ] **Step 1: Make the orders page role-aware**

In `app/(dashboard)/dashboard/orders/page.tsx`:

- Keep `const { membership, cafe } = await requireRole(ALL_ROLES);`.
- Set `const canHandleRequests = membership.role !== "kitchen";`.
- Initialize `initialRequests` as `[]`.
- Only run the `service_requests` query inside `if (canHandleRequests) { ... }`; keep the existing try/catch and logging.
- Pass `canHandleRequests={canHandleRequests}` to `KitchenBoard`.

- [ ] **Step 2: Hide the request panel for Kitchen**

In `components/dashboard/orders/kitchen-board.tsx`:

- Add `canHandleRequests: boolean` to the props and destructuring.
- Wrap the panel:

```tsx
{canHandleRequests && (
  <ServiceRequestsPanel
    cafeId={cafeId}
    initialRequests={initialRequests}
  />
)}
```

- Do not change the order columns, status flow, sound, polling, or cancel dialog.

- [ ] **Step 3: Verify the database boundaries with test users**

Create three test members through the Staff page (or via the Supabase admin client) with these roles: manager, staff, kitchen. Record their emails/passwords in `.superpowers/` scratch.

Use a scratch Node script with `@supabase/supabase-js` and the project env keys (never commit it) to sign in as each user and assert:

- **Manager:** inserting/updating/deleting a menu item or table succeeds; reading expenses returns zero rows; `cafe_report` fails; updating `cafes` or `cafe_members` changes no rows (or returns an RLS error).
- **Kitchen:** selecting orders returns only `new`/`preparing`/`ready` rows; order items for a served order are not returned; `table_sessions` and `service_requests` selects return no rows; `close_table_session` fails; `acknowledge_service_request` and `resolve_service_request` fail.
- **Staff:** `close_table_session` succeeds for an open session with no active orders; order status updates and request acknowledgement succeed.
- **Owner:** owner-only operations still succeed.

To exercise sessions/orders, create and clean up temporary rows with the service-role client:
- one open table session on a demo table with no active orders for the close test;
- one active order and one served order for the visibility test;
- one open service request for the acknowledge/resolve test.

If the direct Supabase-client check cannot run because credentials are unavailable, stop and report the gap; do not claim the database checks passed. Verify the policy definitions from Task 2, complete the browser matrix, and clean up all temporary rows.

- [ ] **Step 4: Run the full four-role browser matrix**

With the app running:

1. Owner: every navigation item works; Reports/Staff/Settings remain accessible; can invite/change/remove members.
2. Manager: Dashboard, Live orders, Bills, History, Menu, Tables, and QR print work. Reports, Staff, and Settings redirect to `/dashboard`. Manager can create/edit/delete a category, menu item, table, and menu image.
3. Staff: Live orders and Bills work. Dashboard, History, Menu, Tables, Reports, Staff, and Settings redirect to `/dashboard/orders`.
4. Kitchen: only Live orders is visible. Bills and every other dashboard route redirect to `/dashboard/orders`. The waiter/bill request panel is absent. The order board updates status and removes served/cancelled cards.
5. Check desktop and ~390 px mobile navigation for each role.
6. Check light and dark mode on the manager dashboard, staff bills, and kitchen board.
7. Confirm the kitchen board has no link to Bills and no service-request panel.

- [ ] **Step 5: Run gates**

```powershell
npm test
npm run lint
npm run build
```

- [ ] **Step 6: Commit**

```powershell
git add app/(dashboard)/dashboard/orders/page.tsx components/dashboard/orders/kitchen-board.tsx
git commit -m "feat: limit kitchen to live orders"
```

---

## Task 6: Documentation, Regression, and Cleanup

**Files:**

- Modify: `README.md`
- Verify: all changed files and the database state.

### Steps

- [ ] **Step 1: Update the README**

Add migration 004 to the ordered migration list. Update the feature/security bullets to say:

- Owners manage the team.
- Managers run the dashboard, menu, tables, orders, bills, and history.
- Staff see Live orders and Bills.
- Kitchen sees Live orders only.
- Manager menu/table/image writes are allowed; reports, expenses, staff, and settings stay owner-only.
- Kitchen cannot close bills or handle service requests.

Update the manual checklist so role coverage checks owner, manager, staff, and kitchen, not only staff.

- [ ] **Step 2: Full regression**

Run:

```powershell
npm test
npm run lint
npm run build
```

Then verify:

- Public menu, cart, order placement, order tracking, and table session.
- Waiter call and bill request from the public menu.
- Bills page close flow as owner/manager/staff; kitchen cannot open it.
- Reports Overview and Expenses as owner; manager is redirected.
- Plan expiry warning and ordering pause behavior.
- Admin page with a super-admin account.
- QR print preview.
- Light/dark mode and mobile layout.

- [ ] **Step 3: Clean up test data**

Remove temporary test memberships and auth users created for this slice. Remove temporary orders, table sessions, service requests, and expenses. Restore Demo Cafe to:

- 0 orders, sessions, requests, and expenses.
- accepting orders.
- `plan_expires_at = null`.

Do not delete `SRH` or `HEADD` or their data.

- [ ] **Step 4: Final status check**

```powershell
git status --short
git log --oneline -6
```

Expected: working tree clean; the branch contains the docs, role model, migration, gates, staff management, kitchen board, and README commits.

- [ ] **Step 5: Commit the README changes**

```powershell
git add README.md
git commit -m "docs: document staff roles"
```

If cleanup required code or config changes, include them in the relevant commit rather than this docs commit.

---

## Self-Review Notes

- The role matrix is implemented in Task 1, enforced on routes/actions in Task 3, exposed in Staff UI in Task 4, and verified against RLS/RPCs in Task 5.
- The database migration is applied before role-aware code. Existing owner/staff behavior is valid with either version.
- All new types/functions named in later tasks (`requireRole`, `roleHome`, `StaffRole`, `StaffRoleSelect`, `canHandleRequests`) are defined in earlier tasks or in the task that consumes them.
- The Review Focus items each have a named verification step in Tasks 3–5.
