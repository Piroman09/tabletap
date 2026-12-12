import type { Metadata } from "next";
import { MenuManager } from "@/components/dashboard/menu/menu-manager";
import { requireManager } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Category, MenuItem } from "@/lib/types";

export const metadata: Metadata = { title: "Menu" };
export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const { cafe } = await requireManager();
  const supabase = createSupabaseServerClient();

  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .eq("cafe_id", cafe.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("menu_items")
      .select("*")
      .eq("cafe_id", cafe.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.menuAdmin.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.menuAdmin.subtitle}
        </p>
      </div>
      <MenuManager
        categories={(categories as Category[] | null) ?? []}
        items={(items as MenuItem[] | null) ?? []}
        cafeId={cafe.id}
      />
    </div>
  );
}
