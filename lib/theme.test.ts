import { describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY, themeColorFor } from "./theme";

describe("themeColorFor", () => {
  it("uses the brand green for light", () => {
    expect(themeColorFor("light")).toBe("#1a5b3f");
  });

  it("uses espresso for dark", () => {
    expect(themeColorFor("dark")).toBe("#14110e");
  });

  it("falls back to the brand green for system and unknown values", () => {
    expect(themeColorFor("system")).toBe("#1a5b3f");
    expect(themeColorFor(undefined)).toBe("#1a5b3f");
  });

  it("uses the stable storage key", () => {
    expect(THEME_STORAGE_KEY).toBe("tabletap-theme");
  });
});
