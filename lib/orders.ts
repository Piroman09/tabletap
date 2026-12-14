import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { normalizeAccentPreset } from "@/lib/branding";
import { createAdminClient } from "@/lib/supabase/admin";
import { APP_URL } from "@/lib/env";
import type { OrderStatus, PublicOrder } from "@/lib/types";

function first<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function toNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

type PublicOrderRow = {
  id: string;
  order_number: number;
  status: OrderStatus;
  customer_name: string | null;
  customer_note: string | null;
  subtotal: number | string;
  tax_amount: number | string;
  total: number | string;
  created_at: string;
  updated_at: string;
  cafe_tables:
    | { label: string; qr_token: string; is_active: boolean }
    | { label: string; qr_token: string; is_active: boolean }[]
    | null;
  cafes:
    | {
        name: string;
        logo_url: string | null;
        currency: string;
        accent_preset: string;
      }
    | {
        name: string;
        logo_url: string | null;
        currency: string;
        accent_preset: string;
      }[]
    | null;
  order_items: Array<{
    id: string;
    item_name: string;
    unit_price: number | string;
    quantity: number;
    line_total: number | string;
    created_at: string;
  }>;
};

export async function getPublicOrderByToken(
  publicToken: string,
): Promise<PublicOrder | null> {
  noStore();

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .select(
      "id, order_number, status, customer_name, customer_note, subtotal, tax_amount, total, created_at, updated_at, cafe_tables(label, qr_token, is_active), cafes(name, logo_url, currency, accent_preset), order_items(id, item_name, unit_price, quantity, line_total, created_at)",
    )
    .eq("public_token", publicToken)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as unknown as PublicOrderRow;
  const table = first(row.cafe_tables);
  const cafe = first(row.cafes);
  if (!cafe) return null;

  let tableBillUrl: string | null = null;

  try {
    // Keep this lookup separate from the main order query so tracking still
    // works before the table-session migration is applied.
    const { data: sessionLink, error: sessionLinkError } = await admin
      .from("orders")
      .select("session_id")
      .eq("id", row.id)
      .maybeSingle();

    const sessionId =
      !sessionLinkError && sessionLink
        ? (sessionLink as { session_id: string | null }).session_id
        : null;

    if (sessionId) {
      const { data: session, error: sessionError } = await admin
        .from("table_sessions")
        .select("id, closed_at")
        .eq("id", sessionId)
        .maybeSingle();

      const openSession =
        !sessionError && session && !session.closed_at
          ? (session as { id: string; closed_at: string | null })
          : null;

      if (openSession && table?.qr_token && table.is_active) {
        tableBillUrl = `${APP_URL}/m/${table.qr_token}/bill`;
      }
    }
  } catch (error) {
    console.error("table bill lookup failed", error);
  }

  const items = [...(row.order_items ?? [])].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );

  return {
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    customerName: row.customer_name,
    customerNote: row.customer_note,
    subtotal: toNumber(row.subtotal),
    taxAmount: toNumber(row.tax_amount),
    total: toNumber(row.total),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    tableLabel: table?.label ?? null,
    cafe: {
      name: cafe.name,
      logoUrl: cafe.logo_url,
      currency: cafe.currency,
      accentPreset: normalizeAccentPreset(cafe.accent_preset),
    },
    items: items.map((item) => ({
      id: item.id,
      name: item.item_name,
      unitPrice: toNumber(item.unit_price),
      quantity: item.quantity,
      lineTotal: toNumber(item.line_total),
    })),
    menuUrl:
      table?.qr_token && table.is_active
        ? `${APP_URL}/m/${table.qr_token}`
        : null,
    tableBillUrl,
  };
}
