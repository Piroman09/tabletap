"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { ReportTopItem } from "@/lib/types";
import { formatCompactCurrency, useReportChartColors } from "./chart-colors";
import { ChartFrame } from "./chart-frame";
import { ChartSkeleton } from "./chart-skeleton";
import { ChartTooltipCard } from "./chart-tooltip";

const MAX_LABEL_LENGTH = 16;

function truncateLabel(value: string): string {
  return value.length > MAX_LABEL_LENGTH
    ? `${value.slice(0, MAX_LABEL_LENGTH - 1)}…`
    : value;
}

export function TopItemsChart({
  items,
  currency,
}: {
  items: ReportTopItem[];
  currency: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const colors = useReportChartColors();

  useEffect(() => {
    setMounted(true);
    setIsTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  const rows = items.slice(0, 10);
  const isEmpty = rows.length === 0;

  return (
    <section>
      <h2 className="font-display text-xl font-semibold tracking-tight">
        {strings.reports.topItems.title}
      </h2>

      {!mounted ? (
        <ChartFrame>
          <ChartSkeleton />
        </ChartFrame>
      ) : isEmpty ? (
        <ChartFrame empty>
          <p className="px-6 text-center text-sm text-muted-foreground">
            {strings.reports.topItems.empty}
          </p>
        </ChartFrame>
      ) : (
        <ChartFrame>
          <div
            role="group"
            className="h-full w-full"
            aria-label={strings.reports.topItems.chartLabel}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rows}
                layout="vertical"
                accessibilityLayer
                margin={{ top: 8, right: 12, bottom: 4, left: 0 }}
              >
                <CartesianGrid stroke={colors.grid} horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(value) =>
                    formatCompactCurrency(Number(value), currency)
                  }
                  tick={{ fill: colors.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: colors.grid }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={110}
                  tickFormatter={(value) => truncateLabel(String(value))}
                  tick={{ fill: colors.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  trigger={isTouch ? "click" : "hover"}
                  cursor={{ fill: colors.grid, opacity: 0.35 }}
                  content={({ active, payload }) => {
                    const item = payload?.[0]?.payload as
                      | ReportTopItem
                      | undefined;
                    if (!active || !item) return null;
                    return (
                      <ChartTooltipCard
                        title={item.name}
                        rows={[
                          {
                            label: strings.reports.topItems.quantity,
                            value: String(item.quantity),
                          },
                          {
                            label: strings.reports.topItems.revenue,
                            value: formatCurrency(item.revenue, currency),
                            color: colors.sales,
                          },
                        ]}
                      />
                    );
                  }}
                />
                <Bar
                  dataKey="revenue"
                  name={strings.reports.topItems.revenue}
                  fill={colors.sales}
                  radius={[0, 4, 4, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartFrame>
      )}
    </section>
  );
}
