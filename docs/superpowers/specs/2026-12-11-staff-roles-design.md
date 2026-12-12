# Staff roles and granular permissions design

Date: 2026-12-11
Status: approved 2026-12-12
Slice: 4
Workstream: granular staff permissions

## Intent

Let a cafe owner delegate day-to-day work without handing over the money,
staff, or cafe settings.

The owner keeps full control. A manager can run the floor and the menu. A
staff member can take orders and close bills. A kitchen member sees live
orders only. The change is additive: ordering, table sessions, bills,
reports, plan expiry, admin, print, and light/dark behavior must keep
working.

Branding, menu themes, custom domains, and payments are separate
workstreams and are not part of this design.

## Current state

- `cafe_members.role` is a text column constrained to `owner` or `staff`.
- The dashboard shell has two navigation sets: owner sees every page; staff
  sees Live orders and Bills.
- Most owner pages call `requireOwner()`. Live orders and Bills call
  `requireUser()` and only check that the user belongs to a cafe.
- Menu, category, table, and menu-image writes are owner-only in both server
  actions and RLS.
- Reports, expenses, staff management, and cafe settings are owner-only.
- Orders, order items, table sessions, and service requests are readable by
  every cafe member. Table sessions and service requests are changed through
  `security definer` RPCs that check only `is_cafe_member`.
- Existing staff rows must keep working as Staff. No data backfill is needed.

## Goals

- Add four roles: `owner`, `manager`, `staff`, `kitchen`.
- Enforce the role matrix on navigation, pages, server actions, and the
  sensitive database operations.
- Let the owner invite a member with a role, change a member's role, and
  remove managers, staff, or kitchen members.
- Keep the existing Staff page as the single place to manage the team.
- Preserve current staff behavior: Staff still sees Live orders and Bills.
- Keep reports/expenses, staff, and settings owner-only.
- Make the permission boundary work even if a signed-in member calls the
  Supabase API directly for sensitive operations.

## Non-goals

- Per-person permission checkboxes, custom roles, or a permission builder.
- Multiple owners, ownership transfer, or demoting the owner.
- Audit logs, approval workflows, or role-change history.
- Notifications, email changes, or password-management changes.
- Manager access to reports, expenses, staff management, or cafe settings.
- Kitchen access to bills, service requests, order history, or dashboard.
- Payments, billing changes, branding, menu themes, or custom domains.
- A general rewrite of the existing RLS model. Only the tables and RPCs
  affected by these roles change.

## Anti-goals

- Do not let a manager promote themselves, remove the owner, or edit cafe
  settings by calling an action or the database directly.
- Do not let a kitchen user close a bill, resolve a service request, or read
  served/cancelled order history through RLS.
- Do not hide a page in navigation while leaving its server actions open.
- Do not make the owner's own row editable or removable.
- Do not break the current staff experience or the public menu/order flow.
- Do not make role changes silently fail. A failed change must be visible and
  must restore the previous value in the UI.

## Constraints

- Next.js 14 App Router with server components; Supabase Postgres with RLS.
- The app already uses a small Radix `Select`, `Badge`, `Dialog`,
  `ConfirmButton`, and toast patterns.
- Role gates must remain server-side. Client navigation is presentation only.
- Migration 004 must be additive and safe after migration 003.
- The app has no remote git configured; work stays in this checkout.
- The current test baseline is 42 passing Vitest tests. Browser verification
  is manual with the existing Playwright setup.
- The Demo Cafe and `SRH`/`HEADD` test data must be cleaned up after browser
  verification.

## Approaches considered

### Permission model

1. **Fixed role presets (chosen).** Four roles with a clear matrix. Small
   cafes can explain "manager", "staff", and "kitchen" to a new hire without
   configuring anything. The owner can change a role in one place.
2. **Per-person permission toggles.** More flexible, but adds a permission
   matrix UI, a permission storage schema, route/action checks for every
   capability, and harder auditing. It is too much for the current team size
   and would slow down the more valuable branding work.
3. **Add only a manager role.** Smallest change, but it does not cover the
   common case of a kitchen screen that should not see bills or requests.

The human chose fixed presets. Manager and Kitchen are added; Staff remains
the default for new invites.

### Enforcement depth

1. **Pages, server actions, and sensitive RLS/RPC checks (chosen).** Role
   gates handle normal navigation and mutations. RLS handles menu/table
   writes, storage writes, bill closing, request handling, and kitchen order
   visibility. This keeps a direct API call from bypassing the important
   boundaries.
2. **Application-only gates.** Simpler, but a member with the Supabase anon
   key and their session could still write menu/table data, close a bill, or
   read order history. Rejected because the request is specifically about
   keeping people away from money and settings.
3. **Full per-role read policies on every operational table.** Strongest, but
   large and easy to break. Not needed: the chosen model already limits the
   sensitive reads and writes that matter.

## Role model

| Capability | Owner | Manager | Staff | Kitchen |
|---|---|---|---|---|
| Dashboard | yes | yes | no | no |
| Live orders | yes | yes | yes | yes |
| Bills | yes | yes | yes | no |
| Order history | yes | yes | no | no |
| Reports and expenses | yes | no | no | no |
| Menu and categories | yes | yes | no | no |
| Tables and QR codes | yes | yes | no | no |
| Staff management | yes | no | no | no |
| Cafe settings | yes | no | no | no |
| Service-request panel | yes | yes | yes | no |
| Update order status | yes | yes | yes | yes |

Role homes:

- Owner, Manager: `/dashboard`
- Staff, Kitchen: `/dashboard/orders`

Unauthorised page access redirects to the role home. The owner is never
redirected away from an owner page.

## Access rules

| Route | Allowed roles |
|---|---|
| `/dashboard` | owner, manager |
| `/dashboard/orders` | owner, manager, staff, kitchen |
| `/dashboard/bills` | owner, manager, staff |
| `/dashboard/orders/history` | owner, manager |
| `/dashboard/reports` | owner |
| `/dashboard/menu` | owner, manager |
| `/dashboard/tables` | owner, manager |
| `/dashboard/tables/print` | owner, manager |
| `/dashboard/staff` | owner |
| `/dashboard/settings` | owner |
| `/admin` | platform super admin, unchanged |

Server actions:

- Menu categories, menu items, tables, QR tokens, and menu-image uploads:
  owner and manager.
- Staff invite, role change, and removal: owner only.
- Cafe settings: owner only.
- Reports and expenses: owner only.
- Order status changes: all four roles.
- Close bill, acknowledge service request, resolve service request: owner,
  manager, staff.

Navigation:

- Owner: the current full owner navigation.
- Manager: Dashboard, Live orders, Bills, Order history, Menu, Tables & QR.
- Staff: Live orders, Bills.
- Kitchen: Live orders.
- The logo links to the role home, not always `/dashboard`.
- `PlanBanner` stays owner-only. Plan enforcement and expiry behavior do not
  change.
- The platform-admin link keeps its current super-admin behavior.

## Staff management

The Staff page remains owner-only.

- The invite dialog takes an email and a role. Role options are Staff
  (default), Manager, and Kitchen. A short description of each role is shown
  in the dialog.
- The member list shows the owner with an Owner badge. Non-owner rows show an
  inline role select with Staff, Manager, and Kitchen options.
- Changing the select calls a server action immediately. The select is
  disabled while saving. Success shows a toast; failure shows an error and
  restores the previous value.
- Non-owner rows keep the remove action. The owner row has no role select and
  no remove action.
- The empty state counts non-owner members, not the owner.
- Existing `staff` rows continue to display and behave as Staff.

## Database changes

Migration `004_staff_roles.sql` is additive.

### Role constraint

Replace the existing `cafe_members_role_check` with:

```sql
check (role in ('owner', 'manager', 'staff', 'kitchen'))
```

No backfill and no new table.

### Helpers

Add `security definer` helpers:

- `public.cafe_role(cafe uuid)` returns the signed-in user's role for that
  cafe, or `null`.
- `public.is_cafe_manager_or_owner(cafe uuid)` returns true for owner or
  manager.
- `public.is_cafe_billing_member(cafe uuid)` returns true for owner, manager,
  or staff.
- `public.is_storage_folder_manager(object_name text)` validates the cafe
  folder and calls `is_cafe_manager_or_owner`.

Helpers are `stable`, use `set search_path = public`, and are executable by
authenticated users. They query `cafe_members` as the definer so they do not
recurse through RLS.

### Policies

- `cafe_tables`, `categories`, and `menu_items`: select stays member-scoped;
  insert, update, and delete use `is_cafe_manager_or_owner`.
- Menu image storage: public read stays unchanged; insert, update, and delete
  use `is_storage_folder_manager`.
- `orders` select: members can read, but a kitchen member can only read
  `new`, `preparing`, and `ready` rows. Owner, manager, and staff can read all
  statuses.
- `orders` update: members can update, but a kitchen member's `using` check
  only matches active orders. This lets kitchen move an active order to
  `served` or `cancelled`, but not change a served/cancelled order back.
- `order_items` select: same active-order rule for kitchen; owner, manager,
  and staff can read all items.
- `table_sessions` select: `is_cafe_billing_member`.
- `service_requests` select: `is_cafe_billing_member`.
- `close_table_session`: replace both `is_cafe_member` checks with
  `is_cafe_billing_member`.
- `acknowledge_service_request` and `resolve_service_request`: replace the
  `is_cafe_member` check with `is_cafe_billing_member`.
- `close_stale_table_sessions` remains service-role-only; no role change.
- `cafes`, `cafe_members`, `expenses`, and `cafe_report` remain owner-only.
- Existing grants stay as they are; no new tables are granted.

### Order-page behavior

The Live orders page skips the service-request query for Kitchen, passes an
empty request list, and does not render the service-request panel. It still
loads active orders. The kitchen order board can update order status. A
kitchen member never sees the Bills link or a bill-request link.

## Application changes

- Extend `MemberRole` in `lib/types.ts`.
- Add `lib/permissions.ts` with:
  - `STAFF_ROLES`, `StaffRole`
  - `OWNER_ROLES`, `MANAGER_ROLES`, `BILLING_ROLES`, `ALL_ROLES`
  - `roleHome(role)`
  - `hasRole(role, allowed)`
  - the staff-role validation schema
- Extend `lib/auth.ts`:
  - `requireRole(allowed)` checks membership and redirects unauthorised
    members to their role home.
  - `requireOwner()` becomes `requireRole(OWNER_ROLES)`.
  - Add `requireManager()` for owner/manager pages.
  - Preserve the current no-cafe flow and avoid introducing a redirect loop.
- Update page gates using the route table above.
- Update menu and table server actions to use `requireManager()`.
- Update `DashboardShell` to choose nav by role.
- Update the Staff page, invite dialog, member list, and staff actions:
  - `inviteStaff` accepts and validates a role.
  - Add `updateStaffRole`.
  - `removeStaff` allows non-owner roles and rejects the owner.
- Update strings: role names, role descriptions, updated subtitle, role
  change success/failure copy, and invite copy.
- Keep the existing behavior of deleting the temporary auth user if adding
  the membership fails during an invite.

## Edge cases and error handling

- An existing member cannot be invited twice. The current "already part of
  this cafe" message stays.
- The owner cannot change their own role or remove themselves. Server actions
  enforce this; the UI also avoids showing those controls.
- A role change takes effect on the member's next request/refresh. Server
  actions and RLS immediately enforce the new role even if an old page is
  still open.
- If a role change fails, the select restores the previous value.
- If a member is removed while logged in, their next request no longer sees
  the cafe. Existing auth behavior is unchanged.
- Unknown roles from the database are not expected because of the check
  constraint. The app should still fall back to the Staff home rather than
  crash.
- Kitchen cannot see the service-request panel; kitchen cannot access bills
  through the UI, page route, RLS, or RPC.

## Testing

### Unit tests

Add `lib/permissions.test.ts` covering:

- role homes and the role sets
- owner/manager/staff/kitchen membership in each allowed set
- the staff-role schema accepts manager/staff/kitchen and rejects owner,
  unknown values, and malformed input

### Database checks

After applying migration 004:

- `cafe_members` accepts all four roles and rejects an unknown role.
- Manager can insert/update/delete a category, menu item, and table; Kitchen
  and Staff cannot.
- Manager can upload and delete a menu image; Staff and Kitchen cannot.
- Kitchen reads only active orders and active order items; served/cancelled
  rows are not returned.
- Kitchen can move an active order to served/cancelled; it cannot move a
  served order back to new.
- Kitchen cannot select table sessions or service requests.
- Kitchen `close_table_session` fails; Staff succeeds.
- Kitchen `acknowledge_service_request` and `resolve_service_request` fail;
  Staff succeeds.
- Manager cannot call `cafe_report` or read/write expenses.
- Manager cannot update `cafes` or `cafe_members`.
- Owner behavior is unchanged.

### Browser matrix

Sign in as each role and verify:

- Owner: all pages and actions; can invite each role, change roles, and
  remove non-owner members.
- Manager: dashboard, orders, bills, history, menu, tables, and QR print
  work; reports, staff, and settings redirect to `/dashboard`; menu/table
  edits and image upload work.
- Staff: orders and bills work; dashboard/menu/tables/history/reports/staff/
  settings redirect to `/dashboard/orders`.
- Kitchen: only Live orders; bills and all other dashboard routes redirect
  to `/dashboard/orders`; service requests are hidden; order status updates
  work.
- Mobile navigation and light/dark mode for each role.
- Existing public menu, public order flow, table session, combined bill,
  reports, plan expiry, admin, and QR print still work.
- Invite a manager, kitchen member, and staff member; change each role;
  remove them. Confirm the owner row cannot be changed or removed.

### Gates

- `npm test`
- `npm run lint`
- `npm run build`
- Clean up browser-test members, orders, sessions, requests, and expenses;
  restore Demo Cafe to its pre-test state.

## Rollout

Apply migration 004 before deploying the role-aware code. The migration is
backward compatible: old code treats the new roles as staff, and existing
staff rows remain valid. Then deploy the code and run the checks above.

If the migration is applied without the code, only the role constraint,
helpers, and policies change; existing owner/staff behavior must still work.

## Decisions made in this design

- Fixed role presets, not per-person toggles.
- Manager includes menu and tables, but not reports, expenses, staff, or
  settings.
- Kitchen is order-board-only and does not see service requests.
- RLS/RPC checks cover the sensitive boundaries; application gates cover
  page access.
- Owner-only plan banner is unchanged.
- Branding and custom domains are the next workstream, after this slice.
