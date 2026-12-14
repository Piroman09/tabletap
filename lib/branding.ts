import type { CSSProperties } from "react";

export const ACCENT_PRESETS = [
  "forest",
  "terracotta",
  "ocean",
  "plum",
  "amber",
  "ink",
] as const;

export type AccentPreset = (typeof ACCENT_PRESETS)[number];

export const DEFAULT_ACCENT_PRESET: AccentPreset = "forest";

export type AccentPalette = {
  light: { primary: string; primaryForeground: string };
  dark: { primary: string; primaryForeground: string };
};

export const ACCENT_PALETTES: Record<AccentPreset, AccentPalette> = {
  forest: {
    light: { primary: "155 55% 23%", primaryForeground: "0 0% 100%" },
    dark: { primary: "155 45% 55%", primaryForeground: "160 20% 8%" },
  },
  terracotta: {
    light: { primary: "14 65% 36%", primaryForeground: "0 0% 100%" },
    dark: { primary: "16 75% 62%", primaryForeground: "24 10% 7%" },
  },
  ocean: {
    light: { primary: "205 70% 30%", primaryForeground: "0 0% 100%" },
    dark: { primary: "200 70% 62%", primaryForeground: "24 10% 7%" },
  },
  plum: {
    light: { primary: "285 45% 35%", primaryForeground: "0 0% 100%" },
    dark: { primary: "285 55% 68%", primaryForeground: "24 10% 7%" },
  },
  amber: {
    light: { primary: "38 80% 28%", primaryForeground: "0 0% 100%" },
    dark: { primary: "42 90% 60%", primaryForeground: "24 10% 7%" },
  },
  ink: {
    light: { primary: "220 10% 20%", primaryForeground: "0 0% 100%" },
    dark: { primary: "220 8% 70%", primaryForeground: "24 10% 7%" },
  },
};

export function isAccentPreset(value: unknown): value is AccentPreset {
  return (
    typeof value === "string" &&
    (ACCENT_PRESETS as readonly string[]).includes(value)
  );
}

export function normalizeAccentPreset(
  value: string | null | undefined,
): AccentPreset {
  return isAccentPreset(value) ? value : DEFAULT_ACCENT_PRESET;
}

export function accentStyle(accent: AccentPreset): CSSProperties {
  const palette = ACCENT_PALETTES[accent];

  return {
    "--accent-primary-light": palette.light.primary,
    "--accent-primary-foreground-light": palette.light.primaryForeground,
    "--accent-primary-dark": palette.dark.primary,
    "--accent-primary-foreground-dark": palette.dark.primaryForeground,
  } as CSSProperties;
}
