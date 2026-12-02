import { redirect } from "next/navigation";
import { KitchenBoard } from "@/components/dashboard/orders/kitchen-board";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { OrderWithDetails } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const { membership, cafe } = await requireUser();

  if (!membership || !cafe) redirect("/dashboard");

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, cafe_tables(label), order_items(*)")
    .eq("cafe_id", cafe.id)
    .in("status", ["new", "preparing", "ready"])
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) {
    console.error("Could not load active orders", error);
  }

  return (
    <KitchenBoard
      cafeId={cafe.id}
      currency={cafe.currency}
      initialOrders={(data ?? []) as OrderWithDetails[]}
      initialNow={Date.now()}
    />
  );
}
