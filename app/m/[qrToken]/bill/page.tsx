import type { Metadata } from "next";
import {
  InvalidQr,
  MenuSetupMissing,
} from "@/components/menu/invalid-qr";
import { TableBill } from "@/components/table/table-bill";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { getPublicMenu } from "@/lib/menu";
import { getPublicTableState } from "@/lib/table-session-server";
import type { PublicMenuData, PublicTableState } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Table bill",
  robots: { index: false, follow: false },
};

export default async function TableBillPage({
  params,
}: {
  params: { qrToken: string };
}) {
  if (!isSupabaseAdminConfigured()) {
    return <MenuSetupMissing />;
  }

  let menu: PublicMenuData | null = null;
  let tableState: PublicTableState | null = null;

  try {
    [menu, tableState] = await Promise.all([
      getPublicMenu(params.qrToken),
      getPublicTableState(params.qrToken),
    ]);
  } catch (error) {
    console.error("table bill load failed", error);
  }

  if (!menu || !tableState) return <InvalidQr />;

  return (
    <TableBill
      qrToken={params.qrToken}
      initialState={tableState}
      currency={menu.cafe.currency}
      accent={menu.cafe.accent_preset}
    />
  );
}
