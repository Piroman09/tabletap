"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Info,
  Loader2,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { QuantityStepper } from "@/components/menu/quantity-stepper";
import { VegMark } from "@/components/menu/veg-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  cartCount,
  clearCart,
  loadCart,
  saveCart,
} from "@/lib/cart";
import { accentStyle, normalizeAccentPreset } from "@/lib/branding";
import { formatCurrency, roundMoney } from "@/lib/format";
import { orderingBlockReason } from "@/lib/plan";
import { strings } from "@/lib/strings";
import type { PublicMenuData } from "@/lib/types";

export function CartClient({
  data,
  qrToken,
}: {
  data: PublicMenuData;
  qrToken: string;
}) {
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [hydrated, setHydrated] = useState(false);
  const [removedCount, setRemovedCount] = useState(0);
  const [customerName, setCustomerName] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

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
      if (available.has(id) && quantity > 0) valid[id] = quantity;
    }

    setQuantities(valid);
    setRemovedCount(Object.keys(stored).length - Object.keys(valid).length);
    setHydrated(true);

    if (Object.keys(valid).length !== Object.keys(stored).length) {
      saveCart(qrToken, valid);
    }
  }, [data.items, qrToken]);

  useEffect(() => {
    if (hydrated) saveCart(qrToken, quantities);
  }, [quantities, hydrated, qrToken]);

  const lines = useMemo(
    () =>
      data.items
        .filter((item) => (quantities[item.id] ?? 0) > 0)
        .map((item) => ({
          item,
          quantity: quantities[item.id] ?? 0,
          lineTotal: roundMoney(Number(item.price) * (quantities[item.id] ?? 0)),
        })),
    [data.items, quantities],
  );

  const itemCount = cartCount(quantities);
  const subtotal = roundMoney(
    lines.reduce((sum, line) => sum + line.lineTotal, 0),
  );
  const taxPercent = Number(data.cafe.tax_percent);
  const taxAmount = taxPercent > 0 ? roundMoney((subtotal * taxPercent) / 100) : 0;
  const total = roundMoney(subtotal + taxAmount);

  function setQuantity(id: string, next: number) {
    const clamped = Math.max(0, Math.min(20, next));
    setQuantities((current) => {
      const updated = { ...current };
      if (clamped === 0) delete updated[id];
      else updated[id] = clamped;
      return updated;
    });
  }

  async function placeOrder() {
    setError(null);

    if (submittingRef.current) return;
    if (!canOrder) {
      setError(pausedMessage ?? strings.cart.paused);
      return;
    }
    if (lines.length === 0) return;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken,
          items: lines.map((line) => ({
            menuItemId: line.item.id,
            quantity: line.quantity,
          })),
          customerName: customerName.trim() || undefined,
          customerNote: customerNote.trim() || undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        publicToken?: string;
        error?: string;
      };

      if (!response.ok || !payload.publicToken) {
        setError(payload.error ?? strings.common.somethingWrong);
        return;
      }

      clearCart(qrToken);
      toast.success(strings.cart.success);
      router.push(`/order/${payload.publicToken}`);
    } catch {
      setError(strings.common.somethingWrong);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div
      data-accent={accent}
      style={accentStyle(accent)}
      className="min-h-screen bg-background"
    >
      <div className="mx-auto max-w-2xl px-4 pb-12 pt-5">
        <Link
          href={`/m/${qrToken}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {strings.common.back}
        </Link>

        <div className="mt-4 flex items-center gap-3">
          {data.cafe.logo_url ? (
            <Image
              src={data.cafe.logo_url}
              alt={data.cafe.name}
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-full border object-cover"
            />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-base font-bold text-primary">
              {data.cafe.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {strings.cart.title}
            </h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {data.cafe.name} · Table {data.table.label}
            </p>
          </div>
        </div>

        {pausedMessage && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            {pausedMessage}
          </p>
        )}

        {removedCount > 0 && (
          <p className="mt-4 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
            {strings.cart.unavailable}
          </p>
        )}

        {!hydrated ? (
          <div className="mt-5 space-y-4">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </div>
        ) : lines.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed bg-card px-6 py-16 text-center">
            <ShoppingBag className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <h2 className="mt-3 font-display text-xl font-semibold">
              {strings.cart.empty}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {strings.cart.emptyBody}
            </p>
            <Button asChild className="mt-5">
              <Link href={`/m/${qrToken}`}>{strings.cart.browse}</Link>
            </Button>
          </div>
        ) : (
          <>
            <section className="mt-5 rounded-xl border bg-card px-4">
              <div className="divide-y">
                {lines.map(({ item, quantity, lineTotal }) => (
                  <div key={item.id} className="flex gap-3 py-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                      {item.image_url ? (
                        <Image
                          src={item.image_url}
                          alt={item.name}
                          width={56}
                          height={56}
                          className="h-14 w-14 object-cover"
                        />
                      ) : (
                        <UtensilsCrossed className="h-5 w-5 text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-1.5">
                          <VegMark isVeg={item.is_veg} size={12} className="mt-1" />
                          <p className="text-sm font-semibold leading-snug">
                            {item.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setQuantity(item.id, 0)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatCurrency(item.price, data.cafe.currency)} each
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <QuantityStepper
                          quantity={quantity}
                          onChange={(next) => setQuantity(item.id, next)}
                        />
                        <p className="text-sm font-semibold">
                          {formatCurrency(lineTotal, data.cafe.currency)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-4 space-y-4 rounded-xl border bg-card p-4">
              <div className="space-y-2">
                <Label htmlFor="customer-name">
                  {strings.cart.name}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({strings.common.optional})
                  </span>
                </Label>
                <Input
                  id="customer-name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  maxLength={50}
                  placeholder={strings.cart.namePlaceholder}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-note">
                  {strings.cart.note}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({strings.common.optional})
                  </span>
                </Label>
                <Textarea
                  id="customer-note"
                  value={customerNote}
                  onChange={(event) => setCustomerNote(event.target.value)}
                  maxLength={200}
                  rows={2}
                  placeholder={strings.cart.notePlaceholder}
                />
              </div>
            </section>

            <section className="mt-4 rounded-xl border bg-card p-4">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {strings.cart.subtotal}
                  </span>
                  <span>{formatCurrency(subtotal, data.cafe.currency)}</span>
                </div>
                {taxPercent > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      {strings.cart.tax} ({taxPercent}%)
                    </span>
                    <span>
                      {formatCurrency(taxAmount, data.cafe.currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t pt-2 text-base font-semibold">
                  <span>{strings.cart.total}</span>
                  <span>{formatCurrency(total, data.cafe.currency)}</span>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-lg bg-primary/5 px-3 py-2.5 text-xs text-primary">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{strings.cart.payAtCounter}</span>
              </div>
            </section>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <Button
              type="button"
              size="lg"
              className="mt-5 h-12 w-full text-base"
              onClick={placeOrder}
              disabled={submitting || !canOrder}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting
                ? strings.cart.placingOrder
                : canOrder
                  ? `${strings.cart.placeOrder} · ${formatCurrency(
                      total,
                      data.cafe.currency,
                    )}`
                  : strings.cart.paused}
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {itemCount} {itemCount === 1 ? strings.menu.item : strings.menu.items}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
