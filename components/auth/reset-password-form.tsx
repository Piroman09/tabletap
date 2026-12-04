"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { isSupabaseConfigured } from "@/lib/env";
import { strings } from "@/lib/strings";
import { createClient } from "@/lib/supabase/client";
import { resetPasswordSchema } from "@/lib/validations";

type ResetInput = { password: string };

export function ResetPasswordForm({ linkError = false }: { linkError?: boolean }) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "" },
  });

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setChecking(false);
      return;
    }
    const supabase = createClient();
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setHasSession(Boolean(data.session));
      setChecking(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setHasSession(Boolean(session));
      setChecking(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(values: ResetInput) {
    setFormError(null);
    setPending(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });
      if (error) {
        setFormError(error.message);
        return;
      }
      await supabase.auth.signOut();
      toast.success(strings.auth.passwordUpdated);
      router.push("/login?reset=1");
      router.refresh();
    } catch {
      setFormError(strings.common.somethingWrong);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        {strings.auth.resetTitle}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Choose a password you haven&apos;t used before.
      </p>

      {checking ? (
        <div className="mt-7 space-y-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : !isSupabaseConfigured() ? (
        <p className="mt-7 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          {strings.common.notConfigured}
        </p>
      ) : !hasSession ? (
        <div className="mt-7 space-y-4">
          <p
            role={linkError ? "alert" : undefined}
            className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            {linkError
              ? strings.auth.invalidReset
              : strings.auth.resetLinkNeeded}
          </p>
          <Button asChild variant="outline">
            <Link href="/forgot-password">{strings.auth.sendReset}</Link>
          </Button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="mt-7 space-y-5"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="password">{strings.auth.newPassword}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs font-medium text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              {formError}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {strings.auth.updatePassword}
          </Button>
        </form>
      )}
    </div>
  );
}
