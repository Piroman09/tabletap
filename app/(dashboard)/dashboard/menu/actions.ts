"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  categoryInputSchema,
  menuItemInputSchema,
} from "@/lib/validations";

export type MenuActionResult = { error?: string };

const idSchema = z.string().uuid();

function fail(error: unknown): MenuActionResult {
  return {
    error: error instanceof Error ? error.message : strings.common.somethingWrong,
  };
}

export async function createCategory(name: string): Promise<MenuActionResult> {
  const parsed = categoryInputSchema.safeParse({ name });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { data: last } = await supabase
      .from("categories")
      .select("sort_order")
      .eq("cafe_id", cafe.id)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await supabase.from("categories").insert({
      cafe_id: cafe.id,
      name: parsed.data.name,
      sort_order: (last?.sort_order ?? -1) + 1,
    });

    if (error) return { error: error.message };
    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function renameCategory(
  id: string,
  name: string,
): Promise<MenuActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid category" };
  const parsed = categoryInputSchema.safeParse({ name });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("categories")
      .update({ name: parsed.data.name })
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function deleteCategory(id: string): Promise<MenuActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid category" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function setCategoryVisibility(
  id: string,
  isVisible: boolean,
): Promise<MenuActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid category" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("categories")
      .update({ is_visible: isVisible })
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function moveCategory(
  id: string,
  direction: "up" | "down",
): Promise<MenuActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid category" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { data: categories, error } = await supabase
      .from("categories")
      .select("id, sort_order")
      .eq("cafe_id", cafe.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) return { error: error.message };
    if (!categories?.length) return {};

    const index = categories.findIndex((category) => category.id === id);
    const target = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= categories.length) return {};

    const swapped = [...categories];
    [swapped[index], swapped[target]] = [swapped[target], swapped[index]];

    await Promise.all(
      swapped.map((category, position) =>
        supabase
          .from("categories")
          .update({ sort_order: position })
          .eq("id", category.id)
          .eq("cafe_id", cafe.id),
      ),
    );

    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function saveMenuItem(input: {
  id?: string;
  name: string;
  description?: string;
  price: number | string;
  categoryId: string | null;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl: string | null;
}): Promise<MenuActionResult> {
  const parsed = menuItemInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }
  if (input.id && !idSchema.safeParse(input.id).success) {
    return { error: "Invalid item" };
  }

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const categoryId = parsed.data.categoryId ?? null;

    if (categoryId) {
      const { data: category } = await supabase
        .from("categories")
        .select("id")
        .eq("id", categoryId)
        .eq("cafe_id", cafe.id)
        .maybeSingle();

      if (!category) return { error: "Invalid category" };
    }

    const values = {
      name: parsed.data.name,
      description: parsed.data.description || null,
      price: parsed.data.price,
      category_id: categoryId,
      is_veg: parsed.data.isVeg,
      is_available: parsed.data.isAvailable,
      image_url: parsed.data.imageUrl || null,
    };

    if (input.id) {
      const { error } = await supabase
        .from("menu_items")
        .update(values)
        .eq("id", input.id)
        .eq("cafe_id", cafe.id);
      if (error) return { error: error.message };
    } else {
      const { data: last } = await supabase
        .from("menu_items")
        .select("sort_order")
        .eq("cafe_id", cafe.id)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { error } = await supabase.from("menu_items").insert({
        ...values,
        cafe_id: cafe.id,
        sort_order: (last?.sort_order ?? -1) + 1,
      });
      if (error) return { error: error.message };
    }

    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function deleteMenuItem(id: string): Promise<MenuActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid item" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("menu_items")
      .delete()
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function setItemAvailability(
  id: string,
  isAvailable: boolean,
): Promise<MenuActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid item" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from("menu_items")
      .update({ is_available: isAvailable })
      .eq("id", id)
      .eq("cafe_id", cafe.id);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}

export async function moveMenuItem(
  id: string,
  direction: "up" | "down",
): Promise<MenuActionResult> {
  if (!idSchema.safeParse(id).success) return { error: "Invalid item" };

  try {
    const { cafe } = await requireManager();
    const supabase = createSupabaseServerClient();
    const { data: item } = await supabase
      .from("menu_items")
      .select("id, category_id")
      .eq("id", id)
      .eq("cafe_id", cafe.id)
      .maybeSingle();

    if (!item) return { error: "Invalid item" };

    let query = supabase
      .from("menu_items")
      .select("id, sort_order")
      .eq("cafe_id", cafe.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (item.category_id) {
      query = query.eq("category_id", item.category_id);
    } else {
      query = query.is("category_id", null);
    }

    const { data: items, error } = await query;
    if (error) return { error: error.message };
    if (!items?.length) return {};

    const index = items.findIndex((entry) => entry.id === id);
    const target = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= items.length) return {};

    const swapped = [...items];
    [swapped[index], swapped[target]] = [swapped[target], swapped[index]];

    await Promise.all(
      swapped.map((entry, position) =>
        supabase
          .from("menu_items")
          .update({ sort_order: position })
          .eq("id", entry.id)
          .eq("cafe_id", cafe.id),
      ),
    );

    revalidatePath("/dashboard/menu");
    return {};
  } catch (error) {
    return fail(error);
  }
}
