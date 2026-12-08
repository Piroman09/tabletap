"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  Clock3,
  Loader2,
  ReceiptText,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatTime, timeAgo } from "@/lib/format";
import { createClient, ensureRealtimeAuth } from "@/lib/supabase/client";
import { isSessionStale, summariseSessionOrders } from "@/lib/table-session";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";
import {
  tableLabel,
  type OrderStatus,
  type ServiceRequestWithTable,
  type TableSessionWithDetails,
} from "@/lib/types";

function statusLabel(status: OrderStatus) {
  return {
    new: strings.tracking.new,
    preparing: strings.tracking.preparing,
    ready: strings.tracking.ready,
    served: strings.tracking.served,
    cancelled: strings.tracking.cancelled,
  }[status];
}

function statusVariant(
  status: OrderStatus,
): "warning" | "success" | "secondary" | "destructive" {
  return {
    new: "warning",
    preparing: "warning",
    ready: "success",
    served: "secondary",
    cancelled: "destructive",
  }[status] as "warning" | "success" | "secondary" | "destructive";
}

function SessionCard({
  session,
  currency,
  now,
  billRequested,
  onOpen,
}: {
  session: TableSessionWithDetails;
  currency: string;
  now: number;
  billRequested: boolean;
  onOpen: () => void;
}) {
  const summary = summariseSessionOrders(session.orders ?? []);
  const table = tableLabel(session.cafe_tables);
  const needsAttention = isSessionStale(session.last_activity_at, new Date(now));

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "group w-full rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/40 hover:bg-accent/30",
        needsAttention &&
          "border-amber-300 bg-amber-50/50 dark:border-amber-500/30 dark:bg-amber-500/10",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {strings.tracking.table}
          </p>
          <p className="truncate font-display text-2xl font-bold tracking-tight">
            {table ?? "—"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {strings.bills.total}
          </p>
          <p className="font-display text-xl font-bold tabular-nums">
            {formatCurrency(summary.total, currency)}
          </p>
        </div>
      </div>

      {(needsAttention || billRequested) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {needsAttention && (
            <Badge variant="warning" className="gap-1">
              <TriangleAlert className="h-3 w-3" />
              {strings.bills.needsAttention}
            </Badge>
          )}
          {billRequested && (
            <Badge variant="default" className="gap-1">
              <ReceiptText className="h-3 w-3" />
              {strings.bills.billRequested}
            </Badge>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
        <span>
          {summary.orderCount}{" "}
          {summary.orderCount === 1 ? strings.bills.order : strings.bills.orders}{" "}
          · {summary.itemCount}{" "}
          {summary.itemCount === 1 ? strings.bills.item : strings.bills.items}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock3 className="h-3 w-3" />
          {strings.bills.lastActivity} {timeAgo(session.last_activity_at, now)}
        </span>
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>
          {strings.bills.opened} {formatTime(session.opened_at)}
        </span>
        <span className="inline-flex items-center gap-0.5 font-medium transition-colors group-hover:text-foreground">
          {strings.bills.viewBill}
          <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

export function BillsBoard({
  cafeId,
  currency,
  initialSessions,
  initialRequests,
}: {
  cafeId: string;
  currency: string;
  initialSessions: TableSessionWithDetails[];
  initialRequests: ServiceRequestWithTable[];
}) {
  const [sessions, setSessions] =
    useState<TableSessionWithDetails[]>(initialSessions);
  const [requests, setRequests] =
    useState<ServiceRequestWithTable[]>(initialRequests);
  const [now, setNow] = useState(() => Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);

  const selected = sessions.find((session) => session.id === selectedId) ?? null;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function refresh() {
      const [sessionResult, requestResult] = await Promise.all([
        supabase
          .from("table_sessions")
          .select("*, cafe_tables(label), orders(*, order_items(*))")
          .eq("cafe_id", cafeId)
          .is("closed_at", null)
          .order("opened_at", { ascending: true }),
        supabase
          .from("service_requests")
          .select("*, cafe_tables(label)")
          .eq("cafe_id", cafeId)
          .in("status", ["open", "acknowledged"])
          .order("created_at", { ascending: true }),
      ]);

      if (!active) return;

      if (sessionResult.error || requestResult.error) {
        console.error(
          "Could not refresh bills",
          sessionResult.error ?? requestResult.error,
        );
        return;
      }

      setSessions((sessionResult.data ?? []) as TableSessionWithDetails[]);
      setRequests((requestResult.data ?? []) as ServiceRequestWithTable[]);
    }

    // INSERTs and UPDATEs are cafe-filtered. Keep the cafe guard as a second
    // line of defence. DELETE is omitted: normal service never deletes these
    // rows, and the poll covers out-of-band deletion.
    function onChange(payload: { new: Record<string, unknown> }) {
      const row = payload.new as { cafe_id?: string };
      if (row.cafe_id !== cafeId) return;
      void refresh();
    }

    async function startRealtime() {
      const ready = await ensureRealtimeAuth(supabase);
      if (!active || !ready) return;

      let next = supabase.channel(`bills:${cafeId}`);
      for (const table of [
        "table_sessions",
        "orders",
        "service_requests",
      ] as const) {
        next = next.on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table,
            filter: `cafe_id=eq.${cafeId}`,
          },
          onChange,
        );
        next = next.on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table,
            filter: `cafe_id=eq.${cafeId}`,
          },
          onChange,
        );
      }

      channel = next.subscribe((status) => {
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

  function openSession(session: TableSessionWithDetails) {
    setSelectedId(session.id);
    setConfirmingClose(false);
    setCloseError(null);
  }

  function handleOpenChange(open: boolean) {
    if (open) return;
    setSelectedId(null);
    setConfirmingClose(false);
    setCloseError(null);
  }

  async function confirmClose() {
    if (!selected || closing) return;

    setClosing(true);
    setCloseError(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("close_table_session", {
      p_session_id: selected.id,
    });

    if (error) {
      if (error.message.toLowerCase().includes("active_orders")) {
        setCloseError(strings.bills.activeOrders);
      } else {
        console.error("close_table_session failed", error);
        toast.error(strings.bills.closeFailed);
      }
      setClosing(false);
      return;
    }

    const tableId = selected.table_id;
    setSessions((current) =>
      current.filter((session) => session.id !== selected.id),
    );
    setRequests((current) =>
      current.filter((request) => request.table_id !== tableId),
    );
    toast.success(strings.bills.closed);
    setClosing(false);
    setSelectedId(null);
    setConfirmingClose(false);
  }

  if (sessions.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
        <ReceiptText className="mx-auto h-8 w-8 text-muted-foreground/50" />
        <h2 className="mt-3 font-display text-xl font-bold tracking-tight">
          {strings.bills.noOpenTables}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.bills.noOpenTablesBody}
        </p>
      </div>
    );
  }

  const selectedSummary = selected
    ? summariseSessionOrders(selected.orders ?? [])
    : null;
  const selectedOrders = selected
    ? [...(selected.orders ?? [])].sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      )
    : [];
  const selectedBillRequest = selected
    ? requests.some(
        (request) =>
          request.table_id === selected.table_id && request.type === "bill",
      )
    : false;

  return (
    <>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sessions.map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            currency={currency}
            now={now}
            billRequested={requests.some(
              (request) =>
                request.table_id === session.table_id &&
                request.type === "bill",
            )}
            onOpen={() => openSession(session)}
          />
        ))}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {selected && selectedSummary ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {confirmingClose
                    ? strings.bills.closeTitle
                    : `${strings.tracking.table} ${tableLabel(selected.cafe_tables) ?? "—"}`}
                </DialogTitle>
                <DialogDescription>
                  {confirmingClose
                    ? strings.bills.closeBody
                    : `${strings.bills.opened} ${formatTime(selected.opened_at)} · ${strings.bills.lastActivity} ${timeAgo(selected.last_activity_at, now)}`}
                </DialogDescription>
              </DialogHeader>

              {confirmingClose ? (
                <>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">
                        {strings.tracking.table}{" "}
                        {tableLabel(selected.cafe_tables) ?? "—"}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(selectedSummary.total, currency)}
                      </span>
                    </div>
                    {selectedBillRequest && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                        <ReceiptText className="h-3.5 w-3.5" />
                        {strings.bills.billRequested}
                      </p>
                    )}
                  </div>

                  {closeError && (
                    <p
                      role="alert"
                      className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                    >
                      {closeError}
                    </p>
                  )}

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setConfirmingClose(false);
                        setCloseError(null);
                      }}
                      disabled={closing}
                    >
                      {strings.bills.keepOpen}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => void confirmClose()}
                      disabled={closing}
                    >
                      {closing && <Loader2 className="h-4 w-4 animate-spin" />}
                      {strings.bills.confirmClose}
                    </Button>
                  </DialogFooter>
                </>
              ) : (
                <>
                  <div className="space-y-3">
                    {selectedOrders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-lg border bg-muted/20 p-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">
                              {strings.tracking.order} #{order.order_number}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {order.customer_name ?? strings.bills.guest} ·{" "}
                              {formatTime(order.created_at)}
                            </p>
                          </div>
                          <Badge variant={statusVariant(order.status)}>
                            {statusLabel(order.status)}
                          </Badge>
                        </div>

                        {order.customer_note && (
                          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/10">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-200">
                              {strings.bills.note}
                            </p>
                            <p className="mt-0.5 whitespace-pre-wrap text-sm text-amber-950 dark:text-amber-100">
                              {order.customer_note}
                            </p>
                          </div>
                        )}

                        <ul className="mt-2 space-y-1 border-t pt-2">
                          {(order.order_items ?? []).map((item) => (
                            <li
                              key={item.id}
                              className="flex items-baseline justify-between gap-3 text-sm"
                            >
                              <span className="min-w-0">
                                <span className="font-semibold">
                                  {item.quantity}×
                                </span>{" "}
                                <span className="break-words">
                                  {item.item_name}
                                </span>
                              </span>
                              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                                {formatCurrency(item.line_total, currency)}
                              </span>
                            </li>
                          ))}
                        </ul>

                        <div className="mt-2 space-y-1 border-t pt-2 text-xs">
                          <div className="flex items-center justify-between text-muted-foreground">
                            <span>{strings.bills.subtotal}</span>
                            <span>
                              {formatCurrency(order.subtotal, currency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-muted-foreground">
                            <span>{strings.bills.tax}</span>
                            <span>
                              {formatCurrency(order.tax_amount, currency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-0.5 text-sm font-semibold">
                            <span>{strings.bills.total}</span>
                            <span>{formatCurrency(order.total, currency)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border bg-card p-4">
                    <div className="space-y-1.5 text-sm">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>{strings.bills.subtotal}</span>
                        <span>
                          {formatCurrency(selectedSummary.subtotal, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>{strings.bills.tax}</span>
                        <span>
                          {formatCurrency(selectedSummary.taxAmount, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1 text-base font-bold">
                        <span>{strings.bills.total}</span>
                        <span>
                          {formatCurrency(selectedSummary.total, currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setConfirmingClose(true)}
                    >
                      {strings.bills.closeTable}
                    </Button>
                  </DialogFooter>
                </>
              )}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
