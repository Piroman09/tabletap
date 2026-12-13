"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { staffInviteSchema, staffRoleUpdateSchema } from "@/lib/validations";

export type StaffActionResult = {
  error?: string;
  email?: string;
  tempPassword?: string;
  existing?: boolean;
};

const idSchema = z.string().uuid();

async function findUserByEmail(email: string) {
  const admin = createAdminClient();

  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });

    if (error || !data) return null;

    const found = data.users.find(
      (user) => user.email?.toLowerCase() === email,
    );
    if (found) return found;
    if (data.users.length < 1000) break;
  }

  return null;
}

export async function inviteStaff(input: unknown): Promise<StaffActionResult> {
  const parsed = staffInviteSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const { cafe } = await requireOwner();
    const email = parsed.data.email.toLowerCase();
    const admin = createAdminClient();
    const supabase = createSupabaseServerClient();

    const existingUser = await findUserByEmail(email);

    if (existingUser) {
      const { data: membership } = await supabase
        .from("cafe_members")
        .select("id")
        .eq("cafe_id", cafe.id)
        .eq("user_id", existingUser.id)
        .maybeSingle();

      if (membership) return { error: strings.staff.alreadyMember };

      const { error } = await supabase.from("cafe_members").insert({
        cafe_id: cafe.id,
        user_id: existingUser.id,
        role: parsed.data.role,
      });

      if (error) return { error: error.message };

      revalidatePath("/dashboard/staff");
      return { email, existing: true };
    }

    const password = randomBytes(6).toString("hex");
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (createError || !created.user) {
      return {
        error: createError?.message ?? strings.common.somethingWrong,
      };
    }

    const { error: memberError } = await supabase.from("cafe_members").insert({
      cafe_id: cafe.id,
      user_id: created.user.id,
      role: parsed.data.role,
    });

    if (memberError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return { error: memberError.message };
    }

    revalidatePath("/dashboard/staff");
    return { email, tempPassword: password };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : strings.common.somethingWrong,
    };
  }
}

export async function updateStaffRole(
  id: string,
  role: string,
): Promise<StaffActionResult> {
  const parsed = staffRoleUpdateSchema.safeParse({ id, role });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const { cafe } = await requireOwner();
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("cafe_members")
      .update({ role: parsed.data.role })
      .eq("id", parsed.data.id)
      .eq("cafe_id", cafe.id)
      .neq("role", "owner")
      .select("id")
      .maybeSingle();

    if (error) return { error: error.message };
    if (!data) return { error: "Invalid staff member" };

    revalidatePath("/dashboard/staff");
    return {};
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : strings.common.somethingWrong,
    };
  }
}

export async function removeStaff(id: string): Promise<StaffActionResult> {
  if (!idSchema.safeParse(id).success) {
    return { error: "Invalid staff member" };
  }

  try {
    const { cafe } = await requireOwner();
    const supabase = createSupabaseServerClient();

    const { error } = await supabase
      .from("cafe_members")
      .delete()
      .eq("id", id)
      .eq("cafe_id", cafe.id)
      .neq("role", "owner");

    if (error) return { error: error.message };

    revalidatePath("/dashboard/staff");
    return {};
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : strings.common.somethingWrong,
    };
  }
}
