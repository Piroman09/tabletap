"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { forgotPasswordAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { strings } from "@/lib/strings";
import { forgotPasswordSchema } from "@/lib/validations";

type ForgotInput = { email: string };

export function ForgotPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotInput) {
    setFormError(null);
    setSuccess(null);
    setPending(true);
    try {
      const result = await forgotPasswordAction(values);
      if (result?.error) setFormError(result.error);
      if (result?.success) setSuccess(result.success);
    } catch {
      setFormError(strings.common.somethingWrong);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        {strings.auth.forgotTitle}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {strings.auth.forgotSubtitle}
      </p>

      {success ? (
        <div className="mt-7 rounded-lg border border-primary/20 bg-primary/5 px-4 py-5 text-sm text-primary">
          {success}
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="mt-7 space-y-5"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="email">{strings.auth.email}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@cafe.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs font-medium text-destructive">
                {errors.email.message}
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
            {strings.auth.sendReset}
          </Button>
        </form>
      )}

      <p className="mt-6 text-sm text-muted-foreground">
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {strings.common.back} to {strings.nav.login.toLowerCase()}
        </Link>
      </p>
    </div>
  );
}
