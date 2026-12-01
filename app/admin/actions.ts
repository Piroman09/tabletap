"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionContext, isSuperAdminEmail } from "@/lib/auth";
import { endOfISTDay, istDateKey } from "@/lib/format";
import { strings } from "@/lib/strings";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminActionResult = { error?: string };

const idSchema = z.string().uuid();

async function assertSuperAdmin() {
  const context = await getSessionContext();
  if (!context || !isSuperAdminEmail(context.user.email)) {
    throw new Error(strings.admin.notAuthorized);
  }
}

export async function setCafeActive(
  id: string,
  isActive: boolean,
): Promise<AdminActionResult> {
  if (!idSchema.safeParse(id).success) {
    return { error: "Invalid cafe" };
  }

  try {
    await assertSuperAdmin();
    const admin = createAdminClient();
    const { error } = await admin
      .from("cafes")
      .update({ is_active: isActive })
      .eq("id", id);

    if (error) return { error: error.message };

    revalidatePath("/admin");
    return {};
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : strings.common.somethingWrong,
    };
  }
}

export async function setCafePlanExpiry(
  id: string,
  dateKey: string | null,
): Promise<AdminActionResult> {
  if (!idSchema.safeParse(id).success) {
    return { error: "Invalid cafe" };
  }

  let planExpiresAt: string | null = null;

  if (dateKey) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return { error: "Invalid date" };
    }

    const date = endOfISTDay(dateKey);
    if (Number.isNaN(date.getTime()) || istDateKey(date) !== dateKey) {
      return { error: "Invalid date" };
    }
    planExpiresAt = date.toISOString();
  }

  try {
    await assertSuperAdmin();
    const admin = createAdminClient();
    const { error } = await admin
      .from("cafes")
      .update({ plan_expires_at: planExpiresAt })
      .eq("id", id);

    if (error) return { error: error.message };

    revalidatePath("/admin");
    return {};
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : strings.common.somethingWrong,
    };
  }
}
