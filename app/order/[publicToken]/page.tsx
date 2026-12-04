import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { MenuSetupMissing } from "@/components/menu/invalid-qr";
import { OrderTracker } from "@/components/orders/order-tracker";
import { Button } from "@/components/ui/button";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { getPublicOrderByToken } from "@/lib/orders";
import { strings } from "@/lib/strings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order status",
  robots: { index: false, follow: false },
};

export default async function OrderTrackingPage({
  params,
}: {
  params: { publicToken: string };
}) {
  if (!isSupabaseAdminConfigured()) {
    return <MenuSetupMissing />;
  }

  let order = null;
  try {
    order = await getPublicOrderByToken(params.publicToken);
  } catch (error) {
    console.error("tracking page load failed", error);
  }

  if (!order) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
        <Logo />
        <h1 className="mt-8 max-w-md font-display text-3xl font-bold tracking-tight">
          {strings.tracking.notFound}
        </h1>
        <p className="mt-3 max-w-sm text-sm text-muted-foreground">
          {strings.tracking.notFoundBody}
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/">{strings.common.back}</Link>
        </Button>
      </main>
    );
  }

  return <OrderTracker initialOrder={order} publicToken={params.publicToken} />;
}
