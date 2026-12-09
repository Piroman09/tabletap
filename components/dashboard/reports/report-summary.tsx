import { formatCurrency } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { ReportSummary } from "@/lib/types";

export function ReportSummaryCards({
  summary,
  currency,
}: {
  summary: ReportSummary;
  currency: string;
}) {
  const isLoss = summary.profit < 0;

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {strings.reports.summary.sales}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold">
            {formatCurrency(summary.sales, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {strings.reports.summary.salesHint}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {strings.reports.summary.expenses}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold">
            {formatCurrency(summary.expenses, currency)}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {isLoss ? strings.reports.summary.loss : strings.reports.summary.profit}
          </p>
          <p
            className={`mt-0.5 font-display text-xl font-bold ${isLoss ? "text-destructive" : ""}`}
          >
            {formatCurrency(isLoss ? Math.abs(summary.profit) : summary.profit, currency)}
          </p>
          {isLoss ? (
            <p className="mt-1 text-xs font-medium text-destructive">
              {strings.reports.summary.loss}
            </p>
          ) : null}
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {strings.reports.summary.orders}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold">{summary.orders}</p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {strings.reports.summary.average}
          </p>
          <p className="mt-0.5 font-display text-xl font-bold">
            {formatCurrency(summary.average, currency)}
          </p>
        </div>
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        {summary.tax > 0
          ? strings.reports.summary.taxNote.replace(
              "{amount}",
              formatCurrency(summary.tax, currency),
            )
          : strings.reports.summary.profitNote}
      </p>
    </div>
  );
}
