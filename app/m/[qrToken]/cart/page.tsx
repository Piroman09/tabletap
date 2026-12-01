import type { Metadata } from "next";
import { CartClient } from "@/components/cart/cart-client";
import {
  InvalidQr,
  MenuSetupMissing,
} from "@/components/menu/invalid-qr";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { getPublicMenu } from "@/lib/menu";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false, follow: false },
};

export default async function CartPage({
  params,
}: {
  params: { qrToken: string };
}) {
  if (!isSupabaseAdminConfigured()) {
    return <MenuSetupMissing />;
  }

  let data = null;
  try {
    data = await getPublicMenu(params.qrToken);
  } catch (error) {
    console.error("cart menu load failed", error);
  }

  if (!data) return <InvalidQr />;

  return <CartClient data={data} qrToken={params.qrToken} />;
}
