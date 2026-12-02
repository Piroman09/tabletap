"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import {
  APP_URL,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { slugify } from "@/lib/format";
import { strings } from "@/lib/strings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  signupSchema,
} from "@/lib/validations";
import type { AuthResult } from "@/lib/types";

function firstIssue(
  result: { success: false; error: { issues: Array<{ message: string }> } },
) {
  return result.error.issues[0]?.message ?? strings.common.somethingWrong;
}

function safeNextPath(value: unknown) {
  if (typeof value !== "string") return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  // Backslashes can be normalised to slashes by browsers and turn a path
  // into a protocol-relative external URL.
  if (value.includes("\\")) return "/dashboard";
  if (
    value.startsWith("/login") ||
    value.startsWith("/signup") ||
    value.startsWith("/forgot-password")
  ) {
    return "/dashboard";
  }
  return value;
}

async function uniqueSlug(base: string) {
  const admin = createAdminClient();
  const clean = slugify(base) || "cafe";
  let candidate = clean;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { data } = await admin
      .from("cafes")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();

    if (!data) return candidate;
    candidate = `${clean}-${randomBytes(3).toString("hex")}`;
  }

  return `${clean}-${Date.now().toString(36)}`;
}

function friendlyAuthError(message: string | undefined) {
  const normalized = (message ?? "").toLowerCase();
  if (
    normalized.includes("already registered") ||
    normalized.includes("already exists")
  ) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (normalized.includes("password")) {
    return "That password doesn't meet the requirements. Use at least 8 characters.";
  }
  return message || strings.common.somethingWrong;
}

export async function signupAction(input: unknown): Promise<AuthResult> {
  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return { error: strings.common.notConfigured };
  }

  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed) };

  const email = parsed.data.email.toLowerCase();
  const { name, password, cafeName } = parsed.data;
  const admin = createAdminClient();

  const { data: created, error: createError } = await admin.auth.admin.createUser(
    {
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    },
  );

  if (createError || !created.user) {
    return { error: friendlyAuthError(createError?.message) };
  }

  const userId = created.user.id;

  try {
    const slug = await uniqueSlug(cafeName);

    const { data: cafe, error: cafeError } = await admin
      .from("cafes")
      .insert({
        owner_id: userId,
        name: cafeName,
        slug,
      })
      .select("id")
      .single();

    if (cafeError || !cafe) throw cafeError ?? new Error("Cafe insert failed");

    const { error: memberError } = await admin.from("cafe_members").insert({
      cafe_id: cafe.id,
      user_id: userId,
      role: "owner",
    });

    if (memberError) throw memberError;
  } catch (error) {
    console.error("signup setup failed", error);
    await admin
      .from("cafes")
      .delete()
      .eq("owner_id", userId);
    await admin.auth.admin.deleteUser(userId);
    return { error: strings.common.somethingWrong };
  }

  const supabase = createSupabaseServerClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    return {
      error:
        "Your cafe was created, but we couldn't sign you in automatically. Please log in.",
    };
  }

  redirect("/dashboard");
}

export async function loginAction(input: unknown): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return { error: strings.common.notConfigured };
  }

  const payload = (input ?? {}) as {
    email?: string;
    password?: string;
    next?: string;
  };
  const parsed = loginSchema.safeParse(payload);

  if (!parsed.success) return { error: firstIssue(parsed) };

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error) {
    return {
      error:
        error.message === "Invalid login credentials"
          ? "Incorrect email or password."
          : error.message,
    };
  }

  redirect(safeNextPath(payload.next));
}

export async function forgotPasswordAction(input: unknown): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return { error: strings.common.notConfigured };
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed) };

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email.toLowerCase(),
    { redirectTo: `${APP_URL}/auth/callback` },
  );

  if (error) {
    console.error("password reset request failed", error.message);
  }

  // Always report success so the page can't be used to enumerate accounts.
  return { success: strings.auth.resetSent };
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
