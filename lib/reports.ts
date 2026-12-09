import { istDateKey, roundMoney, validDateKey } from "./format";
import type {
  ReportChartBucket,
  ReportChartPeriod,
  ReportDailyRow,
} from "./types";

export const REPORT_DEFAULT_DAYS = 30;
export const REPORT_MAX_DAYS = 366;
export const REPORT_DAILY_BUCKETS_MAX = 45;
export const REPORT_WEEKLY_BUCKETS_MAX = 180;

export type ReportRangeError = "invalid" | "too_long" | null;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function addDaysToDateKey(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function defaultReportRange(today = istDateKey()): {
  from: string;
  to: string;
} {
  return {
    from: addDaysToDateKey(today, -(REPORT_DEFAULT_DAYS - 1)),
    to: today,
  };
}

export function reportRangeDays(from: string, to: string): number {
  if (!validDateKey(from) || !validDateKey(to) || from > to) return 0;
  const start = Date.parse(`${from}T00:00:00.000Z`);
  const end = Date.parse(`${to}T00:00:00.000Z`);
  return Math.round((end - start) / 86_400_000) + 1;
}

export function reportRangeError(from: string, to: string): ReportRangeError {
  if (!validDateKey(from) || !validDateKey(to) || from > to) return "invalid";
  if (reportRangeDays(from, to) > REPORT_MAX_DAYS) return "too_long";
  return null;
}

export function getReportChartPeriod(dayCount: number): ReportChartPeriod {
  if (dayCount <= REPORT_DAILY_BUCKETS_MAX) return "day";
  if (dayCount <= REPORT_WEEKLY_BUCKETS_MAX) return "week";
  return "month";
}

function hourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const period = normalized < 12 ? "AM" : "PM";
  const display = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${display} ${period}`;
}

export function formatHourRange(hour: number): string {
  return `${hourLabel(hour)}–${hourLabel(hour + 1)}`;
}

function dayOfMonth(dateKey: string): string {
  return String(Number(dateKey.slice(8, 10)));
}

function monthShort(dateKey: string): string {
  return MONTHS[Number(dateKey.slice(5, 7)) - 1] ?? "";
}

function dayLabel(dateKey: string): string {
  return `${dayOfMonth(dateKey)} ${monthShort(dateKey)}`;
}

function weekLabel(startDate: string, endDate: string): string {
  if (startDate === endDate) return dayLabel(startDate);
  const startMonth = monthShort(startDate);
  const endMonth = monthShort(endDate);
  if (startMonth === endMonth) {
    return `${dayOfMonth(startDate)}–${dayOfMonth(endDate)} ${startMonth}`;
  }
  return `${dayOfMonth(startDate)} ${startMonth}–${dayOfMonth(endDate)} ${endMonth}`;
}

function monthLabel(dateKey: string): string {
  return `${monthShort(dateKey)} ${dateKey.slice(0, 4)}`;
}

function weekStart(dateKey: string): string {
  const day = new Date(`${dateKey}T00:00:00.000Z`).getUTCDay();
  return addDaysToDateKey(dateKey, -((day + 6) % 7));
}

function groupKey(dateKey: string, period: ReportChartPeriod): string {
  if (period === "week") return weekStart(dateKey);
  if (period === "month") return dateKey.slice(0, 7);
  return dateKey;
}

export function bucketReportDaily(
  rows: ReportDailyRow[],
  from: string,
  to: string,
): ReportChartBucket[] {
  const days = reportRangeDays(from, to);
  if (days === 0) return [];

  const period = getReportChartPeriod(days);
  const lookup = new Map<string, ReportDailyRow>();
  for (const row of rows) lookup.set(row.date, row);

  const byKey = new Map<
    string,
    {
      key: string;
      startDate: string;
      endDate: string;
      orders: number;
      sales: number;
      netSales: number;
      expenses: number;
    }
  >();

  for (let offset = 0; offset < days; offset++) {
    const date = addDaysToDateKey(from, offset);
    const key = groupKey(date, period);
    let bucket = byKey.get(key);

    if (!bucket) {
      bucket = {
        key,
        startDate: date,
        endDate: date,
        orders: 0,
        sales: 0,
        netSales: 0,
        expenses: 0,
      };
      byKey.set(key, bucket);
    }

    bucket.endDate = date;

    const row = lookup.get(date);
    if (row) {
      bucket.orders += row.orders;
      bucket.sales += row.sales;
      bucket.netSales += row.netSales;
      bucket.expenses += row.expenses;
    }
  }

  return Array.from(byKey.values())
    .map((bucket) => ({
      key: bucket.key,
      label:
        period === "week"
          ? weekLabel(bucket.startDate, bucket.endDate)
          : period === "month"
            ? monthLabel(bucket.startDate)
            : dayLabel(bucket.startDate),
      startDate: bucket.startDate,
      endDate: bucket.endDate,
      orders: bucket.orders,
      sales: roundMoney(bucket.sales),
      expenses: roundMoney(bucket.expenses),
      profit: roundMoney(bucket.netSales - bucket.expenses),
    }))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}
