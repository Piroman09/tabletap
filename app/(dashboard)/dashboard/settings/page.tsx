import type { Metadata } from "next";
import { AppearanceSettings } from "@/components/dashboard/settings/appearance-settings";
import { SettingsForm } from "@/components/dashboard/settings/settings-form";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { cafe } = await requireOwner();

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {strings.settings.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {strings.settings.subtitle}
        </p>
      </div>
      <div className="mb-6">
        <AppearanceSettings />
      </div>
      <SettingsForm cafe={cafe} />
    </div>
  );
}
