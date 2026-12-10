"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { expenseInputSchema } from "@/lib/validations";

export type ExpenseActionResult = { error?: string };

const idSchema = z.string().uuid();

function fail(error: unknown): ExpenseActionResult {
  return {
    error: error instanceof Error ? error.message : strings.common.somethingWrong,
  };
}

export async function createExpense(
  input: unknown,
): Promise<ExpenseActionResult> {
  const parsed = expenseInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const { cafe } = await requireOwner();
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("expenses")
      .insert({
        cafe_id: cafe.id,
        spent_on: parsed.data.spentOn,
        category: parsed.data.category,
        amount: parsed.data.amount,
        note: parsed.data.note,
      })
      .select("id")
      .single();

    if (error) return fail(error);
    if (!data) return { error: strings.common.somethingWrong };

    revalidatePath("/dashboard/reports");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function updateExpense(
  id: string,
  input: unknown,
): Promise<ExpenseActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid expense" };

  const parsed = expenseInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const { cafe } = await requireOwner();
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("expenses")
      .update({
        spent_on: parsed.data.spentOn,
        category: parsed.data.category,
        amount: parsed.data.amount,
        note: parsed.data.note,
      })
      .eq("id", id)
      .eq("cafe_id", cafe.id)
      .select("id")
      .maybeSingle();

    if (error) return fail(error);
    if (!data) return { error: "Expense not found." };

    revalidatePath("/dashboard/reports");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function deleteExpense(id: string): Promise<ExpenseActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid expense" };

  try {
    const { cafe } = await requireOwner();
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from("expenses")
      .delete()
      .eq("id", id)
      .eq("cafe_id", cafe.id)
      .select("id")
      .maybeSingle();

    if (error) return fail(error);
    if (!data) return { error: "Expense not found." };

    revalidatePath("/dashboard/reports");
    return {};
  } catch (error) {
    return fail(error);
  }
}
