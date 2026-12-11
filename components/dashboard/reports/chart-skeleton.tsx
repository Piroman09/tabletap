import { cn } from "@/lib/format";

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "h-full w-full animate-pulse rounded-lg bg-muted",
        className,
      )}
    />
  );
}
