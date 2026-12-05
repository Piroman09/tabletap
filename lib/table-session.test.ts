import { describe, expect, it } from "vitest";
import {
  isSessionBlocked,
  isSessionStale,
  summariseSessionOrders,
} from "./table-session";

const orders = [
  {
    status: "served" as const,
    subtotal: 100,
    tax_amount: 5,
    total: 105,
    order_items: [{ quantity: 2 }, { quantity: 1 }],
  },
  {
    status: "cancelled" as const,
    subtotal: 200,
    tax_amount: 10,
    total: 210,
    order_items: [{ quantity: 3 }],
  },
  {
    status: "new" as const,
    subtotal: 50.5,
    tax_amount: 2.53,
    total: 53.03,
    order_items: [{ quantity: 1 }],
  },
];

describe("summariseSessionOrders", () => {
  it("excludes cancelled orders", () => {
    const summary = summariseSessionOrders(orders);
    expect(summary.orderCount).toBe(2);
    expect(summary.itemCount).toBe(4);
  });

  it("sums stored subtotal, tax, and total", () => {
    expect(summariseSessionOrders(orders)).toEqual({
      subtotal: 150.5,
      taxAmount: 7.53,
      total: 158.03,
      itemCount: 4,
      orderCount: 2,
    });
  });

  it("returns zeroes for an empty session", () => {
    expect(summariseSessionOrders([])).toEqual({
      subtotal: 0,
      taxAmount: 0,
      total: 0,
      itemCount: 0,
      orderCount: 0,
    });
  });
});

describe("isSessionStale", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");

  it("is false just before six hours", () => {
    expect(isSessionStale("2026-12-05T04:00:01.000Z", now)).toBe(false);
  });

  it("is true at six hours and after", () => {
    expect(isSessionStale("2026-12-05T04:00:00.000Z", now)).toBe(true);
    expect(isSessionStale("2026-12-05T03:00:00.000Z", now)).toBe(true);
  });

  it("is false for an invalid date", () => {
    expect(isSessionStale("not-a-date", now)).toBe(false);
  });
});

describe("isSessionBlocked", () => {
  const now = new Date("2026-12-05T10:00:00.000Z");

  it("is true only for a stale session with active orders", () => {
    expect(
      isSessionBlocked({
        lastActivityAt: "2026-12-05T03:00:00.000Z",
        activeOrders: 1,
        now,
      }),
    ).toBe(true);
  });

  it("is false for a stale session with no active orders", () => {
    expect(
      isSessionBlocked({
        lastActivityAt: "2026-12-05T03:00:00.000Z",
        activeOrders: 0,
        now,
      }),
    ).toBe(false);
  });

  it("is false for a fresh session with active orders", () => {
    expect(
      isSessionBlocked({
        lastActivityAt: "2026-12-05T09:30:00.000Z",
        activeOrders: 2,
        now,
      }),
    ).toBe(false);
  });
});
