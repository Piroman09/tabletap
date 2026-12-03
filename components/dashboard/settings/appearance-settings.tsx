"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ThemeSetting } from "@/components/theme/theme-setting";
import { strings } from "@/lib/strings";

export function AppearanceSettings() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{strings.settings.appearance}</CardTitle>
        <CardDescription>{strings.settings.appearanceHint}</CardDescription>
      </CardHeader>
      <CardContent>
        <ThemeSetting />
        <p className="mt-2 text-xs text-muted-foreground">
          {strings.theme.hint}
        </p>
      </CardContent>
    </Card>
  );
}
