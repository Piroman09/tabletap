"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import {
  ACCENT_PRESETS,
  accentStyle,
  type AccentPreset,
} from "@/lib/branding";
import { strings } from "@/lib/strings";
import { cn } from "@/lib/utils";

export function AccentField({
  value,
  onChange,
  cafeName,
  logoUrl,
}: {
  value: AccentPreset;
  onChange: (value: AccentPreset) => void;
  cafeName: string;
  logoUrl: string | null;
}) {
  return (
    <div>
      <p className="text-sm font-medium">{strings.settings.menuAccent}</p>
      <div
        role="group"
        aria-label={strings.settings.menuAccent}
        className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3"
      >
        {ACCENT_PRESETS.map((preset) => {
          const selected = value === preset;
          return (
            <button
              key={preset}
              type="button"
              aria-pressed={selected}
              data-accent={preset}
              style={accentStyle(preset)}
              onClick={() => onChange(preset)}
              className={cn(
                "flex min-h-11 items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                selected
                  ? "border-primary bg-primary/5"
                  : "bg-card hover:bg-accent hover:text-foreground",
              )}
            >
              <span
                className="h-5 w-5 shrink-0 rounded-full bg-primary ring-1 ring-inset ring-black/10"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate">
                {strings.settings.accents[preset]}
              </span>
              {selected && (
                <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {strings.settings.menuAccentHint}
      </p>

      <div
        data-accent={value}
        style={accentStyle(value)}
        className="mt-3 rounded-xl border bg-background p-3"
      >
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {strings.settings.menuAccentPreview}
        </p>
        <div className="mt-2 flex items-center gap-2.5">
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt={strings.settings.logo}
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-full border object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-sm font-bold text-primary">
              {cafeName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold">
              {cafeName}
            </p>
            <p className="text-xs text-muted-foreground">
              {strings.settings.menuAccentPreviewTable}
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
            {strings.menu.all}
          </span>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
            {strings.menu.other}
          </span>
          <span className="ml-auto rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground">
            {strings.menu.add}
          </span>
        </div>
      </div>
    </div>
  );
}
