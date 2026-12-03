import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSessionContext, isSuperAdminEmail } from "@/lib/auth";
import { strings } from "@/lib/strings";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getSessionContext();

  if (!context) redirect("/login?next=/admin");

  if (!isSuperAdminEmail(context.user.email)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="w-full max-w-md rounded-2xl border bg-card p-7 text-center shadow-sm">
          <Logo className="justify-center" />
          <span className="mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight">
            {strings.admin.notAuthorized}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {strings.admin.notAuthorizedBody}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            {context.membership && (
              <Button asChild>
                <Link href="/dashboard">{strings.nav.dashboard}</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/">{strings.common.back}</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/admin" aria-label="Platform admin home">
              <Logo />
            </Link>
            <Badge variant="secondary" className="hidden gap-1 sm:inline-flex">
              <ShieldCheck className="h-3 w-3" />
              {strings.admin.title}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {context.membership && (
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
              >
                <Link href="/dashboard">{strings.nav.dashboard}</Link>
              </Button>
            )}
            <span className="hidden max-w-[12rem] truncate text-xs text-muted-foreground md:inline">
              {context.user.email}
            </span>
            <ThemeToggle />
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                {strings.nav.logout}
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
