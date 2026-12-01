import type { Metadata } from "next";
import { StaffManager } from "@/components/dashboard/staff/staff-manager";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CafeMember, StaffMember } from "@/lib/types";

export const metadata: Metadata = { title: "Staff" };
export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const { cafe, user } = await requireOwner();
  const supabase = createSupabaseServerClient();

  const { data: memberData } = await supabase
    .from("cafe_members")
    .select("*")
    .eq("cafe_id", cafe.id)
    .order("created_at", { ascending: true });

  const members = ((memberData as CafeMember[] | null) ?? []).sort((a, b) => {
    if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
    return a.created_at.localeCompare(b.created_at);
  });

  const admin = createAdminClient();
  const staff: StaffMember[] = await Promise.all(
    members.map(async (member) => {
      const { data } = await admin.auth.admin.getUserById(member.user_id);
      return {
        ...member,
        email: data.user?.email ?? null,
      };
    }),
  );

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.staff.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.staff.subtitle}
        </p>
      </div>
      <StaffManager staff={staff} currentUserId={user.id} />
    </div>
  );
}
