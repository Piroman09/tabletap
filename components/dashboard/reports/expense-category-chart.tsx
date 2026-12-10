"use client";

import { useEffect, useState } from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { formatCurrency } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { ReportExpenseCategoryRow } from "@/lib/types";
import { EXPENSE_CATEGORIES } from "@/lib/validations";
import { useReportChartColors } from "./chart-colors";
import { ChartSkeleton } from "./chart-skeleton";
import { ChartTooltipCard } from "./chart-tooltip";

type DonutRow = ReportExpenseCategoryRow & {
  label: string;
  color: string;
  percent: number;
};

function formatPercent(value: number): string {
  return `${Number(value.toFixed(1))}%`;
}

export function ExpenseCategoryChart({
  categories,
  currency,
}: {
  categories: ReportExpenseCategoryRow[];
  currency: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const colors = useReportChartColors();

  useEffect(() => {
    setMounted(true);
    setIsTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  const total = categories.reduce((sum, row) => sum + row.total, 0);
  const rows: DonutRow[] = categories.map((row) => {
    const colorIndex = EXPENSE_CATEGORIES.indexOf(row.category);
    return {
      ...row,
      label: strings.reports.expenseCategories[row.category],
      color: colors.categories[colorIndex % colors.categories.length],
      percent: total > 0 ? (row.total / total) * 100 : 0,
    };
  });

  return (
    <section>
      <h2 className="font-display text-xl font-semibold tracking-tight">
        {strings.reports.expenses.byCategory}
      </h2>

      {!mounted ? (
        <div className="mt-3">
          <ChartSkeleton />
        </div>
      ) : categories.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            {strings.reports.expenses.categoryEmpty}
          </p>
        </div>
      ) : (
        <div className="mt-3 rounded-xl border bg-card p-3">
          <div
            role="group"
            aria-label={strings.reports.expenses.categoryChartLabel}
            className="grid gap-4 sm:grid-cols-[minmax(0,260px)_1fr] sm:items-center"
          >
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart accessibilityLayer>
                  <Pie
                    data={rows}
                    dataKey="total"
                    nameKey="label"
                    innerRadius="55%"
                    outerRadius="80%"
                    paddingAngle={2}
                    isAnimationActive={false}
                    stroke="none"
                  >
                    {rows.map((row) => (
                      <Cell key={row.category} fill={row.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    trigger={isTouch ? "click" : "hover"}
                    content={({ active, payload }) => {
                      const row = payload?.[0]?.payload as DonutRow | undefined;
                      if (!active || !row) return null;
                      return (
                        <ChartTooltipCard
                          title={row.label}
                          rows={[
                            {
                              label: strings.reports.expenses.amount,
                              value: formatCurrency(row.total, currency),
                              color: row.color,
                            },
                            {
                              label: strings.reports.expenses.percentage,
                              value: formatPercent(row.percent),
                            },
                          ]}
                        />
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <ul className="space-y-2">
              {rows.map((row) => (
                <li
                  key={row.category}
                  className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm"
                >
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {row.label}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatCurrency(row.total, currency)}
                  </span>
                  <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
                    {formatPercent(row.percent)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
