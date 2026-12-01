"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FileDown,
  Loader2,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteTable,
  setTableActive,
} from "@/app/(dashboard)/dashboard/tables/actions";
import { ConfirmButton } from "@/components/dashboard/confirm-button";
import { TableDialog } from "@/components/dashboard/tables/table-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { APP_URL } from "@/lib/env";
import { strings } from "@/lib/strings";
import type { CafeTable } from "@/lib/types";

async function makeQrDataUrl(value: string, width = 512) {
  const QRCode = (await import("qrcode")).default;
  return QRCode.toDataURL(value, {
    width,
    margin: 1,
    color: { dark: "#14532d", light: "#ffffff" },
  });
}

function tableUrl(table: CafeTable) {
  return `${APP_URL}/m/${table.qr_token}`;
}

function fileSafe(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "table"
  );
}

function TableQr({ table }: { table: CafeTable }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    makeQrDataUrl(tableUrl(table), 360)
      .then((value) => {
        if (active) setSrc(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [table]);

  if (failed) {
    return (
      <div className="flex h-40 w-40 items-center justify-center rounded-xl border bg-stone-50 text-center text-xs text-muted-foreground">
        Could not generate QR
      </div>
    );
  }

  if (!src) {
    return <Skeleton className="h-40 w-40 rounded-xl" />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`QR code for ${table.label}`}
      width={160}
      height={160}
      className="h-40 w-40 rounded-lg"
    />
  );
}

function TableCard({ table }: { table: CafeTable }) {
  const router = useRouter();
  const [activePending, setActivePending] = useState(false);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    makeQrDataUrl(tableUrl(table), 800)
      .then((value) => {
        if (isActive) setSrc(value);
      })
      .catch(() => {});
    return () => {
      isActive = false;
    };
  }, [table]);

  async function toggleActive(checked: boolean) {
    setActivePending(true);
    try {
      const result = await setTableActive(table.id, checked);
      if (result.error) toast.error(result.error);
      else router.refresh();
    } finally {
      setActivePending(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-semibold">
            {table.label}
          </p>
          <Badge
            variant={table.is_active ? "success" : "secondary"}
            className="mt-1.5"
          >
            {table.is_active ? strings.tables.active : strings.tables.inactive}
          </Badge>
        </div>
        <Switch
          checked={table.is_active}
          onCheckedChange={toggleActive}
          disabled={activePending}
          aria-label={`Toggle ${table.label}`}
        />
      </CardHeader>
      <CardContent>
        <div className="flex justify-center rounded-xl border bg-white p-2">
          <TableQr table={table} />
        </div>
        <p className="mt-3 truncate text-center font-mono text-[11px] text-muted-foreground">
          /m/{table.qr_token}
        </p>
        <p className="mt-1 text-center text-xs text-muted-foreground">
          {strings.tables.scanHint}
        </p>
        <div className="mt-4 flex items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="flex-1"
            disabled={!src}
          >
            <a
              href={src ?? "#"}
              download={`${fileSafe(table.label)}-qr.png`}
              onClick={(event) => {
                if (!src) event.preventDefault();
              }}
            >
              <Download className="h-3.5 w-3.5" />
              {strings.tables.downloadQr}
            </a>
          </Button>
          <TableDialog
            table={table}
            trigger={
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                aria-label={strings.tables.editTable}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            }
          />
          <ConfirmButton
            label={`Delete ${table.label}`}
            title={strings.tables.deleteTable}
            description={strings.tables.deleteTableBody}
            confirmLabel={strings.common.delete}
            successMessage="Table deleted"
            onConfirm={() => deleteTable(table.id)}
          >
            <Trash2 className="h-4 w-4" />
          </ConfirmButton>
        </div>
      </CardContent>
    </Card>
  );
}

export function TablesManager({
  tables,
  cafeSlug,
}: {
  tables: CafeTable[];
  cafeSlug: string;
}) {
  const [downloadAllPending, setDownloadAllPending] = useState(false);

  async function downloadAll() {
    setDownloadAllPending(true);
    try {
      const [{ default: JSZip }, ...dataUrls] = await Promise.all([
        import("jszip"),
        ...tables.map(async (table) => ({
          table,
          dataUrl: await makeQrDataUrl(tableUrl(table), 800),
        })),
      ]);

      const zip = new JSZip();
      dataUrls.forEach(({ table, dataUrl }, index) => {
        const base64 = dataUrl.split(",")[1];
        const name = `${String(index + 1).padStart(2, "0")}-${fileSafe(
          table.label,
        )}.png`;
        zip.file(name, base64, { base64: true });
      });

      const blob = await zip.generateAsync({ type: "blob" });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${cafeSlug || "cafe"}-table-qr-codes.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      toast.success("QR codes downloaded");
    } catch {
      toast.error(strings.common.somethingWrong);
    } finally {
      setDownloadAllPending(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <TableDialog
          trigger={
            <Button type="button">
              <Plus className="h-4 w-4" />
              {strings.tables.addTable}
            </Button>
          }
        />
        {tables.length > 0 && (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={downloadAll}
              disabled={downloadAllPending}
            >
              {downloadAllPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              {downloadAllPending
                ? strings.tables.preparingZip
                : strings.tables.downloadAll}
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/tables/print" target="_blank">
                <Printer className="h-4 w-4" />
                {strings.tables.printAll}
              </Link>
            </Button>
          </>
        )}
      </div>

      {tables.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white px-6 py-14 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <QrCode className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-xl font-semibold">
            {strings.tables.noTables}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Add each table or counter seat. Every table gets its own printable QR
            code.
          </p>
          <TableDialog
            trigger={
              <Button type="button" className="mt-5">
                <Plus className="h-4 w-4" />
                {strings.tables.addTable}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <TableCard key={table.id} table={table} />
          ))}
        </div>
      )}
    </div>
  );
}
