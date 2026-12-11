import type { ReactNode } from "react";
import { cn } from "@/lib/format";

const HEIGHTS = {
  chart: "h-[326px]",
  donut: "h-[490px] sm:h-[286px]",
} as const;

export function ChartFrame({
  children,
  size = "chart",
  empty = false,
}: {
  children: ReactNode;
  size?: keyof typeof HEIGHTS;
  empty?: boolean;
}) {
  return (
    <div
      className={cn(
        "mt-3 flex w-full items-center justify-center rounded-xl border bg-card p-3",
        HEIGHTS[size],
        empty && "border-dashed",
      )}
    >
      {children}
    </div>
  );
}
