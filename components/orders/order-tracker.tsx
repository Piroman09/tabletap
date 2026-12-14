"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Info,
  ReceiptText,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { accentStyle, normalizeAccentPreset } from "@/lib/branding";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";
import type { OrderStatus, PublicOrder } from "@/lib/types";

const steps: Array<{ status: OrderStatus; label: string }> = [
  { status: "new", label: strings.tracking.new },
  { status: "preparing", label: strings.tracking.preparing },
  { status: "ready", label: strings.tracking.ready },
  { status: "served", label: strings.tracking.served },
];

const statusStyles: Record<OrderStatus, string> = {
  new: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  preparing:
    "bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  ready:
    "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  served: "bg-muted text-secondary-foreground",
  cancelled:
    "bg-destructive/10 text-destructive dark:bg-destructive/15 dark:text-red-300",
};

function statusLabel(status: OrderStatus) {
  return {
    new: strings.tracking.new,
    preparing: strings.tracking.preparing,
    ready: strings.tracking.ready,
    served: strings.tracking.served,
    cancelled: strings.tracking.cancelled,
  }[status];
}

export function OrderTracker({
  initialOrder,
  publicToken,
}: {
  initialOrder: PublicOrder;
  publicToken: string;
}) {
  const [order, setOrder] = useState(initialOrder);

  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const response = await fetch(
          `/api/orders/${encodeURIComponent(publicToken)}`,
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const next = (await response.json()) as PublicOrder;
        if (active) setOrder(next);
      } catch {
        // Keep the last known status; the next poll will retry.
      }
    }

    const timer = window.setInterval(refresh, 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [publicToken]);

  const currentIndex = steps.findIndex((step) => step.status === order.status);
  const cancelled = order.status === "cancelled";
  const accent = normalizeAccentPreset(order.cafe.accentPreset);

  return (
    <div
      data-accent={accent}
      style={accentStyle(accent)}
      className="min-h-screen bg-background pb-12"
    >
      <div className="mx-auto max-w-lg px-4 pt-6">
        <header className="flex items-center gap-3">
          {order.cafe.logoUrl ? (
            <Image
              src={order.cafe.logoUrl}
              alt={order.cafe.name}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border object-cover"
            />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 font-display text-lg font-bold text-primary">
              {order.cafe.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold">
              {order.cafe.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {order.tableLabel ? `Table ${order.tableLabel} · ` : ""}
              {formatDateTime(order.createdAt)}
            </p>
          </div>
        </header>

        <div className="mt-6 rounded-2xl border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {strings.tracking.order}
              </p>
              <p className="font-display text-4xl font-bold leading-none tracking-tight">
                #{order.orderNumber}
              </p>
            </div>
            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold",
                statusStyles[order.status],
              )}
            >
              {statusLabel(order.status)}
            </span>
          </div>

          {!cancelled && (
            <div className="mt-7">
              <div className="flex items-start">
                {steps.map((step, index) => {
                  const complete = index < currentIndex;
                  const current = index === currentIndex;
                  return (
                    <div key={step.status} className="flex flex-1 flex-col">
                      <div className="flex items-center">
                        <div
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                            complete || current
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-muted-foreground",
                          )}
                        >
                          {complete ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            index + 1
                          )}
                        </div>
                        {index < steps.length - 1 && (
                          <div
                            className={cn(
                              "h-0.5 flex-1",
                              index < currentIndex
                                ? "bg-primary"
                                : "bg-border",
                            )}
                          />
                        )}
                      </div>
                      <p
                        className={cn(
                          "mt-2 pr-2 text-[11px] font-medium leading-tight",
                          current
                            ? "text-primary"
                            : complete
                              ? "text-foreground"
                              : "text-muted-foreground",
                        )}
                      >
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {cancelled && (
            <p className="mt-4 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              {strings.tracking.cancelledBody}
            </p>
          )}
          {order.status === "served" && (
            <p className="mt-4 rounded-lg bg-primary/5 px-3 py-2.5 text-sm text-primary">
              {strings.tracking.servedBody}
            </p>
          )}
        </div>

        <section className="mt-4 rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2">
            <ReceiptText className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold">{strings.cart.title}</h2>
          </div>
          <div className="mt-2 divide-y">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span className="mt-0.5 flex h-5 min-w-5 items-center justify-center rounded bg-muted px-1 text-[10px] font-bold text-muted-foreground">
                    {item.quantity}×
                  </span>
                  <p className="text-sm leading-snug">{item.name}</p>
                </div>
                <p className="shrink-0 text-sm font-medium">
                  {formatCurrency(item.lineTotal, order.cafe.currency)}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-1 space-y-1.5 border-t pt-3 text-sm">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>{strings.cart.subtotal}</span>
              <span>{formatCurrency(order.subtotal, order.cafe.currency)}</span>
            </div>
            {order.taxAmount > 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{strings.cart.tax}</span>
                <span>
                  {formatCurrency(order.taxAmount, order.cafe.currency)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1 text-base font-semibold">
              <span>{strings.cart.total}</span>
              <span>{formatCurrency(order.total, order.cafe.currency)}</span>
            </div>
          </div>
        </section>

        {order.customerNote && (
          <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              {strings.tracking.note}
            </p>
            <p className="mt-1 text-sm text-amber-950 dark:text-amber-100">
              {order.customerNote}
            </p>
          </section>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-primary/5 px-4 py-3 text-xs text-primary">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{strings.tracking.payAtCounter}</span>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {order.menuUrl && (
            <Button asChild size="lg">
              <Link href={order.menuUrl}>
                {strings.tracking.orderMore}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
          {order.tableBillUrl && (
            <Button asChild size="lg" variant="outline">
              <Link href={order.tableBillUrl}>
                <ReceiptText className="h-4 w-4" />
                {strings.tracking.tableBill}
              </Link>
            </Button>
          )}
          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
            {strings.tracking.refreshing}
          </p>
        </div>

        <div className="mt-8 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <UtensilsCrossed className="h-3 w-3" />
          {strings.menu.poweredBy} {strings.brand}
        </div>
      </div>
    </div>
  );
}
