import Link from "next/link";
import { redirect } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { BillsBoard } from "@/components/dashboard/bills/bills-board";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { closeStaleSessionsForCafe } from "@/lib/table-session-server";
import type {
  ServiceRequestWithTable,
  TableSessionWithDetails,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BillsPage() {
  const { membership, cafe } = await requireUser();

  if (!membership || !cafe) redirect("/dashboard");

  let available = true;
  let sessions: TableSessionWithDetails[] = [];
  let requests: ServiceRequestWithTable[] = [];

  try {
    await closeStaleSessionsForCafe(cafe.id);

    const supabase = createSupabaseServerClient();
    const [sessionResult, requestResult] = await Promise.all([
      supabase
        .from("table_sessions")
        .select("*, cafe_tables(label), orders(*, order_items(*))")
        .eq("cafe_id", cafe.id)
        .is("closed_at", null)
        .order("opened_at", { ascending: true }),
      supabase
        .from("service_requests")
        .select("*, cafe_tables(label)")
        .eq("cafe_id", cafe.id)
        .in("status", ["open", "acknowledged"])
        .order("created_at", { ascending: true }),
    ]);

    if (sessionResult.error || requestResult.error) {
      console.error(
        "Could not load bills",
        sessionResult.error ?? requestResult.error,
      );
      available = false;
    } else {
      sessions = (sessionResult.data ?? []) as TableSessionWithDetails[];
      requests = (requestResult.data ?? []) as ServiceRequestWithTable[];
    }
  } catch (error) {
    console.error("Could not prepare bills", error);
    available = false;
  }

  return (
    <div>
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.bills.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.bills.subtitle}
        </p>
      </div>

      {available ? (
        <BillsBoard
          cafeId={cafe.id}
          currency={cafe.currency}
          initialSessions={sessions}
          initialRequests={requests}
        />
      ) : (
        <div className="mt-6 max-w-xl rounded-xl border bg-card p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
            <TriangleAlert className="h-5 w-5" />
          </span>
          <h2 className="mt-4 font-display text-xl font-bold tracking-tight">
            {strings.bills.unavailableTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {strings.bills.unavailableBody}
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/dashboard">{strings.bills.backToDashboard}</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
