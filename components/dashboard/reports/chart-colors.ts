"use client";

import { useTheme } from "next-themes";

export interface ReportChartPalette {
  sales: string;
  expenses: string;
  salesMuted: string;
  grid: string;
  axis: string;
  tooltipBackground: string;
  tooltipBorder: string;
  categories: readonly string[];
}

const LIGHT_PALETTE: ReportChartPalette = {
  sales: "#1a5b40",
  expenses: "#d97706",
  salesMuted: "#9dc3b1",
  grid: "#e7e2dc",
  axis: "#6b625c",
  tooltipBackground: "#ffffff",
  tooltipBorder: "#e7e2dc",
  categories: [
    "#1a5b40",
    "#d97706",
    "#2563eb",
    "#9333ea",
    "#dc2626",
    "#0891b2",
    "#65a30d",
  ],
};

const DARK_PALETTE: ReportChartPalette = {
  sales: "#5cc49a",
  expenses: "#fbbf24",
  salesMuted: "#2f6450",
  grid: "#3a332d",
  axis: "#a8a19b",
  tooltipBackground: "#1b1815",
  tooltipBorder: "#3a332d",
  categories: [
    "#5cc49a",
    "#fbbf24",
    "#60a5fa",
    "#c084fc",
    "#f87171",
    "#22d3ee",
    "#a3e635",
  ],
};

export function useReportChartColors(): ReportChartPalette {
  const { resolvedTheme } = useTheme();
  return resolvedTheme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
}

export function formatCompactCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number.isFinite(value) ? value : 0);
}
