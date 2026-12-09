import { formatCurrency } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { ReportTableRow } from "@/lib/types";

export function TablePerformance({
  tables,
  currency,
}: {
  tables: ReportTableRow[];
  currency: string;
}) {
  const rows = tables.slice(0, 10);

  return (
    <section className="mt-6">
      <h2 className="font-display text-xl font-semibold tracking-tight">
        {strings.reports.tables.title}
      </h2>

      {rows.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            {strings.reports.tables.empty}
          </p>
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[320px] text-sm" aria-label={strings.reports.tables.title}>
            <caption className="sr-only">{strings.reports.tables.title}</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-medium">{strings.reports.tables.table}</th>
                <th className="px-4 py-3 text-right font-medium">
                  {strings.reports.tables.orders}
                </th>
                <th className="px-4 py-3 text-right font-medium">
                  {strings.reports.tables.sales}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">
                    {row.label || strings.reports.tables.noTable}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.orders}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatCurrency(row.sales, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
