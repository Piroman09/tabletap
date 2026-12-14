"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { settingsInputSchema } from "@/lib/validations";

export type SettingsActionResult = { error?: string };

export async function saveCafeSettings(
  input: unknown,
): Promise<SettingsActionResult> {
  const parsed = settingsInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const { cafe } = await requireOwner();
    const supabase = createSupabaseServerClient();

    const { error } = await supabase
      .from("cafes")
      .update({
        name: parsed.data.name,
        logo_url: parsed.data.logoUrl || null,
        address: parsed.data.address || null,
        phone: parsed.data.phone || null,
        tax_percent: parsed.data.taxPercent,
        is_accepting_orders: parsed.data.isAcceptingOrders,
        accent_preset: parsed.data.accentPreset,
      })
      .eq("id", cafe.id);

    if (error) return { error: error.message };

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/settings");
    return {};
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : strings.common.somethingWrong,
    };
  }
}
