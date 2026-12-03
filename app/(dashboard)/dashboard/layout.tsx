import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/auth/actions";
import { Logo } from "@/components/logo";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PlanBanner } from "@/components/dashboard/plan-banner";
import { Button } from "@/components/ui/button";
import { getSessionContext, isSuperAdminEmail } from "@/lib/auth";
import { strings } from "@/lib/strings";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getSessionContext();

  if (!context) redirect("/login");

  const superAdmin = isSuperAdminEmail(context.user.email);
  const supportEmail =
    (process.env.SUPER_ADMIN_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)[0] ?? null;

  if (!context.membership || !context.cafe) {
    if (superAdmin) redirect("/admin");

    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="w-full max-w-md rounded-2xl border bg-card p-7 text-center shadow-sm">
          <Logo className="justify-center" />
          <h1 className="mt-6 font-display text-2xl font-bold tracking-tight">
            {strings.dashboard.noCafeTitle}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {strings.dashboard.noCafeBody}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button asChild>
              <Link href="/signup">{strings.nav.signup}</Link>
            </Button>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" className="w-full">
                {strings.dashboard.logOut}
              </Button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  return (
    <DashboardShell
      cafeName={context.cafe.name}
      userEmail={context.user.email ?? ""}
      role={context.membership.role}
      isSuperAdmin={superAdmin}
    >
      {context.membership.role === "owner" && (
        <PlanBanner
          planExpiresAt={context.cafe.plan_expires_at}
          supportEmail={supportEmail}
        />
      )}
      {children}
    </DashboardShell>
  );
}
