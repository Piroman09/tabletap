"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveCafeSettings } from "@/app/(dashboard)/dashboard/settings/actions";
import { AccentField } from "@/components/dashboard/settings/accent-field";
import { LogoField } from "@/components/dashboard/settings/logo-field";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  normalizeAccentPreset,
  type AccentPreset,
} from "@/lib/branding";
import { strings } from "@/lib/strings";
import type { Cafe } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2, "Cafe name is required").max(80),
  address: z.string().trim().max(200),
  phone: z.string().trim().max(30),
  taxPercent: z
    .string()
    .trim()
    .min(1, "Enter a tax percent")
    .refine((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100;
    }, "Enter a tax percent between 0 and 100"),
  isAcceptingOrders: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

export function SettingsForm({ cafe }: { cafe: Cafe }) {
  const router = useRouter();
  const [logoUrl, setLogoUrl] = useState<string | null>(cafe.logo_url);
  const [accentPreset, setAccentPreset] = useState<AccentPreset>(
    normalizeAccentPreset(cafe.accent_preset),
  );
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: cafe.name,
      address: cafe.address ?? "",
      phone: cafe.phone ?? "",
      taxPercent: String(cafe.tax_percent),
      isAcceptingOrders: cafe.is_accepting_orders,
    },
  });

  async function onSubmit(values: FormValues) {
    setFormError(null);

    const result = await saveCafeSettings({
      name: values.name,
      address: values.address,
      phone: values.phone,
      taxPercent: Number(values.taxPercent),
      isAcceptingOrders: values.isAcceptingOrders,
      logoUrl,
      accentPreset,
    });

    if (result.error) {
      setFormError(result.error);
      return;
    }

    toast.success(strings.settings.saved);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl">
            {strings.settings.cafeProfile}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <LogoField value={logoUrl} onChange={setLogoUrl} cafeId={cafe.id} />

          <AccentField
            value={accentPreset}
            onChange={setAccentPreset}
            cafeName={cafe.name}
            logoUrl={logoUrl}
          />

          <div>
            <Label htmlFor="name">{strings.settings.name}</Label>
            <Input id="name" {...register("name")} className="mt-1.5" />
            {errors.name && (
              <p className="mt-1 text-xs text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="address">{strings.settings.address}</Label>
            <Textarea
              id="address"
              rows={2}
              {...register("address")}
              className="mt-1.5"
            />
            {errors.address && (
              <p className="mt-1 text-xs text-destructive">
                {errors.address.message}
              </p>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="phone">{strings.settings.phone}</Label>
              <Input
                id="phone"
                type="tel"
                {...register("phone")}
                className="mt-1.5"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.phone.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="taxPercent">{strings.settings.tax}</Label>
              <Input
                id="taxPercent"
                type="number"
                step="0.01"
                min={0}
                max={100}
                {...register("taxPercent")}
                className="mt-1.5"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {strings.settings.taxHint}
              </p>
              {errors.taxPercent && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.taxPercent.message}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl">
            {strings.settings.ordering}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="isAcceptingOrders">
                {strings.settings.accepting}
              </Label>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {strings.settings.acceptingHint}
              </p>
            </div>
            <Controller
              control={control}
              name="isAcceptingOrders"
              render={({ field }) => (
                <Switch
                  id="isAcceptingOrders"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
        </CardContent>
      </Card>

      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {isSubmitting ? strings.common.saving : strings.common.save}
        </Button>
      </div>
    </form>
  );
}
