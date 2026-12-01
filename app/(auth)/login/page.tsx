import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; reset?: string };
}) {
  return (
    <>
      {searchParams.reset === "1" && (
        <p className="mb-6 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">
          {strings.auth.passwordUpdated}
        </p>
      )}
      <LoginForm
        nextPath={
          typeof searchParams.next === "string" ? searchParams.next : undefined
        }
      />
    </>
  );
}
