"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { themeColorFor } from "@/lib/theme";

export function ThemeColor() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", themeColorFor(resolvedTheme));
    }
  }, [resolvedTheme]);

  return null;
}
