import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { isPlanExpired } from "@/lib/plan";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Category, MenuItem, PublicMenuData } from "@/lib/types";

type PublicCafe = PublicMenuData["cafe"];
type PublicTable = PublicMenuData["table"];

type TableRow = PublicTable & {
  is_active: boolean;
  cafe_id: string;
  cafes: PublicCafe | PublicCafe[] | null;
};

function pickCafe(value: PublicCafe | PublicCafe[] | null): PublicCafe | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

export async function getPublicMenu(
  qrToken: string,
): Promise<PublicMenuData | null> {
  noStore();

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("cafe_tables")
    .select(
      "id, label, qr_token, is_active, cafe_id, cafes(id, name, logo_url, currency, tax_percent, accent_preset, is_accepting_orders, is_active, plan_expires_at)",
    )
    .eq("qr_token", qrToken)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as unknown as TableRow;
  if (!row.is_active) return null;

  const cafe = pickCafe(row.cafes);
  if (!cafe) return null;

  const [{ data: categories }, { data: items }] = await Promise.all([
    admin
      .from("categories")
      .select("*")
      .eq("cafe_id", cafe.id)
      .eq("is_visible", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    admin
      .from("menu_items")
      .select("*")
      .eq("cafe_id", cafe.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const visibleCategories = (categories as Category[] | null) ?? [];
  const visibleCategoryIds = new Set(visibleCategories.map((item) => item.id));
  const visibleItems = ((items as MenuItem[] | null) ?? []).filter(
    (item) => !item.category_id || visibleCategoryIds.has(item.category_id),
  );

  return {
    cafe,
    table: {
      id: row.id,
      label: row.label,
      qr_token: row.qr_token,
    },
    categories: visibleCategories,
    items: visibleItems,
    planExpired: isPlanExpired(cafe.plan_expires_at),
  };
}
