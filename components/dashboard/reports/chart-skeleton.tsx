import { cn } from "@/lib/format";

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "h-[300px] w-full animate-pulse rounded-xl bg-muted",
        className,
      )}
    />
  );
}
