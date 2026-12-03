export const THEME_STORAGE_KEY = "tabletap-theme";

export const THEME_COLORS = {
  light: "#1a5b3f",
  dark: "#14110e",
} as const;

export function themeColorFor(
  theme: string | null | undefined,
): string {
  return theme === "dark" ? THEME_COLORS.dark : THEME_COLORS.light;
}
