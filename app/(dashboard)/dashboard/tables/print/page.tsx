import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, QrCode as QrCodeIcon } from "lucide-react";
import { PrintButton } from "@/components/dashboard/tables/print-button";
import { Button } from "@/components/ui/button";
import { requireManager } from "@/lib/auth";
import { APP_URL } from "@/lib/env";
import { strings } from "@/lib/strings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CafeTable } from "@/lib/types";

export const metadata: Metadata = { title: "Print QR codes" };
export const dynamic = "force-dynamic";

export default async function PrintTablesPage() {
  const { cafe } = await requireManager();
  const supabase = createSupabaseServerClient();
  const { data: tables } = await supabase
    .from("cafe_tables")
    .select("*")
    .eq("cafe_id", cafe.id)
    .order("created_at", { ascending: true });

  const rows = await Promise.all(
    ((tables as CafeTable[] | null) ?? []).map(async (table) => ({
      ...table,
      qr: await QRCode.toDataURL(`${APP_URL}/m/${table.qr_token}`, {
        width: 480,
        margin: 1,
        color: { dark: "#14532d", light: "#ffffff" },
      }),
    })),
  );

  return (
    <div className="theme-light bg-white text-foreground">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline">
          <Link href="/dashboard/tables">
            <ArrowLeft className="h-4 w-4" />
            {strings.common.back}
          </Link>
        </Button>
        {rows.length > 0 && <PrintButton />}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white px-6 py-14 text-center">
          <QrCodeIcon className="mx-auto h-8 w-8 text-muted-foreground" />
          <h1 className="mt-3 font-display text-xl font-semibold">
            {strings.tables.noTables}
          </h1>
          <Button asChild className="mt-4">
            <Link href="/dashboard/tables">{strings.tables.addTable}</Link>
          </Button>
        </div>
      ) : (
        <div className="mx-auto grid max-w-[190mm] grid-cols-2 gap-4">
          {rows.map((table) => (
            <div
              key={table.id}
              className="break-inside-avoid rounded-xl border border-stone-300 p-5 text-center"
              style={{ pageBreakInside: "avoid" }}
            >
              <p className="font-display text-lg font-bold leading-tight">
                {cafe.name}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Scan to view the menu and order
              </p>
              <div className="mt-3 flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={table.qr}
                  alt={`QR code for ${table.label}`}
                  width={180}
                  height={180}
                />
              </div>
              <p className="mt-2 font-display text-2xl font-bold">
                {table.label}
              </p>
              <p className="mt-1 text-[10px] text-stone-400">
                Powered by {strings.brand}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
