import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { MANAGER_ROLES, OWNER_ROLES, hasRole, roleHome } from "@/lib/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Cafe, CafeMember, MemberRole, SessionContext } from "@/lib/types";

export const getSessionContext = cache(async (): Promise<SessionContext | null> => {
  if (!isSupabaseConfigured()) return null;

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: membership } = await supabase
    .from("cafe_members")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<CafeMember>();

  if (!membership) {
    return { user, membership: null, cafe: null };
  }

  const { data: cafe } = await supabase
    .from("cafes")
    .select("*")
    .eq("id", membership.cafe_id)
    .maybeSingle<Cafe>();

  return { user, membership, cafe: cafe ?? null };
});

export async function requireUser(): Promise<SessionContext> {
  const context = await getSessionContext();
  if (!context) redirect("/login");
  return context;
}

export type AuthorizedSessionContext = SessionContext & {
  membership: CafeMember;
  cafe: Cafe;
};

export async function requireRole(
  allowed: readonly MemberRole[],
): Promise<AuthorizedSessionContext> {
  const context = await requireUser();

  if (!context.membership || !context.cafe) redirect("/dashboard");

  if (!hasRole(context.membership.role, allowed)) {
    redirect(roleHome(context.membership.role));
  }

  return {
    ...context,
    membership: context.membership,
    cafe: context.cafe,
  };
}

export async function requireOwner(): Promise<AuthorizedSessionContext> {
  return requireRole(OWNER_ROLES);
}

export async function requireManager(): Promise<AuthorizedSessionContext> {
  return requireRole(MANAGER_ROLES);
}

export function isSuperAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  const allowed = (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}
