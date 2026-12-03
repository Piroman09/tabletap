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
