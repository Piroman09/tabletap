import type { Metadata } from "next";
import Link from "next/link";
import { Search, TriangleAlert } from "lucide-react";
import { BusyHoursChart } from "@/components/dashboard/reports/busy-hours-chart";
import { ReportSummaryCards } from "@/components/dashboard/reports/report-summary";
import { SalesExpensesChart } from "@/components/dashboard/reports/sales-expenses-chart";
import { TablePerformance } from "@/components/dashboard/reports/table-performance";
import { TopItemsChart } from "@/components/dashboard/reports/top-items-chart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireOwner } from "@/lib/auth";
import { formatCurrency, validDateKey } from "@/lib/format";
import {
  bucketReportDaily,
  defaultReportRange,
  formatHourRange,
  reportRangeError,
} from "@/lib/reports";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ReportChartBucket,
  ReportData,
  ReportHourRow,
  ReportTopItem,
} from "@/lib/types";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) {
  const { cafe } = await requireOwner();
  const supabase = createSupabaseServerClient();

  const defaults = defaultReportRange();
  const rawFrom = searchParams.from;
  const rawTo = searchParams.to;
  const from = rawFrom ?? defaults.from;
  const to = rawTo ?? defaults.to;
  const rangeError = reportRangeError(from, to);
  const inputFrom = validDateKey(rawFrom) ?? defaults.from;
  const inputTo = validDateKey(rawTo) ?? defaults.to;

  const warning =
    rangeError === "too_long"
      ? strings.reports.rangeTooLong
      : rangeError === "invalid"
        ? strings.reports.invalidRange
        : null;

  let report: ReportData | null = null;
  let unavailable = false;

  if (!warning) {
    const { data, error } = await supabase.rpc("cafe_report", {
      p_cafe_id: cafe.id,
      p_from: from,
      p_to: to,
    });

    if (error) {
      console.error("Could not load report", error);
      unavailable = true;
    } else {
      report = (data as ReportData | null) ?? null;
      if (!report) unavailable = true;
    }
  }

  const buckets = report ? bucketReportDaily(report.daily, from, to) : [];

  return (
    <div>
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.reports.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.reports.subtitle}
        </p>
      </div>

      <form
        method="get"
        className="mt-6 grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end"
      >
        <div>
          <label
            htmlFor="from"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            {strings.reports.from}
          </label>
          <Input id="from" name="from" type="date" defaultValue={inputFrom} />
        </div>
        <div>
          <label
            htmlFor="to"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            {strings.reports.to}
          </label>
          <Input id="to" name="to" type="date" defaultValue={inputTo} />
        </div>
        <Button type="submit">
          <Search />
          {strings.reports.apply}
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/reports">{strings.reports.reset}</Link>
        </Button>
      </form>

      {warning ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          {warning}
        </div>
      ) : unavailable || !report ? (
        <div className="mt-6 max-w-xl rounded-xl border bg-card p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
            <TriangleAlert className="h-5 w-5" />
          </span>
          <h2 className="mt-4 font-display text-xl font-bold tracking-tight">
            {strings.reports.unavailableTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {strings.reports.unavailableBody}
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <ReportSummaryCards summary={report.summary} currency={cafe.currency} />

          <div>
            <SalesExpensesChart buckets={buckets} currency={cafe.currency} />
            <ReportTrendDetails buckets={buckets} currency={cafe.currency} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <TopItemsChart items={report.topItems} currency={cafe.currency} />
              <ReportTopItemsDetails
                items={report.topItems}
                currency={cafe.currency}
              />
            </div>
            <div>
              <BusyHoursChart hours={report.hours} currency={cafe.currency} />
              <ReportBusyHoursDetails
                hours={report.hours}
                currency={cafe.currency}
              />
            </div>
          </div>

          <TablePerformance tables={report.tables} currency={cafe.currency} />
        </div>
      )}
    </div>
  );
}

function ReportTrendDetails({
  buckets,
  currency,
}: {
  buckets: ReportChartBucket[];
  currency: string;
}) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-medium text-primary">
        {strings.reports.viewFigures}
      </summary>
      <div className="mt-2 overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[420px] text-sm">
          <caption className="sr-only">{strings.reports.trend.title}</caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-4 py-3 font-medium">
                {strings.reports.trend.period}
              </th>
              <th className="px-4 py-3 text-right font-medium">
                {strings.reports.trend.sales}
              </th>
              <th className="px-4 py-3 text-right font-medium">
                {strings.reports.trend.expenses}
              </th>
              <th className="px-4 py-3 text-right font-medium">
                {strings.reports.trend.profit}
              </th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((bucket) => (
              <tr key={bucket.startDate} className="border-b last:border-0">
                <td className="px-4 py-3 font-medium">{bucket.label}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatCurrency(bucket.sales, currency)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatCurrency(bucket.expenses, currency)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatCurrency(bucket.profit, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function ReportTopItemsDetails({
  items,
  currency,
}: {
  items: ReportTopItem[];
  currency: string;
}) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-medium text-primary">
        {strings.reports.viewFigures}
      </summary>
      <div className="mt-2 overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[320px] text-sm">
          <caption className="sr-only">{strings.reports.topItems.title}</caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-4 py-3 font-medium">
                {strings.reports.topItems.item}
              </th>
              <th className="px-4 py-3 text-right font-medium">
                {strings.reports.topItems.quantity}
              </th>
              <th className="px-4 py-3 text-right font-medium">
                {strings.reports.topItems.revenue}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr
                key={`${item.name}-${index}`}
                className="border-b last:border-0"
              >
                <td className="px-4 py-3 font-medium">{item.name}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {item.quantity}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatCurrency(item.revenue, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function ReportBusyHoursDetails({
  hours,
  currency,
}: {
  hours: ReportHourRow[];
  currency: string;
}) {
  const rows = hours.filter((row) => row.orders > 0);

  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-medium text-primary">
        {strings.reports.viewFigures}
      </summary>
      <div className="mt-2 overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[320px] text-sm">
          <caption className="sr-only">
            {strings.reports.busyHours.title}
          </caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-4 py-3 font-medium">
                {strings.reports.busyHours.hour}
              </th>
              <th className="px-4 py-3 text-right font-medium">
                {strings.reports.busyHours.orders}
              </th>
              <th className="px-4 py-3 text-right font-medium">
                {strings.reports.busyHours.sales}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.hour} className="border-b last:border-0">
                <td className="px-4 py-3 font-medium">
                  {formatHourRange(row.hour)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {row.orders}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatCurrency(row.sales, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
