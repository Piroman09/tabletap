"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ReceiptText,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  accentStyle,
  normalizeAccentPreset,
  type AccentPreset,
} from "@/lib/branding";
import { formatCurrency, formatTime } from "@/lib/format";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";
import type {
  OrderStatus,
  PublicTableState,
  ServiceRequestSummary,
  ServiceRequestType,
} from "@/lib/types";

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

function activeRequest(
  requests: ServiceRequestSummary[],
  type: ServiceRequestType,
) {
  return requests.find(
    (request) =>
      request.type === type &&
      (request.status === "open" || request.status === "acknowledged"),
  );
}

export function TableBill({
  qrToken,
  initialState,
  currency,
  accent,
}: {
  qrToken: string;
  initialState: PublicTableState;
  currency: string;
  accent: AccentPreset;
}) {
  const [state, setState] = useState(initialState);
  const [pending, setPending] = useState<ServiceRequestType | null>(null);
  const [closedAfterSession, setClosedAfterSession] = useState(false);
  const hadSession = useRef(Boolean(initialState.session));

  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const response = await fetch(
          `/api/tables/${encodeURIComponent(qrToken)}/state`,
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const next = (await response.json()) as PublicTableState;
        if (!active) return;

        if (next.session) {
          hadSession.current = true;
          setClosedAfterSession(false);
        } else if (hadSession.current && !next.blocked) {
          setClosedAfterSession(true);
        }

        setState(next);
      } catch {
        // Keep the last known bill; the next poll will retry.
      }
    }

    const timer = window.setInterval(refresh, 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [qrToken]);

  async function sendRequest(type: ServiceRequestType) {
    if (pending) return;
    setPending(type);

    try {
      const response = await fetch(
        `/api/tables/${encodeURIComponent(qrToken)}/requests`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type }),
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        request?: ServiceRequestSummary;
        error?: string;
      };

      if (!response.ok || !payload.request) {
        toast.error(payload.error ?? strings.common.somethingWrong);
        return;
      }

      const request = payload.request;
      setState((current) => ({
        ...current,
        requests: [
          ...current.requests.filter((item) => item.type !== type),
          request,
        ],
      }));

      toast.success(
        type === "waiter"
          ? strings.service.waiterNotified
          : strings.service.billRequested,
      );
    } catch {
      toast.error(strings.common.somethingWrong);
    } finally {
      setPending(null);
    }
  }

  const waiter = activeRequest(state.requests, "waiter");
  const bill = activeRequest(state.requests, "bill");
  const waiterLabel =
    waiter?.status === "acknowledged"
      ? strings.service.staffOnWay
      : waiter
        ? strings.service.waiterNotified
        : strings.service.callWaiter;
  const billLabel =
    bill?.status === "acknowledged"
      ? strings.service.preparingBill
      : bill
        ? strings.service.billRequested
        : strings.service.requestBill;

  const closed =
    !state.session && Boolean(state.recentlyClosedAt || closedAfterSession);
  const resolvedAccent = normalizeAccentPreset(accent);

  return (
    <div
      data-accent={resolvedAccent}
      style={accentStyle(resolvedAccent)}
      className="min-h-screen bg-background pb-12"
    >
      <div className="mx-auto max-w-2xl px-4 pt-6">
        <header className="flex items-center gap-3">
          {state.cafe.logoUrl ? (
            <Image
              src={state.cafe.logoUrl}
              alt={state.cafe.name}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border object-cover"
            />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 font-display text-lg font-bold text-primary">
              {state.cafe.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold">
              {state.cafe.name}
            </p>
            <p className="text-xs text-muted-foreground">
              Table {state.table.label} · Dine in
            </p>
          </div>
          <ThemeToggle className="ml-auto" />
        </header>

        <div className="mt-6">
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {strings.bill.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {strings.bill.subtitle}
          </p>
        </div>

        {state.blocked ? (
          <section className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="text-sm font-medium leading-relaxed text-amber-900 dark:text-amber-100">
              {strings.service.blocked}
            </p>
            <Button
              type="button"
              className="mt-4"
              variant="outline"
              onClick={() => void sendRequest("waiter")}
              disabled={pending !== null || Boolean(waiter)}
            >
              <BellRing className="h-4 w-4" />
              {waiterLabel}
            </Button>
          </section>
        ) : !state.session ? (
          <section className="mt-5 rounded-xl border bg-card p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              {closed ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : (
                <ReceiptText className="h-6 w-6" />
              )}
            </span>
            <h2 className="mt-4 font-display text-xl font-bold tracking-tight">
              {closed ? strings.bill.closedTitle : strings.bill.noOpenTitle}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {closed ? strings.bill.closedBody : strings.bill.noOpenBody}
            </p>
            <Button asChild size="lg" className="mt-5">
              <Link href={`/m/${qrToken}`}>
                {strings.service.orderMore}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </section>
        ) : (
          <>
            {bill && (
              <div className="mt-5 flex items-center gap-2 rounded-xl bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
                <ReceiptText className="h-4 w-4 shrink-0" />
                {billLabel}
              </div>
            )}

            <section className="mt-5">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-lg font-bold tracking-tight">
                  {strings.bill.orders}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {state.session.itemCount}{" "}
                  {state.session.itemCount === 1
                    ? strings.menu.item
                    : strings.menu.items}
                </p>
              </div>

              <div className="mt-3 space-y-3">
                {state.session.orders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-xl border bg-card p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold">
                          {strings.tracking.order} #{order.orderNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {order.customerName
                            ? `${order.customerName} · `
                            : ""}
                          {formatTime(order.createdAt)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-bold",
                          statusStyles[order.status],
                        )}
                      >
                        {statusLabel(order.status)}
                      </span>
                    </div>

                    <div className="mt-3 divide-y">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 py-2.5"
                        >
                          <div className="flex min-w-0 items-start gap-2">
                            <span className="mt-0.5 flex h-5 min-w-5 items-center justify-center rounded bg-muted px-1 text-[10px] font-bold text-muted-foreground">
                              {item.quantity}×
                            </span>
                            <p className="min-w-0 break-words text-sm leading-snug">
                              {item.name}
                            </p>
                          </div>
                          <p className="shrink-0 text-sm font-medium">
                            {formatCurrency(item.lineTotal, currency)}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-1 space-y-1 border-t pt-2.5 text-xs">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>{strings.bill.subtotal}</span>
                        <span>{formatCurrency(order.subtotal, currency)}</span>
                      </div>
                      {order.taxAmount > 0 && (
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>{strings.bill.tax}</span>
                          <span>{formatCurrency(order.taxAmount, currency)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-0.5 text-sm font-semibold">
                        <span>{strings.bill.total}</span>
                        <span>{formatCurrency(order.total, currency)}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="mt-4 rounded-xl border bg-card p-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>{strings.bill.subtotal}</span>
                  <span>
                    {formatCurrency(state.session.subtotal, currency)}
                  </span>
                </div>
                {state.session.taxAmount > 0 && (
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{strings.bill.tax}</span>
                    <span>
                      {formatCurrency(state.session.taxAmount, currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1 text-lg font-bold">
                  <span>{strings.bill.total}</span>
                  <span>{formatCurrency(state.session.total, currency)}</span>
                </div>
              </div>
            </section>

            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <Button asChild size="lg" className="sm:col-span-2">
                <Link href={`/m/${qrToken}`}>
                  {strings.service.orderMore}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void sendRequest("waiter")}
                disabled={pending !== null || Boolean(waiter)}
              >
                <BellRing className="h-4 w-4" />
                {waiterLabel}
              </Button>
              <Button
                type="button"
                variant={bill ? "secondary" : "outline"}
                onClick={() => void sendRequest("bill")}
                disabled={pending !== null || Boolean(bill)}
              >
                <ReceiptText className="h-4 w-4" />
                {billLabel}
              </Button>
            </div>
          </>
        )}

        <div className="mt-8 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <UtensilsCrossed className="h-3 w-3" />
          {strings.menu.poweredBy} {strings.brand}
        </div>
      </div>
    </div>
  );
}
