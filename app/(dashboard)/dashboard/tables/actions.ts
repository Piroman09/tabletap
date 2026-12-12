"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tableInputSchema } from "@/lib/validations";

export type TableActionResult = { error?: string };

const idSchema = z.string().uuid();

function fail(error: unknown): TableActionResult {
  return {
    error: error instanceof Error ? error.message : strings.common.somethingWrong,
  };
}

async function generateToken() {
  const supabase = createSupabaseServerClient();

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const token = randomBytes(6).toString("hex");
    const { data } = await supabase
      .from("cafe_tables")
      .select("id")
      .eq("qr_token", token)
      .maybeSingle();
    if (!data) return token;
  }

  throw new Error("Could not generate a unique QR code. Please try again.");
}

export async function createTable(label: string): Promise<TableActionResult> {
  const parsed = tableInputSchema.safeParse({ label });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const token = await generateToken();

    const { error } = await supabase.from("cafe_tables").insert({
      cafe_id: cafe.id,
      label: parsed.data.label,
      qr_token: token,
    });

    if (error) return { error: error.message };
    revalidatePath("/dashboard/tables");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function renameTable(
  id: string,
  label: string,
): Promise<TableActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid table" };
  const parsed = tableInputSchema.safeParse({ label });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("cafe_tables")
      .update({ label: parsed.data.label })
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/tables");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTable(id: string): Promise<TableActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid table" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("cafe_tables")
      .delete()
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/tables");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function setTableActive(
  id: string,
  isActive: boolean,
): Promise<TableActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid table" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("cafe_tables")
      .update({ is_active: isActive })
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/tables");
    return {};
  } catch (error) {
    return fail(error);
  }
}
