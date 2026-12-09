import { describe, expect, it } from "vitest";
import { validDateKey } from "./format";
import {
  bucketReportDaily,
  defaultReportRange,
  formatHourRange,
  getReportChartPeriod,
  reportRangeDays,
  reportRangeError,
} from "./reports";
import type { ReportDailyRow } from "./types";

function daily(
  date: string,
  values: Partial<ReportDailyRow> = {},
): ReportDailyRow {
  return {
    date,
    orders: 0,
    sales: 0,
    netSales: 0,
    expenses: 0,
    profit: 0,
    ...values,
  };
}

describe("validDateKey", () => {
  it("accepts real IST calendar dates", () => {
    expect(validDateKey("2026-12-08")).toBe("2026-12-08");
  });

  it("rejects impossible or malformed dates", () => {
    expect(validDateKey("2026-02-30")).toBeNull();
    expect(validDateKey("08-12-2026")).toBeNull();
    expect(validDateKey(undefined)).toBeNull();
    expect(validDateKey(null)).toBeNull();
  });
});

describe("report ranges", () => {
  it("defaults to 30 inclusive IST days", () => {
    expect(defaultReportRange("2026-12-08")).toEqual({
      from: "2026-11-09",
      to: "2026-12-08",
    });
  });

  it("counts both ends", () => {
    expect(reportRangeDays("2026-12-08", "2026-12-08")).toBe(1);
  });

  it("rejects backwards, malformed, and too-long ranges", () => {
    expect(reportRangeError("2026-12-09", "2026-12-08")).toBe("invalid");
    expect(reportRangeError("2026-02-30", "2026-12-08")).toBe("invalid");
    expect(reportRangeError("2025-12-08", "2026-12-08")).toBeNull();
    expect(reportRangeError("2025-12-07", "2026-12-08")).toBe("too_long");
  });
});

describe("chart periods", () => {
  it("switches at 45 and 180 days", () => {
    expect(getReportChartPeriod(45)).toBe("day");
    expect(getReportChartPeriod(46)).toBe("week");
    expect(getReportChartPeriod(180)).toBe("week");
    expect(getReportChartPeriod(181)).toBe("month");
  });
});

describe("bucketReportDaily", () => {
  it("builds daily buckets with exact labels and profit", () => {
    const buckets = bucketReportDaily(
      [
        daily("2026-12-07", {
          orders: 1,
          sales: 105,
          netSales: 100,
          expenses: 20,
        }),
        daily("2026-12-08", {
          orders: 2,
          sales: 210,
          netSales: 200,
          expenses: 10,
        }),
      ],
      "2026-12-07",
      "2026-12-08",
    );

    expect(buckets).toHaveLength(2);
    expect(buckets[0]).toMatchObject({
      key: "2026-12-07",
      label: "7 Dec",
      startDate: "2026-12-07",
      endDate: "2026-12-07",
      orders: 1,
      sales: 105,
      expenses: 20,
      profit: 80,
    });
    expect(buckets[1].profit).toBe(190);
  });

  it("groups Monday–Sunday weeks and clamps partial edges", () => {
    const buckets = bucketReportDaily(
      [],
      "2026-11-02",
      "2026-12-17",
    );

    expect(buckets).toHaveLength(7);
    expect(buckets[0]).toMatchObject({
      key: "2026-11-02",
      label: "2–8 Nov",
      startDate: "2026-11-02",
      endDate: "2026-11-08",
    });
    expect(buckets[4]).toMatchObject({
      key: "2026-11-30",
      label: "30 Nov–6 Dec",
    });
    expect(buckets[6]).toMatchObject({
      key: "2026-12-14",
      label: "14–17 Dec",
      startDate: "2026-12-14",
      endDate: "2026-12-17",
    });
  });

  it("groups months and keeps zero buckets", () => {
    const buckets = bucketReportDaily(
      [
        daily("2026-01-15", {
          orders: 1,
          sales: 100,
          netSales: 80,
          expenses: 30,
        }),
      ],
      "2025-12-01",
      "2026-05-31",
    );

    expect(buckets.map((bucket) => bucket.label)).toEqual([
      "Dec 2025",
      "Jan 2026",
      "Feb 2026",
      "Mar 2026",
      "Apr 2026",
      "May 2026",
    ]);
    expect(buckets[0]).toMatchObject({
      orders: 0,
      sales: 0,
      expenses: 0,
      profit: 0,
    });
    expect(buckets[1].profit).toBe(50);
  });
});

describe("formatHourRange", () => {
  it("labels the hour and the next hour", () => {
    expect(formatHourRange(0)).toBe("12 AM–1 AM");
    expect(formatHourRange(12)).toBe("12 PM–1 PM");
    expect(formatHourRange(23)).toBe("11 PM–12 AM");
  });
});
