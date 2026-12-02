import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function resetRedirect(request: Request, hasError: boolean) {
  const url = new URL("/reset-password", request.url);
  if (hasError) url.searchParams.set("error", "1");
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const error =
    url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (error || !code) {
    return resetRedirect(request, true);
  }

  try {
    const supabase = createSupabaseServerClient();
    const { error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      console.error("auth code exchange failed", exchangeError.message);
      return resetRedirect(request, true);
    }

    return resetRedirect(request, false);
  } catch (exchangeError) {
    console.error("auth callback failed", exchangeError);
    return resetRedirect(request, true);
  }
}
