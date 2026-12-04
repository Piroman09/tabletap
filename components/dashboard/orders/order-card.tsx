"use client";

import { ArrowRight, Check, Clock3, Loader2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, timeAgo } from "@/lib/format";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";
import { tableLabel, type OrderStatus, type OrderWithDetails } from "@/lib/types";

export type BoardStatus = Extract<OrderStatus, "new" | "preparing" | "ready">;

const nextAction: Record<
  BoardStatus,
  { label: string; next: OrderStatus }
> = {
  new: {
    label: strings.kitchen.startPreparing,
    next: "preparing",
  },
  preparing: {
    label: strings.kitchen.markReady,
    next: "ready",
  },
  ready: {
    label: strings.kitchen.markServed,
    next: "served",
  },
};

export function OrderCard({
  order,
  currency,
  now,
  highlighted,
  aged,
  updating,
  onAdvance,
  onCancel,
}: {
  order: OrderWithDetails;
  currency: string;
  now: number;
  highlighted: boolean;
  aged: boolean;
  updating: boolean;
  onAdvance: (order: OrderWithDetails, status: OrderStatus) => void;
  onCancel: (order: OrderWithDetails) => void;
}) {
  const status = order.status as BoardStatus;
  const action = nextAction[status];
  const table = tableLabel(order.cafe_tables);
  const items = [...(order.order_items ?? [])].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );

  return (
    <article
      className={cn(
        "relative rounded-xl border bg-card p-4 shadow-sm transition-[box-shadow,background-color,border-color] duration-500",
        aged &&
          "border-amber-300 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10",
        highlighted && "border-primary/40 ring-2 ring-primary/40",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {strings.kitchen.order}
          </p>
          <p className="font-display text-3xl font-bold leading-none tracking-tight">
            #{order.order_number}
          </p>
          <p className="mt-1.5 text-sm font-medium text-muted-foreground">
            {strings.kitchen.table} {table ?? "—"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <p className="text-xs text-muted-foreground">
            {timeAgo(order.created_at, now)}
          </p>
          {aged && (
            <Badge variant="warning" className="gap-1 py-1">
              <Clock3 className="h-3 w-3" />
              {strings.kitchen.ageWarning}
            </Badge>
          )}
        </div>
      </div>

      <ul className="mt-3 space-y-1.5 border-t pt-3">
        {items.length === 0 && (
          <li className="text-sm text-muted-foreground">
            {strings.common.loading}
          </li>
        )}
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-baseline justify-between gap-3 text-sm"
          >
            <span className="min-w-0">
              <span className="font-semibold">{item.quantity}×</span>{" "}
              <span className="break-words">{item.item_name}</span>
            </span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {formatCurrency(item.line_total, currency)}
            </span>
          </li>
        ))}
      </ul>

      {order.customer_note && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-200">
            {strings.kitchen.customerNote}
          </p>
          <p className="mt-0.5 whitespace-pre-wrap text-sm text-amber-950 dark:text-amber-100">
            {order.customer_note}
          </p>
        </div>
      )}

      {order.customer_name && (
        <p className="mt-3 text-xs text-muted-foreground">
          {order.customer_name}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between border-t pt-3">
        <span className="text-xs text-muted-foreground">
          {strings.kitchen.total}
        </span>
        <span className="text-sm font-semibold tabular-nums">
          {formatCurrency(order.total, currency)}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        <Button
          type="button"
          className="w-full"
          disabled={updating}
          onClick={() => onAdvance(order, action.next)}
        >
          {updating ? (
            <Loader2 className="animate-spin" />
          ) : status === "ready" ? (
            <Check />
          ) : (
            <ArrowRight />
          )}
          {action.label}
        </Button>
        <button
          type="button"
          disabled={updating}
          onClick={() => onCancel(order)}
          className="flex w-full items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-destructive/5 hover:text-destructive disabled:pointer-events-none disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          {strings.kitchen.cancelOrder}
        </button>
      </div>
    </article>
  );
}
