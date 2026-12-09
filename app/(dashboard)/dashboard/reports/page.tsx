import type { Metadata } from "next";
import Link from "next/link";
import { Search, TriangleAlert } from "lucide-react";
import { ReportSummaryCards } from "@/components/dashboard/reports/report-summary";
import { TablePerformance } from "@/components/dashboard/reports/table-performance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireOwner } from "@/lib/auth";
import { validDateKey } from "@/lib/format";
import { defaultReportRange, reportRangeError } from "@/lib/reports";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ReportData } from "@/lib/types";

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
          <TablePerformance tables={report.tables} currency={cafe.currency} />
        </div>
      )}
    </div>
  );
}
