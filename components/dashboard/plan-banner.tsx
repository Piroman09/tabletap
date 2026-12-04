import { AlertTriangle, Clock } from "lucide-react";
import { formatDate } from "@/lib/format";
import { planStatus } from "@/lib/plan";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";

export function PlanBanner({
  planExpiresAt,
  supportEmail,
}: {
  planExpiresAt: string | null;
  supportEmail: string | null;
}) {
  const status = planStatus(planExpiresAt);

  if (status === "none" || status === "active") return null;

  const expired = status === "expired";
  const mailto = supportEmail
    ? `mailto:${supportEmail}?subject=${encodeURIComponent("Renew my cafe plan")}`
    : null;

  return (
    <div
      className={cn(
        "mb-5 flex flex-col gap-3 rounded-xl border px-4 py-3 print:hidden sm:flex-row sm:items-center sm:justify-between",
        expired
          ? "border-red-200 bg-red-50 text-red-950 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100"
          : "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100",
      )}
    >
      <div className="flex items-start gap-3">
        {expired ? (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        ) : (
          <Clock className="mt-0.5 h-5 w-5 shrink-0" />
        )}
        <div>
          <p className="text-sm font-semibold">
            {expired
              ? strings.plan.expiredTitle
              : strings.plan.lastDayTitle}
          </p>
          <p className="mt-0.5 text-sm opacity-80">
            {expired
              ? `${strings.plan.expiredOn} ${formatDate(planExpiresAt ?? "")}. ${strings.plan.expiredBody}`
              : strings.plan.lastDayBody}
          </p>
        </div>
      </div>
      {mailto && (
        <a
          href={mailto}
          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-current/20 bg-background/60 px-3 py-2 text-sm font-semibold transition-colors hover:bg-background"
        >
          {strings.plan.contact}
        </a>
      )}
    </div>
  );
}
