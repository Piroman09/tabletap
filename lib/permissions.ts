import type { MemberRole } from "./types";

export const STAFF_ROLES = ["manager", "staff", "kitchen"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const OWNER_ROLES = ["owner"] as const;
export const MANAGER_ROLES = ["owner", "manager"] as const;
export const BILLING_ROLES = ["owner", "manager", "staff"] as const;
export const ALL_ROLES = ["owner", "manager", "staff", "kitchen"] as const;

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
