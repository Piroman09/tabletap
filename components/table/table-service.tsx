"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { strings } from "@/lib/strings";
import type {
  PublicTableState,
  ServiceRequestSummary,
  ServiceRequestType,
} from "@/lib/types";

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

export function TableService({
  qrToken,
  initialState,
  currency,
}: {
  qrToken: string;
  initialState: PublicTableState | null;
  currency: string;
}) {
  const [state, setState] = useState(initialState);
  const [pending, setPending] = useState<ServiceRequestType | null>(null);

  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const response = await fetch(
          `/api/tables/${encodeURIComponent(qrToken)}/state`,
          { cache: "no-store" },
        );
        if (response.status === 404) {
          if (active) setState(null);
          return;
        }
        if (!response.ok) return;
        const next = (await response.json()) as PublicTableState;
        if (active) setState(next);
      } catch {
        // Keep the last known state; the next poll will retry.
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
      setState((current) => {
        if (!current) return current;
        return {
          ...current,
          requests: [
            ...current.requests.filter((item) => item.type !== type),
            request,
          ],
        };
      });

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

  if (!state) return null;

  const waiter = activeRequest(state.requests, "waiter");
  const bill = activeRequest(state.requests, "bill");
  const canRequestBill = Boolean(state.session) && !state.blocked;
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

  return (
    <section className="mx-auto max-w-2xl px-4 pb-3">
      <div className="rounded-xl border bg-card px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {state.blocked ? (
            <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-amber-800 dark:text-amber-200">
              {strings.service.blocked}
            </p>
          ) : state.session ? (
            <Link
              href={`/m/${qrToken}/bill`}
              className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold transition-colors hover:text-primary"
            >
              <ReceiptText className="h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0 truncate">
                {strings.service.tableBill}
              </span>
              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                {formatCurrency(state.session.total, currency)}
              </span>
            </Link>
          ) : (
            <span className="flex-1" />
          )}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-full"
              onClick={() => void sendRequest("waiter")}
              disabled={pending !== null || Boolean(waiter)}
            >
              <BellRing className="h-3.5 w-3.5" />
              {waiterLabel}
            </Button>

            {canRequestBill && (
              <Button
                type="button"
                size="sm"
                variant={bill ? "secondary" : "default"}
                className="h-9 rounded-full"
                onClick={() => void sendRequest("bill")}
                disabled={pending !== null || Boolean(bill)}
              >
                <ReceiptText className="h-3.5 w-3.5" />
                {billLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
