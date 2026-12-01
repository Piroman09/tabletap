"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { signupAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { strings } from "@/lib/strings";
import { signupSchema, type SignupInput } from "@/lib/validations";

export function SignupForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", cafeName: "", email: "", password: "" },
  });

  async function onSubmit(values: SignupInput) {
    setFormError(null);
    setPending(true);
    try {
      const result = await signupAction(values);
      if (result?.error) setFormError(result.error);
    } catch {
      setFormError(strings.common.somethingWrong);
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        {strings.auth.signupTitle}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {strings.auth.signupSubtitle}
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
        <div className="space-y-2">
          <Label htmlFor="cafeName">{strings.auth.cafeName}</Label>
          <Input
            id="cafeName"
            autoComplete="organization"
            placeholder="Demo Cafe"
            {...register("cafeName")}
          />
          {errors.cafeName && (
            <p className="text-xs font-medium text-destructive">
              {errors.cafeName.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">{strings.auth.name}</Label>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Asha Patel"
            {...register("name")}
          />
          {errors.name && (
            <p className="text-xs font-medium text-destructive">
              {errors.name.message}
            </p>
          )}
        </div>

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

        <div className="space-y-2">
          <Label htmlFor="password">{strings.auth.password}</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="pr-11"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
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
          {pending
            ? strings.auth.creatingAccount
            : strings.auth.createAccount}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        {strings.auth.haveAccount}{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {strings.nav.login}
        </Link>
      </p>
    </div>
  );
}
