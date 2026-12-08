"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  CheckCheck,
  Loader2,
  ReceiptText,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/format";
import { createClient, ensureRealtimeAuth } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";
import {
  tableLabel,
  type ServiceRequestStatus,
  type ServiceRequestType,
  type ServiceRequestWithTable,
} from "@/lib/types";

const activeStatuses: ServiceRequestStatus[] = ["open", "acknowledged"];

function sortRequests(requests: ServiceRequestWithTable[]) {
  return [...requests].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

function typeLabel(type: ServiceRequestType) {
  return type === "waiter"
    ? strings.kitchen.waiterCall
    : strings.kitchen.billRequest;
}

function statusLabel(status: ServiceRequestStatus) {
  return status === "acknowledged"
    ? strings.kitchen.requestAcknowledged
    : strings.kitchen.requestOpen;
}

export function ServiceRequestsPanel({
  cafeId,
  initialRequests,
}: {
  cafeId: string;
  initialRequests: ServiceRequestWithTable[];
}) {
  const [requests, setRequests] = useState<ServiceRequestWithTable[]>(() =>
    sortRequests(
      initialRequests.filter((request) =>
        activeStatuses.includes(request.status),
      ),
    ),
  );
  const [now, setNow] = useState(() => Date.now());
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function refresh(): Promise<ServiceRequestWithTable[] | null> {
      const { data, error } = await supabase
        .from("service_requests")
        .select("*, cafe_tables(label)")
        .eq("cafe_id", cafeId)
        .in("status", activeStatuses)
        .order("created_at", { ascending: true });

      if (!active) return null;

      if (error) {
        console.error("Could not refresh service requests", error);
        return null;
      }

      const rows = sortRequests(
        (data ?? []) as ServiceRequestWithTable[],
      );
      setRequests(rows);
      return rows;
    }

    function showInsertToast(request: ServiceRequestWithTable) {
      if (!active) return;

      const label = tableLabel(request.cafe_tables);
      const message =
        request.type === "waiter"
          ? strings.kitchen.newWaiterCall
          : strings.kitchen.newBillRequest;

      toast.success(
        label ? `${message} · ${strings.kitchen.table} ${label}` : message,
      );
    }

    async function startRealtime() {
      const ready = await ensureRealtimeAuth(supabase);
      if (!active || !ready) return;

      channel = supabase
        .channel(`service-requests:${cafeId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "service_requests",
            filter: `cafe_id=eq.${cafeId}`,
          },
          (payload) => {
            const row = payload.new as { id?: string };
            if (!row.id) return;

            void refresh().then((rows) => {
              if (!rows) return;
              const request = rows.find((item) => item.id === row.id);
              if (request) showInsertToast(request);
            });
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "service_requests",
            filter: `cafe_id=eq.${cafeId}`,
          },
          (payload) => {
            const row = payload.new as {
              id?: string;
              cafe_id?: string;
              status?: ServiceRequestStatus;
            };
            if (!row.id || row.cafe_id !== cafeId) return;

            if (row.status === "resolved") {
              setRequests((prev) =>
                prev.filter((request) => request.id !== row.id),
              );
              return;
            }

            void refresh();
          },
        )
        // DELETE is omitted: requests are resolved rather than deleted, and
        // the poll below covers any out-of-band deletion.
        .subscribe((status) => {
          if (active && status === "SUBSCRIBED") void refresh();
        });
    }

    const poll = window.setInterval(refresh, 30_000);
    void startRealtime();

    return () => {
      active = false;
      window.clearInterval(poll);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [cafeId]);

  async function acknowledge(request: ServiceRequestWithTable) {
    if (updatingId) return;

    setUpdatingId(request.id);
    setRequests((prev) =>
      prev.map((item) =>
        item.id === request.id
          ? {
              ...item,
              status: "acknowledged",
              acknowledged_at: new Date().toISOString(),
            }
          : item,
      ),
    );

    const supabase = createClient();
    const { error } = await supabase.rpc("acknowledge_service_request", {
      p_request_id: request.id,
    });

    if (error) {
      console.error("acknowledge_service_request failed", error);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === request.id
            ? {
                ...item,
                status: request.status,
                acknowledged_at: request.acknowledged_at,
              }
            : item,
        ),
      );
      toast.error(strings.kitchen.requestFailed);
    } else {
      toast.success(strings.kitchen.requestUpdated);
    }

    setUpdatingId(null);
  }

  async function resolve(request: ServiceRequestWithTable) {
    if (updatingId) return;

    setUpdatingId(request.id);
    setRequests((prev) => prev.filter((item) => item.id !== request.id));

    const supabase = createClient();
    const { error } = await supabase.rpc("resolve_service_request", {
      p_request_id: request.id,
    });

    if (error) {
      console.error("resolve_service_request failed", error);
      setRequests((prev) => sortRequests([...prev, request]));
      toast.error(strings.kitchen.requestFailed);
    } else {
      toast.success(strings.kitchen.requestUpdated);
    }

    setUpdatingId(null);
  }

  if (requests.length === 0) return null;

  return (
    <section
      aria-label={strings.kitchen.serviceRequests}
      className="mt-5 overflow-hidden rounded-xl border border-amber-300/70 bg-amber-50/60 dark:border-amber-500/25 dark:bg-amber-500/5"
    >
      <div className="flex items-center gap-2 border-b border-amber-300/60 px-4 py-3 dark:border-amber-500/20">
        <Bell className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
        <h2 className="text-sm font-semibold">
          {strings.kitchen.serviceRequests}
        </h2>
        <Badge variant="warning" className="ml-0.5" aria-live="polite">
          {requests.length}
        </Badge>
      </div>

      <div className="divide-y divide-amber-300/50 dark:divide-amber-500/20">
        {requests.map((request) => {
          const label = tableLabel(request.cafe_tables);
          const busy = updatingId === request.id;

          return (
            <div
              key={request.id}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                  {request.type === "waiter" ? (
                    <Bell className="h-4 w-4" />
                  ) : (
                    <ReceiptText className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {typeLabel(request.type)} · {strings.kitchen.table}{" "}
                    {label ?? "—"}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <Badge
                      variant={
                        request.status === "acknowledged"
                          ? "secondary"
                          : "warning"
                      }
                    >
                      {statusLabel(request.status)}
                    </Badge>
                    <span>{timeAgo(request.created_at, now)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-11 sm:justify-end sm:pl-0">
                {request.type === "bill" && (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/dashboard/bills">
                      {strings.kitchen.openBill}
                    </Link>
                  </Button>
                )}

                {request.status === "open" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void acknowledge(request)}
                    disabled={Boolean(updatingId)}
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    {strings.kitchen.acknowledge}
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  onClick={() => void resolve(request)}
                  disabled={Boolean(updatingId)}
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCheck className="h-3.5 w-3.5" />
                  )}
                  {strings.kitchen.resolve}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
