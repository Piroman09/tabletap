import Link from "next/link";
import { strings } from "@/lib/strings";

export function ReportTabs({
  active,
  from,
  to,
}: {
  active: "overview" | "expenses";
  from: string;
  to: string;
}) {
  const tabs = [
    { key: "overview" as const, label: strings.reports.tabs.overview },
    { key: "expenses" as const, label: strings.reports.tabs.expenses },
  ];

  return (
    <nav
      aria-label={strings.reports.title}
      className="mt-4 flex items-center gap-1 border-b"
    >
      {tabs.map((tab) => {
        const params = new URLSearchParams({
          tab: tab.key,
          from,
          to,
        });
        const isActive = tab.key === active;

        return (
          <Link
            key={tab.key}
            href={`/dashboard/reports?${params.toString()}`}
            aria-current={isActive ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
