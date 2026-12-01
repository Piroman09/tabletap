import Link from "next/link";
import { ArrowRight, ClipboardList, QrCode, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { cafe } = await requireOwner();

  return (
    <div>
      <p className="text-sm font-medium text-primary">{strings.dashboard.today}</p>
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
        {cafe.name}
      </h1>
      <p className="mt-2 max-w-xl text-sm text-muted-foreground">
        Your dashboard is ready. Start by adding your menu and tables, then print
        the QR codes for your tables.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Link
          href="/dashboard/menu"
          className="group rounded-xl border bg-white p-5 transition-colors hover:border-primary/30 hover:bg-primary/[0.02]"
        >
          <UtensilsCrossed className="h-5 w-5 text-primary" />
          <p className="mt-4 font-display text-lg font-semibold">
            {strings.dashboard.stepMenu}
          </p>
          <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary">
            {strings.dashboard.viewMenu}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link
          href="/dashboard/tables"
          className="group rounded-xl border bg-white p-5 transition-colors hover:border-primary/30 hover:bg-primary/[0.02]"
        >
          <QrCode className="h-5 w-5 text-primary" />
          <p className="mt-4 font-display text-lg font-semibold">
            {strings.dashboard.stepTables}
          </p>
          <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary">
            {strings.dashboard.viewTables}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link
          href="/dashboard/orders"
          className="group rounded-xl border bg-white p-5 transition-colors hover:border-primary/30 hover:bg-primary/[0.02]"
        >
          <ClipboardList className="h-5 w-5 text-primary" />
          <p className="mt-4 font-display text-lg font-semibold">
            {strings.dashboard.openOrders}
          </p>
          <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary">
            {strings.kitchen.live}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>

      <div className="mt-8 rounded-xl border border-dashed bg-white p-6">
        <h2 className="font-display text-lg font-semibold">
          {strings.dashboard.onboardingTitle}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.dashboard.onboardingBody}
        </p>
        <Button asChild className="mt-4">
          <Link href="/dashboard/menu">
            {strings.dashboard.viewMenu}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
