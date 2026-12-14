import { describe, expect, it } from "vitest";
import {
  ACCENT_PALETTES,
  ACCENT_PRESETS,
  DEFAULT_ACCENT_PRESET,
  accentStyle,
  isAccentPreset,
  normalizeAccentPreset,
} from "./branding";

function parseHsl(value: string): [number, number, number] {
  const match = value.match(
    /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/,
  );
  if (!match) throw new Error(`Invalid HSL value: ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function hslToRgb(hsl: [number, number, number]) {
  const [h, s, l] = [hsl[0], hsl[1] / 100, hsl[2] / 100];
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return rgb.map((value) =>
    Math.round((value + m) * 255),
  ) as [number, number, number];
}

function luminance(hsl: string) {
  const channels = hslToRgb(parseHsl(hsl)).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string) {
  const first = luminance(a);
  const second = luminance(b);
  return (
    (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
  );
}

describe("accent presets", () => {
  it("keeps the curated order and default", () => {
    expect(ACCENT_PRESETS).toEqual([
      "forest",
      "terracotta",
      "ocean",
      "plum",
      "amber",
      "ink",
    ]);
    expect(DEFAULT_ACCENT_PRESET).toBe("forest");
  });

  it("normalizes known values and falls back for unknown values", () => {
    for (const preset of ACCENT_PRESETS) {
      expect(normalizeAccentPreset(preset)).toBe(preset);
    }
    expect(normalizeAccentPreset(null)).toBe("forest");
    expect(normalizeAccentPreset(undefined)).toBe("forest");
    expect(normalizeAccentPreset("rose")).toBe("forest");
    expect(normalizeAccentPreset("")).toBe("forest");
  });

  it("recognizes only preset values", () => {
    expect(isAccentPreset("ocean")).toBe(true);
    expect(isAccentPreset("rose")).toBe(false);
    expect(isAccentPreset(null)).toBe(false);
  });

  it("returns the CSS variables used by guest roots and swatches", () => {
    expect(accentStyle("forest")).toMatchObject({
      "--accent-primary-light": "155 55% 23%",
      "--accent-primary-foreground-light": "0 0% 100%",
      "--accent-primary-dark": "155 45% 55%",
      "--accent-primary-foreground-dark": "160 20% 8%",
    });
  });

  it("keeps every preset readable in light and dark", () => {
    for (const preset of ACCENT_PRESETS) {
      const palette = ACCENT_PALETTES[preset];
      expect(
        contrast(palette.light.primary, palette.light.primaryForeground),
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette.light.primary, "0 0% 100%")).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrast(palette.dark.primary, palette.dark.primaryForeground),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(palette.dark.primary, "24 10% 7%"),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
