import type { Metadata } from "next";
import { MenuClient } from "@/components/menu/menu-client";
import {
  InvalidQr,
  MenuSetupMissing,
} from "@/components/menu/invalid-qr";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { getPublicMenu } from "@/lib/menu";
import { getPublicTableState } from "@/lib/table-session-server";
import type { PublicTableState } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Menu",
  robots: { index: false, follow: false },
};

export default async function PublicMenuPage({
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
    console.error("menu load failed", error);
  }

  if (!data) return <InvalidQr />;

  let tableState: PublicTableState | null = null;
  try {
    tableState = await getPublicTableState(params.qrToken);
  } catch (error) {
    console.error("table state load failed", error);
  }

  return (
    <MenuClient
      data={data}
      qrToken={params.qrToken}
      tableState={tableState}
    />
  );
}
