"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Search,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { QuantityStepper } from "@/components/menu/quantity-stepper";
import { TableService } from "@/components/table/table-service";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { VegMark } from "@/components/menu/veg-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cartCount, loadCart, saveCart } from "@/lib/cart";
import { accentStyle, normalizeAccentPreset } from "@/lib/branding";
import { formatCurrency, roundMoney } from "@/lib/format";
import { orderingBlockReason } from "@/lib/plan";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";
import type { MenuItem, PublicMenuData, PublicTableState } from "@/lib/types";

function ItemRow({
  item,
  quantity,
  canOrder,
  onChange,
}: {
  item: MenuItem;
  quantity: number;
  canOrder: boolean;
  onChange: (quantity: number) => void;
}) {
  return (
    <div
      className={cn(
        "flex gap-3 py-4",
        !item.is_available && "opacity-55 grayscale-[0.25]",
      )}
    >
      <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.name}
            width={76}
            height={76}
            sizes="76px"
            className="h-[76px] w-[76px] object-cover"
          />
        ) : (
          <UtensilsCrossed className="h-6 w-6 text-muted-foreground/50" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-1.5">
          <VegMark isVeg={item.is_veg} size={13} className="mt-1" />
          <p className="text-sm font-semibold leading-snug">{item.name}</p>
        </div>
        {item.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <span className="text-sm font-bold">
            {formatCurrency(item.price)}
          </span>
          {!item.is_available ? (
            <span className="text-xs font-medium text-muted-foreground">
              {strings.menu.outOfStock}
            </span>
          ) : quantity > 0 ? (
            <QuantityStepper
              quantity={quantity}
              onChange={onChange}
              disabled={!canOrder}
            />
          ) : (
            <Button
              type="button"
              size="sm"
              className="h-11 min-w-[76px] rounded-full px-5"
              onClick={() => onChange(1)}
              disabled={!canOrder}
            >
              {strings.menu.add}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MenuClient({
  data,
  qrToken,
  tableState,
}: {
  data: PublicMenuData;
  qrToken: string;
  tableState: PublicTableState | null;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [hydrated, setHydrated] = useState(false);
  const [search, setSearch] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [activeCategory, setActiveCategory] = useState("all");

  const block = orderingBlockReason({
    isActive: data.cafe.is_active,
    isAcceptingOrders: data.cafe.is_accepting_orders,
    planExpired: data.planExpired,
  });
  const canOrder = block === null;
  const accent = normalizeAccentPreset(data.cafe.accent_preset);
  const pausedMessage =
    block === "inactive"
      ? strings.menu.cafeInactive
      : block === "plan_expired"
        ? strings.plan.menuPaused
        : block === "paused"
          ? strings.menu.orderingPaused
          : null;

  useEffect(() => {
    const stored = loadCart(qrToken);
    const available = new Set(
      data.items.filter((item) => item.is_available).map((item) => item.id),
    );
    const valid: Record<string, number> = {};

    for (const [id, quantity] of Object.entries(stored)) {
      if (available.has(id)) valid[id] = quantity;
    }

    setQuantities(valid);
    setHydrated(true);

    if (Object.keys(valid).length !== Object.keys(stored).length) {
      saveCart(qrToken, valid);
    }
  }, [data.items, qrToken]);

  useEffect(() => {
    if (hydrated) saveCart(qrToken, quantities);
  }, [quantities, hydrated, qrToken]);

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (vegOnly && !item.is_veg) return false;
      if (needle && !item.name.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [data.items, search, vegOnly]);

  const categoriesWithItems = data.categories.filter((category) =>
    filteredItems.some((item) => item.category_id === category.id),
  );
  const uncategorisedItems = filteredItems.filter((item) => !item.category_id);
  const itemCount = cartCount(quantities);
  const subtotal = roundMoney(
    data.items.reduce(
      (sum, item) => sum + (quantities[item.id] ?? 0) * Number(item.price),
      0,
    ),
  );
  const taxPercent = Number(data.cafe.tax_percent);
  const total = roundMoney(
    subtotal + (taxPercent > 0 ? (subtotal * taxPercent) / 100 : 0),
  );

  function setQuantity(item: MenuItem, next: number) {
    if (!canOrder) return;
    const clamped = Math.max(0, Math.min(20, next));
    setQuantities((current) => {
      const updated = { ...current };
      if (clamped === 0) delete updated[item.id];
      else updated[item.id] = clamped;
      return updated;
    });
  }

  function jumpTo(id: string) {
    setActiveCategory(id);
    document
      .getElementById(id === "all" ? "menu-start" : `category-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div
      data-accent={accent}
      style={accentStyle(accent)}
      className="min-h-screen bg-background pb-28"
    >
      <header className="mx-auto max-w-2xl px-4 pb-4 pt-5">
        <div className="flex items-center gap-3">
          {data.cafe.logo_url ? (
            <Image
              src={data.cafe.logo_url}
              alt={data.cafe.name}
              width={52}
              height={52}
              className="h-12 w-12 rounded-full border object-cover"
            />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 font-display text-lg font-bold text-primary">
              {data.cafe.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              Table {data.table.label} · Dine in
            </p>
            <h1 className="truncate font-display text-2xl font-bold tracking-tight">
              {data.cafe.name}
            </h1>
          </div>
          <ThemeToggle className="ml-auto" />
        </div>
      </header>

      <TableService
        qrToken={qrToken}
        initialState={tableState}
        currency={data.cafe.currency}
      />

      {pausedMessage && (
        <div className="mx-auto max-w-2xl px-4 pb-2">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            {pausedMessage}
          </p>
        </div>
      )}

      <div className="sticky top-0 z-30 border-y bg-background/95 backdrop-blur">
        <div className="mx-auto max-w-2xl px-4 py-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={strings.menu.searchPlaceholder}
                className="h-11 bg-muted/50 pl-9 pr-9"
                aria-label={strings.menu.searchPlaceholder}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setVegOnly((value) => !value)}
              aria-pressed={vegOnly}
              className={cn(
                "flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                vegOnly
                  ? "border-primary bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground",
              )}
            >
              <VegMark isVeg size={13} />
              Veg
            </button>
          </div>

          <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => jumpTo("all")}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                activeCategory === "all"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-secondary-foreground",
              )}
            >
              {strings.menu.all}
            </button>
            {categoriesWithItems.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => jumpTo(category.id)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  activeCategory === category.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-secondary-foreground",
                )}
              >
                {category.name}
              </button>
            ))}
            {uncategorisedItems.length > 0 && (
              <button
                type="button"
                onClick={() => jumpTo("other")}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  activeCategory === "other"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-secondary-foreground",
                )}
              >
                {strings.menu.other}
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-2xl px-4">
        <div id="menu-start" className="scroll-mt-40" />

        {data.items.length === 0 ? (
          <div className="py-20 text-center">
            <UtensilsCrossed className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm text-muted-foreground">
              {strings.menu.emptyMenu}
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-20 text-center">
            <Search className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm text-muted-foreground">
              {strings.menu.noResults}
            </p>
          </div>
        ) : (
          <>
            {categoriesWithItems.map((category) => {
              const items = filteredItems.filter(
                (item) => item.category_id === category.id,
              );

              return (
                <section
                  key={category.id}
                  id={`category-${category.id}`}
                  className="scroll-mt-40 pt-6"
                >
                  <div className="flex items-baseline justify-between">
                    <h2 className="font-display text-xl font-bold tracking-tight">
                      {category.name}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      {items.length} items
                    </span>
                  </div>
                  <div className="mt-2 divide-y rounded-xl border bg-card px-4">
                    {items.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        quantity={quantities[item.id] ?? 0}
                        canOrder={canOrder}
                        onChange={(quantity) => setQuantity(item, quantity)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}

            {uncategorisedItems.length > 0 && (
              <section id="category-other" className="scroll-mt-40 pt-6">
                <h2 className="font-display text-xl font-bold tracking-tight">
                  {strings.menu.other}
                </h2>
                <div className="mt-2 divide-y rounded-xl border bg-card px-4">
                  {uncategorisedItems.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      quantity={quantities[item.id] ?? 0}
                      canOrder={canOrder}
                      onChange={(quantity) => setQuantity(item, quantity)}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        <footer className="flex flex-col items-center gap-1.5 py-10 text-center">
          <Logo className="scale-90 opacity-70" />
          <p className="text-[11px] text-muted-foreground">
            {strings.menu.poweredBy} {strings.brand} · Prices in{" "}
            {data.cafe.currency}
          </p>
        </footer>
      </main>

      {hydrated && itemCount > 0 && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-3 pt-3 backdrop-blur">
          <Button asChild size="lg" className="mx-auto flex h-12 max-w-2xl justify-between">
            <Link href={`/m/${qrToken}/cart`}>
              <span>
                {itemCount} {itemCount === 1 ? strings.menu.item : strings.menu.items}{" "}
                · {formatCurrency(total, data.cafe.currency)}
              </span>
              <span className="flex items-center gap-1.5">
                {strings.menu.viewCart}
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
