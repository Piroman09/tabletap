export function ChartTooltipCard({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ label: string; value: string; color?: string }>;
}) {
  return (
    <div
      role="tooltip"
      className="min-w-[160px] rounded-lg border bg-card p-3 text-xs shadow-md"
      style={{ color: "hsl(var(--card-foreground))" }}
    >
      <p className="font-medium">{title}</p>
      <dl className="mt-2 space-y-1">
        {rows.map((row, index) => (
          <div
            key={`${row.label}-${index}`}
            className="flex items-center justify-between gap-4"
          >
            <dt className="flex items-center gap-2 text-muted-foreground">
              {row.color ? (
                <span
                  aria-hidden
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: row.color }}
                />
              ) : null}
              {row.label}
            </dt>
            <dd className="font-medium tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
