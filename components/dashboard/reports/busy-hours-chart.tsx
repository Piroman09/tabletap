"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/format";
import { formatHourRange } from "@/lib/reports";
import { strings } from "@/lib/strings";
import type { ReportHourRow } from "@/lib/types";
import { formatCompactCurrency, useReportChartColors } from "./chart-colors";
import { ChartSkeleton } from "./chart-skeleton";
import { ChartTooltipCard } from "./chart-tooltip";

function hourTick(hour: number): string {
  return formatHourRange(hour).split("–")[0] ?? String(hour);
}

export function BusyHoursChart({
  hours,
  currency,
}: {
  hours: ReportHourRow[];
  currency: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const colors = useReportChartColors();

  useEffect(() => {
    setMounted(true);
    setIsTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  const byHour = new Map(hours.map((row) => [row.hour, row]));
  const data = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    orders: byHour.get(hour)?.orders ?? 0,
    sales: byHour.get(hour)?.sales ?? 0,
  }));
  const isEmpty = data.every((row) => row.orders === 0);

  let busiestHour = 0;
  let busiestOrders = -1;
  for (const row of data) {
    if (row.orders > busiestOrders) {
      busiestHour = row.hour;
      busiestOrders = row.orders;
    }
  }

  return (
    <section>
      <h2 className="font-display text-xl font-semibold tracking-tight">
        {strings.reports.busyHours.title}
      </h2>

      {!mounted ? (
        <div className="mt-3">
          <ChartSkeleton />
        </div>
      ) : isEmpty ? (
        <div className="mt-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            {strings.reports.busyHours.empty}
          </p>
        </div>
      ) : (
        <div className="mt-3 rounded-xl border bg-card p-3">
          <div
            role="group"
            className="h-[300px] w-full"
            aria-label={strings.reports.busyHours.chartLabel}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                accessibilityLayer
                margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid stroke={colors.grid} vertical={false} />
                <XAxis
                  dataKey="hour"
                  interval={2}
                  tickFormatter={(value) => hourTick(Number(value))}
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
                    const row = payload?.[0]?.payload as
                      | { hour: number; orders: number; sales: number }
                      | undefined;
                    if (!active || !row) return null;
                    return (
                      <ChartTooltipCard
                        title={formatHourRange(row.hour)}
                        rows={[
                          {
                            label: strings.reports.busyHours.orders,
                            value: String(row.orders),
                          },
                          {
                            label: strings.reports.busyHours.sales,
                            value: formatCurrency(row.sales, currency),
                            color: colors.sales,
                          },
                        ]}
                      />
                    );
                  }}
                />
                <Bar
                  dataKey="sales"
                  name={strings.reports.busyHours.sales}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                >
                  {data.map((row) => (
                    <Cell
                      key={row.hour}
                      fill={
                        row.hour === busiestHour
                          ? colors.sales
                          : colors.salesMuted
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
