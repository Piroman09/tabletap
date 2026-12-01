import type { Metadata } from "next";
import { AdminCafes } from "@/components/admin/admin-cafes";
import { getSessionContext, isSuperAdminEmail } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AdminCafeRow } from "@/lib/types";

export const metadata: Metadata = { title: "Platform admin" };
export const dynamic = "force-dynamic";

type CafeRow = {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  is_active: boolean;
  plan_expires_at: string | null;
};

export default async function AdminPage() {
  const context = await getSessionContext();
  if (!context || !isSuperAdminEmail(context.user.email)) {
    return null;
  }

  const admin = createAdminClient();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const { data, error } = await admin
    .from("cafes")
    .select("id, name, owner_id, created_at, is_active, plan_expires_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Could not load cafes for admin", error);
  }

  const cafes = (data as CafeRow[] | null) ?? [];

  const [orderCounts, ownerEntries] = await Promise.all([
    Promise.all(
      cafes.map(async (cafe) => {
        const { count } = await admin
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("cafe_id", cafe.id)
          .gte("created_at", since);

        return count ?? 0;
      }),
    ),
    Promise.all(
      Array.from(new Set(cafes.map((cafe) => cafe.owner_id))).map(
        async (ownerId) => {
          const { data: owner } =
            await admin.auth.admin.getUserById(ownerId);
          return [ownerId, owner.user?.email ?? null] as const;
        },
      ),
    ),
  ]);

  const emailById = new Map(ownerEntries);
  const rows: AdminCafeRow[] = cafes.map((cafe, index) => ({
    id: cafe.id,
    name: cafe.name,
    ownerEmail: emailById.get(cafe.owner_id) ?? null,
    createdAt: cafe.created_at,
    orders30: orderCounts[index] ?? 0,
    isActive: cafe.is_active,
    planExpiresAt: cafe.plan_expires_at,
  }));

  return (
    <div>
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.admin.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.admin.subtitle}
        </p>
      </div>
      <AdminCafes cafes={rows} />
    </div>
  );
}
