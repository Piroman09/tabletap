"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { ReportChartBucket } from "@/lib/types";
import { formatCompactCurrency, useReportChartColors } from "./chart-colors";
import { ChartSkeleton } from "./chart-skeleton";
import { ChartTooltipCard } from "./chart-tooltip";

type SeriesKey = "sales" | "expenses";

export function SalesExpensesChart({
  buckets,
  currency,
}: {
  buckets: ReportChartBucket[];
  currency: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    sales: true,
    expenses: true,
  });
  const colors = useReportChartColors();

  useEffect(() => {
    setMounted(true);
    setIsTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  const isEmpty = buckets.every(
    (bucket) => bucket.sales === 0 && bucket.expenses === 0,
  );

  function toggleSeries(series: SeriesKey) {
    setVisible((current) => {
      const next = { ...current, [series]: !current[series] };
      return next.sales || next.expenses ? next : current;
    });
  }

  const toggleClass =
    "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-tight">
          {strings.reports.trend.title}
        </h2>
        {mounted && !isEmpty ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={visible.sales}
              disabled={visible.sales && !visible.expenses}
              onClick={() => toggleSeries("sales")}
              className={toggleClass}
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: colors.sales,
                  opacity: visible.sales ? 1 : 0.35,
                }}
              />
              {strings.reports.trend.sales}
            </button>
            <button
              type="button"
              aria-pressed={visible.expenses}
              disabled={visible.expenses && !visible.sales}
              onClick={() => toggleSeries("expenses")}
              className={toggleClass}
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: colors.expenses,
                  opacity: visible.expenses ? 1 : 0.35,
                }}
              />
              {strings.reports.trend.expenses}
            </button>
          </div>
        ) : null}
      </div>

      {!mounted ? (
        <div className="mt-3">
          <ChartSkeleton />
        </div>
      ) : isEmpty ? (
        <div className="mt-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            {strings.reports.trend.noData}
          </p>
        </div>
      ) : (
        <div className="mt-3 rounded-xl border bg-card p-3">
          <div
            role="group"
            className="h-[300px] w-full"
            aria-label={strings.reports.trend.chartLabel}
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={buckets}
                accessibilityLayer
                margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid stroke={colors.grid} vertical={false} />
                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={24}
                  tick={{ fill: colors.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: colors.grid }}
                />
                <YAxis
                  width={60}
                  tickFormatter={(value) =>
                    formatCompactCurrency(Number(value), currency)
                  }
                  tick={{ fill: colors.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  trigger={isTouch ? "click" : "hover"}
                  cursor={{ fill: colors.grid, opacity: 0.35 }}
                  content={({ active, payload }) => {
                    const bucket = payload?.[0]?.payload as
                      | ReportChartBucket
                      | undefined;
                    if (!active || !bucket) return null;
                    return (
                      <ChartTooltipCard
                        title={bucket.label}
                        rows={[
                          {
                            label: strings.reports.trend.sales,
                            value: formatCurrency(bucket.sales, currency),
                            color: colors.sales,
                          },
                          {
                            label: strings.reports.trend.expenses,
                            value: formatCurrency(bucket.expenses, currency),
                            color: colors.expenses,
                          },
                          {
                            label: strings.reports.trend.profit,
                            value: formatCurrency(bucket.profit, currency),
                          },
                        ]}
                      />
                    );
                  }}
                />
                {visible.sales ? (
                  <Bar
                    dataKey="sales"
                    name={strings.reports.trend.sales}
                    fill={colors.sales}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                ) : null}
                {visible.expenses ? (
                  <Line
                    dataKey="expenses"
                    name={strings.reports.trend.expenses}
                    type="monotone"
                    stroke={colors.expenses}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                ) : null}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
