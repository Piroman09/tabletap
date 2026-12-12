import type { Metadata } from "next";
import { TablesManager } from "@/components/dashboard/tables/tables-manager";
import { requireManager } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CafeTable } from "@/lib/types";

export const metadata: Metadata = { title: "Tables & QR codes" };
export const dynamic = "force-dynamic";

export default async function TablesPage() {
  const { cafe } = await requireManager();
  const supabase = createSupabaseServerClient();
  const { data: tables } = await supabase
    .from("cafe_tables")
    .select("*")
    .eq("cafe_id", cafe.id)
    .order("created_at", { ascending: true });

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.tables.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.tables.subtitle}
        </p>
      </div>
      <TablesManager
        tables={(tables as CafeTable[] | null) ?? []}
        cafeSlug={cafe.slug}
      />
    </div>
  );
}
