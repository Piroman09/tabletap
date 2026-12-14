import { describe, expect, it } from "vitest";
import {
  EXPENSE_CATEGORIES,
  expenseInputSchema,
  settingsInputSchema,
  staffInviteSchema,
  staffRoleUpdateSchema,
} from "./validations";

const valid = {
  spentOn: "2026-12-08",
  category: "ingredients" as const,
  amount: "125.50",
  note: "  vegetables  ",
};

describe("expenseInputSchema", () => {
  it("accepts and normalizes a valid expense", () => {
    const result = expenseInputSchema.safeParse(valid);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        spentOn: "2026-12-08",
        category: "ingredients",
        amount: 125.5,
        note: "vegetables",
      });
    }
  });

  it("turns a blank note into null", () => {
    const result = expenseInputSchema.safeParse({
      ...valid,
      note: "   ",
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.note).toBeNull();
  });

  it("rounds the amount to two decimals", () => {
    const result = expenseInputSchema.safeParse({
      ...valid,
      amount: "12.345",
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.amount).toBe(12.35);
  });

  it("rejects invalid dates, categories, amounts, and notes", () => {
    const invalidInputs = [
      { ...valid, spentOn: "2026-02-30" },
      { ...valid, category: "travel" },
      { ...valid, amount: "0" },
      { ...valid, amount: "-1" },
      { ...valid, amount: "10000001" },
      { ...valid, amount: "abc" },
      { ...valid, note: "x".repeat(201) },
    ];

    for (const input of invalidInputs) {
      expect(expenseInputSchema.safeParse(input).success).toBe(false);
    }
  });

  it("has the seven fixed categories", () => {
    expect(EXPENSE_CATEGORIES).toEqual([
      "ingredients",
      "supplies",
      "salaries",
      "rent",
      "utilities",
      "marketing",
      "other",
    ]);
  });
});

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

describe("settings accent schema", () => {
  const validSettings = {
    name: "Demo Cafe",
    address: "",
    phone: "",
    taxPercent: "5",
    isAcceptingOrders: true,
    logoUrl: null,
    accentPreset: "forest",
  };

  it("accepts every accent preset", () => {
    for (const accentPreset of [
      "forest",
      "terracotta",
      "ocean",
      "plum",
      "amber",
      "ink",
    ]) {
      expect(
        settingsInputSchema.safeParse({ ...validSettings, accentPreset })
          .success,
      ).toBe(true);
    }
  });

  it("rejects unknown or missing accents", () => {
    expect(
      settingsInputSchema.safeParse({
        ...validSettings,
        accentPreset: "rose",
      }).success,
    ).toBe(false);
    const missing = { ...validSettings } as Record<string, unknown>;
    delete missing.accentPreset;
    expect(settingsInputSchema.safeParse(missing).success).toBe(false);
  });
});
