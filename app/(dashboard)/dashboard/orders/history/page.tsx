import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, History, Search } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireOwner } from "@/lib/auth";
import {
  endOfISTDay,
  formatCurrency,
  formatDateTime,
  istDateKey,
  roundMoney,
  startOfISTDay,
} from "@/lib/format";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  tableLabel,
  type OrderStatus,
  type OrderWithDetails,
} from "@/lib/types";

export const metadata: Metadata = { title: "Order history" };
export const dynamic = "force-dynamic";

const statuses: OrderStatus[] = [
  "new",
  "preparing",
  "ready",
  "served",
  "cancelled",
];

const statusDetails: Record<
  OrderStatus,
  { label: string; variant: BadgeProps["variant"] }
> = {
  new: { label: strings.tracking.new, variant: "default" },
  preparing: { label: strings.tracking.preparing, variant: "warning" },
  ready: { label: strings.tracking.ready, variant: "success" },
  served: { label: strings.tracking.served, variant: "secondary" },
  cancelled: { label: strings.tracking.cancelled, variant: "destructive" },
};

function validDateKey(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = startOfISTDay(value);
  if (Number.isNaN(date.getTime())) return null;
  return istDateKey(date) === value ? value : null;
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const details = statusDetails[status];
  return <Badge variant={details.variant}>{details.label}</Badge>;
}

export default async function OrderHistoryPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string; status?: string };
}) {
  const { cafe } = await requireOwner();
  const supabase = createSupabaseServerClient();

  const today = istDateKey();
  const weekAgo = istDateKey(new Date(Date.now() - 6 * 86_400_000));
  const from = validDateKey(searchParams.from) ?? weekAgo;
  const to = validDateKey(searchParams.to) ?? today;
  const status = statuses.includes(searchParams.status as OrderStatus)
    ? (searchParams.status as OrderStatus)
    : null;
  const invalidRange = startOfISTDay(from) > endOfISTDay(to);

  let orders: OrderWithDetails[] = [];

  if (!invalidRange) {
    let query = supabase
      .from("orders")
      .select("*, cafe_tables(label), order_items(*)")
      .eq("cafe_id", cafe.id)
      .gte("created_at", startOfISTDay(from).toISOString())
      .lte("created_at", endOfISTDay(to).toISOString())
      .order("created_at", { ascending: false })
      .limit(200);

    if (status) query = query.eq("status", status);

    const { data, error } = await query;

    if (error) {
      console.error("Could not load order history", error);
    } else {
      orders = (data as OrderWithDetails[] | null) ?? [];
    }
  }

  const completed = orders.filter((order) => order.status !== "cancelled");
  const sales = roundMoney(
    completed.reduce((sum, order) => sum + Number(order.total), 0),
  );
  const average =
    completed.length > 0 ? roundMoney(sales / completed.length) : 0;

  return (
    <div>
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.history.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.history.subtitle}
        </p>
      </div>

      <form
        method="get"
        className="mt-6 grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto] lg:items-end"
      >
        <div>
          <label
            htmlFor="from"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            {strings.history.from}
          </label>
          <Input id="from" name="from" type="date" defaultValue={from} />
        </div>
        <div>
          <label
            htmlFor="to"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            {strings.history.to}
          </label>
          <Input id="to" name="to" type="date" defaultValue={to} />
        </div>
        <div>
          <label
            htmlFor="status"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            {strings.history.status}
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status ?? ""}
            className="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 md:text-sm"
          >
            <option value="">{strings.history.allStatuses}</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {statusDetails[value].label}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">
          <Search />
          {strings.history.apply}
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/orders/history">{strings.history.reset}</Link>
        </Button>
      </form>

      {invalidRange ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          {strings.history.invalidRange}
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {strings.history.orders}
              </p>
              <p className="mt-0.5 font-display text-xl font-bold">
                {orders.length}
              </p>
            </div>
            <div className="rounded-xl border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {strings.history.sales}
              </p>
              <p className="mt-0.5 font-display text-xl font-bold">
                {formatCurrency(sales, cafe.currency)}
              </p>
            </div>
            <div className="rounded-xl border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {strings.history.average}
              </p>
              <p className="mt-0.5 font-display text-xl font-bold">
                {formatCurrency(average, cafe.currency)}
              </p>
            </div>
          </div>

          {orders.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <History className="h-6 w-6" />
              </span>
              <h2 className="mt-4 font-display text-xl font-semibold">
                {strings.history.noOrders}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {strings.history.noOrdersBody}
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {orders.map((order) => {
                const table = tableLabel(order.cafe_tables);
                const items = [...(order.order_items ?? [])].sort((a, b) =>
                  a.created_at.localeCompare(b.created_at),
                );

                return (
                  <details
                    key={order.id}
                    className="group rounded-xl border bg-card"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 p-4 [&::-webkit-details-marker]:hidden">
                      <div className="flex items-center gap-3">
                        <span className="font-display text-lg font-bold">
                          #{order.order_number}
                        </span>
                        <StatusBadge status={order.status} />
                      </div>
                      <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{formatDateTime(order.created_at)}</span>
                        <span>
                          {strings.history.table} {table ?? "—"}
                        </span>
                        {order.customer_name && (
                          <span className="max-w-[10rem] truncate">
                            {order.customer_name}
                          </span>
                        )}
                        <span className="text-sm font-semibold text-foreground">
                          {formatCurrency(order.total, cafe.currency)}
                        </span>
                        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                      </div>
                    </summary>

                    <div className="space-y-4 border-t p-4">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {strings.history.items}
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {items.map((item) => (
                            <li
                              key={item.id}
                              className="flex items-baseline justify-between gap-3 text-sm"
                            >
                              <span>
                                <span className="font-semibold">
                                  {item.quantity}×
                                </span>{" "}
                                {item.item_name}
                              </span>
                              <span className="shrink-0 tabular-nums text-muted-foreground">
                                {formatCurrency(
                                  item.line_total,
                                  cafe.currency,
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {order.customer_note && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/10">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-200">
                            {strings.history.note}
                          </p>
                          <p className="mt-0.5 whitespace-pre-wrap text-sm text-amber-950 dark:text-amber-100">
                            {order.customer_note}
                          </p>
                        </div>
                      )}

                      <div className="ml-auto max-w-xs space-y-1 text-sm">
                        <div className="flex justify-between gap-8 text-muted-foreground">
                          <span>{strings.history.subtotal}</span>
                          <span className="tabular-nums">
                            {formatCurrency(order.subtotal, cafe.currency)}
                          </span>
                        </div>
                        {Number(order.tax_amount) > 0 && (
                          <div className="flex justify-between gap-8 text-muted-foreground">
                            <span>{strings.history.tax}</span>
                            <span className="tabular-nums">
                              {formatCurrency(order.tax_amount, cafe.currency)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between gap-8 border-t pt-1 font-semibold">
                          <span>{strings.history.total}</span>
                          <span className="tabular-nums">
                            {formatCurrency(order.total, cafe.currency)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
