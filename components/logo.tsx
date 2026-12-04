import { cn } from "@/lib/utils";

export function Logo({
  className,
  compact = false,
  inverted = false,
}: {
  className?: string;
  compact?: boolean;
  inverted?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative grid h-9 w-9 shrink-0 grid-cols-2 grid-rows-2 gap-[3px] rounded-[10px] p-[7px]",
          inverted ? "bg-brand-foreground" : "bg-brand",
        )}
        aria-hidden="true"
      >
        <span
          className={cn(
            "rounded-[2px]",
            inverted ? "bg-brand" : "bg-brand-foreground",
          )}
        />
        <span
          className={cn(
            "rounded-[2px] opacity-60",
            inverted ? "bg-brand" : "bg-brand-foreground",
          )}
        />
        <span
          className={cn(
            "rounded-[2px] opacity-60",
            inverted ? "bg-brand" : "bg-brand-foreground",
          )}
        />
        <span
          className={cn(
            "rounded-full",
            inverted ? "bg-brand" : "bg-brand-foreground",
          )}
        />
      </span>
      {!compact && (
        <span
          className={cn(
            "font-display text-[1.35rem] font-bold leading-none tracking-[-0.03em]",
            inverted ? "text-brand-foreground" : "text-foreground",
          )}
        >
          TableTap
        </span>
      )}
    </span>
  );
}
