import { KitchenBoard } from "@/components/dashboard/orders/kitchen-board";
import { requireRole } from "@/lib/auth";
import { ALL_ROLES } from "@/lib/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { OrderWithDetails, ServiceRequestWithTable } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const { membership, cafe } = await requireRole(ALL_ROLES);
  const canHandleRequests = membership.role !== "kitchen";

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

  let initialRequests: ServiceRequestWithTable[] = [];
  if (canHandleRequests) {
    try {
      const requestResult = await supabase
        .from("service_requests")
        .select("*, cafe_tables(label)")
        .eq("cafe_id", cafe.id)
        .in("status", ["open", "acknowledged"])
        .order("created_at", { ascending: true });

      if (requestResult.error) {
        console.error("Could not load service requests", requestResult.error);
      } else {
        initialRequests = (requestResult.data ??
          []) as ServiceRequestWithTable[];
      }
    } catch (requestError) {
      console.error("Could not load service requests", requestError);
    }
  }

  return (
    <KitchenBoard
      cafeId={cafe.id}
      currency={cafe.currency}
      initialOrders={(data ?? []) as OrderWithDetails[]}
      initialRequests={initialRequests}
      initialNow={Date.now()}
      canHandleRequests={canHandleRequests}
    />
  );
}
