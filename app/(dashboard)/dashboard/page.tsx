import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardList,
  IndianRupee,
  ReceiptText,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOwner } from "@/lib/auth";
import { formatCurrency, roundMoney, startOfTodayIST } from "@/lib/format";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type TodayOrder = {
  id: string;
  total: number | string;
  order_items: Array<{
    item_name: string;
    quantity: number | string;
  }> | null;
};

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date()),
  );

  if (hour < 12) return strings.dashboard.goodMorning;
  if (hour < 17) return strings.dashboard.goodAfternoon;
  return strings.dashboard.goodEvening;
}

export default async function DashboardPage() {
  const { cafe } = await requireOwner();
  const supabase = createSupabaseServerClient();

  const [{ data: orderData }, { count: menuCount }, { count: tableCount }] =
    await Promise.all([
      supabase
        .from("orders")
        .select("id, total, order_items(item_name, quantity)")
        .eq("cafe_id", cafe.id)
        .gte("created_at", startOfTodayIST().toISOString())
        .neq("status", "cancelled")
        .order("created_at", { ascending: false }),
      supabase
        .from("menu_items")
        .select("id", { count: "exact", head: true })
        .eq("cafe_id", cafe.id),
      supabase
        .from("cafe_tables")
        .select("id", { count: "exact", head: true })
        .eq("cafe_id", cafe.id),
    ]);

  const todayOrders = (orderData as TodayOrder[] | null) ?? [];
  const orderCount = todayOrders.length;
  const sales = roundMoney(
    todayOrders.reduce((sum, order) => sum + Number(order.total), 0),
  );
  const average = orderCount > 0 ? roundMoney(sales / orderCount) : 0;

  const itemTotals = new Map<string, number>();
  for (const order of todayOrders) {
    for (const item of order.order_items ?? []) {
      itemTotals.set(
        item.item_name,
        (itemTotals.get(item.item_name) ?? 0) + Number(item.quantity),
      );
    }
  }

  const topItems = Array.from(itemTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxQuantity = topItems[0]?.[1] ?? 1;
  const showOnboarding = (menuCount ?? 0) === 0 || (tableCount ?? 0) === 0;

  const stats = [
    {
      label: strings.dashboard.ordersToday,
      value: String(orderCount),
      icon: ClipboardList,
    },
    {
      label: strings.dashboard.salesToday,
      value: formatCurrency(sales, cafe.currency),
      icon: IndianRupee,
    },
    {
      label: strings.dashboard.averageOrder,
      value: formatCurrency(average, cafe.currency),
      icon: ReceiptText,
    },
  ];

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">{greeting()}</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {cafe.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {strings.dashboard.today}
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/orders">
            {strings.dashboard.openOrders}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-xl border bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-4 font-display text-3xl font-bold tracking-tight">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">
              {strings.dashboard.topItems}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {strings.dashboard.noTopItems}
              </p>
            ) : (
              <ul className="space-y-4">
                {topItems.map(([name, quantity], index) => (
                  <li key={name}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <p className="min-w-0 truncate">
                        <span className="mr-2 text-muted-foreground">
                          {index + 1}.
                        </span>
                        <span className="font-medium">{name}</span>
                      </p>
                      <p className="shrink-0 text-xs text-muted-foreground">
                        {quantity} {strings.dashboard.sold}
                      </p>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary/70"
                        style={{
                          width: `${Math.max(6, (quantity / maxQuantity) * 100)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {showOnboarding ? (
          <div className="rounded-xl border border-dashed bg-white p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold">
                {strings.dashboard.onboardingTitle}
              </h2>
              <Badge variant="secondary">{strings.dashboard.today}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {strings.dashboard.onboardingBody}
            </p>
            <ul className="mt-5 space-y-3">
              <li>
                <Link
                  href="/dashboard/menu"
                  className="flex items-center gap-3 rounded-lg border bg-stone-50/60 px-3 py-3 text-sm transition-colors hover:border-primary/30 hover:bg-primary/[0.02]"
                >
                  {(menuCount ?? 0) > 0 ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="flex-1 font-medium">
                    {strings.dashboard.stepMenu}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard/tables"
                  className="flex items-center gap-3 rounded-lg border bg-stone-50/60 px-3 py-3 text-sm transition-colors hover:border-primary/30 hover:bg-primary/[0.02]"
                >
                  {(tableCount ?? 0) > 0 ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="flex-1 font-medium">
                    {strings.dashboard.stepTables}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </li>
            </ul>
          </div>
        ) : (
          <div className="flex flex-col justify-center rounded-xl border bg-white p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ClipboardList className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold">
              {strings.kitchen.title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {strings.kitchen.subtitle}
            </p>
            <div className="mt-4">
              <Button asChild size="sm">
                <Link href="/dashboard/orders">
                  {strings.dashboard.openOrders}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
