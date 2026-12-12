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
    expect(ALL_ROLES).toEqual(["owner", "manager", "staff", "kitchen"]);
  });

  it("types every role", () => {
    const roles: MemberRole[] = ["owner", "manager", "staff", "kitchen"];
    expect(roles).toHaveLength(4);
  });
});
