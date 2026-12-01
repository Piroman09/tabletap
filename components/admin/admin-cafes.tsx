"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Power, Save } from "lucide-react";
import { toast } from "sonner";
import { setCafeActive, setCafePlanExpiry } from "@/app/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, istDateKey } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { AdminCafeRow } from "@/lib/types";

export function AdminCafes({ cafes }: { cafes: AdminCafeRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expiry, setExpiry] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const cafe of cafes) {
      initial[cafe.id] = cafe.planExpiresAt
        ? istDateKey(new Date(cafe.planExpiresAt))
        : "";
    }
    return initial;
  });

  async function toggleActive(cafe: AdminCafeRow) {
    setBusyId(cafe.id);
    try {
      const result = await setCafeActive(cafe.id, !cafe.isActive);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(strings.admin.updated);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function saveExpiry(cafe: AdminCafeRow) {
    setBusyId(cafe.id);
    try {
      const result = await setCafePlanExpiry(
        cafe.id,
        expiry[cafe.id] || null,
      );
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(strings.admin.updated);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (cafes.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-dashed bg-white px-6 py-14 text-center">
        <p className="font-display text-xl font-semibold">
          {strings.admin.noCafes}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 overflow-hidden rounded-xl border bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="border-b bg-stone-50 text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">
                {strings.admin.cafe}
              </th>
              <th className="px-4 py-3 font-semibold">
                {strings.admin.owner}
              </th>
              <th className="px-4 py-3 font-semibold">
                {strings.admin.created}
              </th>
              <th className="px-4 py-3 font-semibold">
                {strings.admin.orders30}
              </th>
              <th className="px-4 py-3 font-semibold">
                {strings.admin.status}
              </th>
              <th className="px-4 py-3 font-semibold">
                {strings.admin.expiry}
              </th>
              <th className="px-4 py-3 font-semibold">
                {strings.admin.actions}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {cafes.map((cafe) => (
              <tr key={cafe.id} className="align-middle">
                <td className="px-4 py-4">
                  <p className="font-medium">{cafe.name}</p>
                </td>
                <td className="px-4 py-4 text-muted-foreground">
                  {cafe.ownerEmail ?? "—"}
                </td>
                <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                  {formatDate(cafe.createdAt)}
                </td>
                <td className="px-4 py-4 tabular-nums">{cafe.orders30}</td>
                <td className="px-4 py-4">
                  <Badge variant={cafe.isActive ? "success" : "secondary"}>
                    {cafe.isActive
                      ? strings.admin.active
                      : strings.admin.inactive}
                  </Badge>
                </td>
                <td className="px-4 py-4">
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="date"
                      value={expiry[cafe.id] ?? ""}
                      onChange={(event) =>
                        setExpiry((prev) => ({
                          ...prev,
                          [cafe.id]: event.target.value,
                        }))
                      }
                      className="h-9 w-36 text-xs"
                      aria-label={`${strings.admin.expiry} ${cafe.name}`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 shrink-0"
                      disabled={busyId === cafe.id}
                      onClick={() => void saveExpiry(cafe)}
                      aria-label={strings.admin.saveExpiry}
                    >
                      {busyId === cafe.id ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Save />
                      )}
                    </Button>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <Button
                    type="button"
                    variant={cafe.isActive ? "outline" : "default"}
                    size="sm"
                    disabled={busyId === cafe.id}
                    onClick={() => void toggleActive(cafe)}
                  >
                    {busyId === cafe.id ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Power />
                    )}
                    {cafe.isActive
                      ? strings.admin.deactivate
                      : strings.admin.activate}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
