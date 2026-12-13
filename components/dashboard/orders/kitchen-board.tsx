"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardCheck, Loader2, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { OrderCard, type BoardStatus } from "@/components/dashboard/orders/order-card";
import { ServiceRequestsPanel } from "@/components/dashboard/orders/service-requests";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { minutesSince } from "@/lib/format";
import { createClient, ensureRealtimeAuth } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";
import type {
  OrderStatus,
  OrderWithDetails,
  ServiceRequestWithTable,
} from "@/lib/types";

const activeStatuses: OrderStatus[] = ["new", "preparing", "ready"];

const columns: Array<{ status: BoardStatus; label: string; dot: string }> = [
  { status: "new", label: strings.kitchen.new, dot: "bg-primary" },
  { status: "preparing", label: strings.kitchen.preparing, dot: "bg-amber-500" },
  { status: "ready", label: strings.kitchen.ready, dot: "bg-emerald-500" },
];

function sortOrders(orders: OrderWithDetails[]) {
  return [...orders].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

function EmptyColumn() {
  return (
    <div className="rounded-xl border border-dashed bg-card/60 px-4 py-8 text-center">
      <ClipboardCheck className="mx-auto h-5 w-5 text-muted-foreground/60" />
      <p className="mt-2 text-sm font-medium">{strings.kitchen.noOrders}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {strings.kitchen.noOrdersBody}
      </p>
    </div>
  );
}

export function KitchenBoard({
  cafeId,
  currency,
  initialOrders,
  initialRequests,
  initialNow,
  canHandleRequests,
}: {
  cafeId: string;
  currency: string;
  initialOrders: OrderWithDetails[];
  initialRequests: ServiceRequestWithTable[];
  initialNow: number;
  canHandleRequests: boolean;
}) {
  const [orders, setOrders] = useState<OrderWithDetails[]>(() =>
    sortOrders(initialOrders),
  );
  const [connection, setConnection] = useState<
    "connecting" | "live" | "reconnecting"
  >("connecting");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [highlighted, setHighlighted] = useState<Set<string>>(
    () => new Set(),
  );
  const [tab, setTab] = useState<BoardStatus>("new");
  const [cancelTarget, setCancelTarget] = useState<OrderWithDetails | null>(
    null,
  );
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => initialNow);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const soundEnabledRef = useRef(false);
  const highlightTimers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const playSound = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {
        // Browsers may still block playback; the visual alert remains.
      });
    } catch {
      // Ignore playback errors.
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function hydrateOrder(orderId: string) {
      const { data, error } = await supabase
        .from("orders")
        .select("*, cafe_tables(label), order_items(*)")
        .eq("id", orderId)
        .maybeSingle();

      if (!active || error || !data) return;

      const order = data as OrderWithDetails;
      setOrders((prev) =>
        sortOrders(
          prev.some((item) => item.id === order.id)
            ? prev.map((item) => (item.id === order.id ? order : item))
            : [...prev, order],
        ),
      );

      setHighlighted((prev) => new Set(prev).add(order.id));
      const timer = setTimeout(() => {
        setHighlighted((prev) => {
          if (!prev.has(order.id)) return prev;
          const next = new Set(prev);
          next.delete(order.id);
          return next;
        });
      }, 6_000);
      highlightTimers.current.push(timer);
    }

    async function refreshOrders() {
      const { data, error } = await supabase
        .from("orders")
        .select("*, cafe_tables(label), order_items(*)")
        .eq("cafe_id", cafeId)
        .in("status", activeStatuses)
        .order("created_at", { ascending: true })
        .limit(200);

      if (!active || error || !data) return;
      setOrders(sortOrders(data as OrderWithDetails[]));
    }

    async function startRealtime() {
      const ready = await ensureRealtimeAuth(supabase);
      if (!active || !ready) return;

      channel = supabase
        .channel(`kitchen:${cafeId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "orders",
            filter: `cafe_id=eq.${cafeId}`,
          },
          (payload) => {
            const row = payload.new as {
              id?: string;
              order_number?: number;
              status?: OrderStatus;
            };

            if (!row.id || row.status !== "new") return;

            if (soundEnabledRef.current) playSound();
            toast.success(
              `${strings.kitchen.newOrder} #${row.order_number ?? ""}`.trim(),
            );
            void hydrateOrder(row.id);
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "orders",
            filter: `cafe_id=eq.${cafeId}`,
          },
          (payload) => {
            const row = payload.new as {
              id?: string;
              cafe_id?: string;
              status?: OrderStatus;
            };

            if (!row.id || row.cafe_id !== cafeId || !row.status) return;

            if (!activeStatuses.includes(row.status)) {
              setOrders((prev) => prev.filter((order) => order.id !== row.id));
              return;
            }

            setOrders((prev) =>
              prev.map((order) =>
                order.id === row.id ? { ...order, status: row.status! } : order,
              ),
            );
          },
        )
        // DELETE is omitted: orders are not deleted in normal service, and
        // the poll below reconciles any out-of-band deletion.
        .subscribe((status) => {
          if (!active) return;
          const next = status === "SUBSCRIBED" ? "live" : "reconnecting";
          setConnection(next);
          if (next === "live") void refreshOrders();
        });
    }

    // Reconcile periodically even while Realtime reports live, so a missed
    // event cannot leave a stale board. Realtime remains the fast path.
    const poll = setInterval(refreshOrders, 60_000);
    void startRealtime();

    return () => {
      active = false;
      clearInterval(poll);
      highlightTimers.current.forEach(clearTimeout);
      highlightTimers.current = [];
      if (channel) void supabase.removeChannel(channel);
    };
  }, [cafeId, playSound]);

  async function toggleSound() {
    if (soundEnabled) {
      soundEnabledRef.current = false;
      setSoundEnabled(false);
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    try {
      audio.currentTime = 0;
      await audio.play();
      soundEnabledRef.current = true;
      setSoundEnabled(true);
      toast.success(strings.kitchen.soundOn);
    } catch {
      toast.error(strings.kitchen.failed);
    }
  }

  async function updateStatus(
    order: OrderWithDetails,
    status: OrderStatus,
  ) {
    if (updatingId) return;

    const previousStatus = order.status;
    const removed = status === "served" || status === "cancelled";

    setUpdatingId(order.id);
    setOrders((prev) =>
      removed
        ? prev.filter((item) => item.id !== order.id)
        : prev.map((item) =>
            item.id === order.id ? { ...item, status } : item,
          ),
    );

    const supabase = createClient();
    const { error } = await supabase.rpc("update_order_status", {
      p_order_id: order.id,
      p_status: status,
    });

    if (error) {
      setOrders((prev) => {
        if (prev.some((item) => item.id === order.id)) {
          return prev.map((item) =>
            item.id === order.id ? { ...item, status: previousStatus } : item,
          );
        }
        return sortOrders([...prev, { ...order, status: previousStatus }]);
      });
      toast.error(strings.kitchen.failed);
    } else {
      toast.success(strings.kitchen.updated);
    }

    setUpdatingId(null);
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    const target = cancelTarget;
    await updateStatus(target, "cancelled");
    setCancelTarget(null);
  }

  function renderCards(status: BoardStatus) {
    const list = orders.filter((order) => order.status === status);

    if (list.length === 0) return <EmptyColumn />;

    return list.map((order) => {
      const aged =
        (order.status === "new" || order.status === "preparing") &&
        minutesSince(order.created_at, now) >= 15;

      return (
        <OrderCard
          key={order.id}
          order={order}
          currency={currency}
          now={now}
          highlighted={highlighted.has(order.id)}
          aged={aged}
          updating={updatingId === order.id}
          onAdvance={(target, nextStatus) =>
            void updateStatus(target, nextStatus)
          }
          onCancel={setCancelTarget}
        />
      );
    });
  }

  const connectionLabel =
    connection === "live"
      ? strings.kitchen.live
      : connection === "connecting"
        ? strings.kitchen.connecting
        : strings.kitchen.reconnecting;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            {strings.kitchen.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {strings.kitchen.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
              connection === "live"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                connection === "live"
                  ? "bg-emerald-500"
                  : "animate-pulse bg-amber-500 motion-reduce:animate-none",
              )}
            />
            {connectionLabel}
          </span>
          <Button
            type="button"
            variant={soundEnabled ? "outline" : "secondary"}
            size="sm"
            onClick={() => void toggleSound()}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? <Volume2 /> : <VolumeX />}
            {soundEnabled
              ? strings.kitchen.soundOn
              : strings.kitchen.enableSound}
          </Button>
        </div>
      </div>

      {canHandleRequests && (
        <ServiceRequestsPanel
          cafeId={cafeId}
          initialRequests={initialRequests}
        />
      )}

      <div className="mt-6 lg:hidden">
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as BoardStatus)}
        >
          <TabsList className="grid w-full grid-cols-3">
            {columns.map((column) => (
              <TabsTrigger
                key={column.status}
                value={column.status}
                className="gap-1.5"
              >
                {column.label}
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold leading-none text-muted-foreground">
                  {orders.filter((order) => order.status === column.status).length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
          {columns.map((column) => (
            <TabsContent
              key={column.status}
              value={column.status}
              className="mt-3"
            >
              <div className="space-y-3">{renderCards(column.status)}</div>
            </TabsContent>
          ))}
        </Tabs>
      </div>

      <div className="mt-6 hidden gap-5 lg:grid lg:grid-cols-3">
        {columns.map((column) => (
          <section key={column.status} className="min-w-0">
            <div className="flex items-center justify-between px-1 pb-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn("h-2 w-2 rounded-full", column.dot)}
                  aria-hidden="true"
                />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {column.label}
                </h2>
              </div>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {orders.filter((order) => order.status === column.status).length}
              </span>
            </div>
            <div className="space-y-3">{renderCards(column.status)}</div>
          </section>
        ))}
      </div>

      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{strings.kitchen.cancelConfirm}</DialogTitle>
            <DialogDescription>
              {cancelTarget
                ? `${strings.kitchen.order} #${cancelTarget.order_number}. `
                : ""}
              {strings.kitchen.cancelBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelTarget(null)}
              disabled={Boolean(updatingId)}
            >
              {strings.kitchen.keepOrder}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void confirmCancel()}
              disabled={Boolean(updatingId)}
            >
              {updatingId ? <Loader2 className="animate-spin" /> : null}
              {strings.kitchen.yesCancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <audio
        ref={audioRef}
        src="/notification.mp3"
        preload="auto"
        className="hidden"
      />
    </div>
  );
}
