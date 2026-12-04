"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { strings } from "@/lib/strings";

const themeOptions = [
  { value: "light", label: strings.theme.light, icon: Sun },
  { value: "dark", label: strings.theme.dark, icon: Moon },
  { value: "system", label: strings.theme.system, icon: Monitor },
] as const;

export function ThemeSetting({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className={cn("h-10 rounded-lg bg-muted", className)} />;
  }

  return (
    <div
      role="group"
      aria-label={strings.theme.label}
      className={cn("grid grid-cols-3 gap-2", className)}
    >
      {themeOptions.map((option) => {
        const Icon = option.icon;
        const active = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setTheme(option.value)}
            aria-pressed={active}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-secondary-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
