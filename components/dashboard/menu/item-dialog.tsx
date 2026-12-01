"use client";

import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveMenuItem } from "@/app/(dashboard)/dashboard/menu/actions";
import { ImageField } from "@/components/dashboard/menu/image-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { strings } from "@/lib/strings";
import type { Category, MenuItem } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().max(400),
  price: z
    .string()
    .trim()
    .min(1, "Enter a price")
    .refine((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 0 && parsed <= 999999;
    }, "Enter a valid price"),
  categoryId: z.string(),
  isVeg: z.boolean(),
  isAvailable: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

export function ItemDialog({
  item,
  categories,
  cafeId,
  trigger,
  defaultCategoryId,
}: {
  item?: MenuItem;
  categories: Category[];
  cafeId: string;
  trigger: React.ReactNode;
  defaultCategoryId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(item?.image_url ?? null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? "",
      description: item?.description ?? "",
      price: item ? String(item.price) : "",
      categoryId: item?.category_id ?? defaultCategoryId ?? "none",
      isVeg: item?.is_veg ?? true,
      isAvailable: item?.is_available ?? true,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: item?.name ?? "",
        description: item?.description ?? "",
        price: item ? String(item.price) : "",
        categoryId: item?.category_id ?? defaultCategoryId ?? "none",
        isVeg: item?.is_veg ?? true,
        isAvailable: item?.is_available ?? true,
      });
      setImageUrl(item?.image_url ?? null);
      setFormError(null);
    }
  }, [open, item, defaultCategoryId, reset]);

  async function onSubmit(values: FormValues) {
    setPending(true);
    setFormError(null);
    try {
      const result = await saveMenuItem({
        id: item?.id,
        name: values.name,
        description: values.description,
        price: Number(values.price),
        categoryId: values.categoryId === "none" ? null : values.categoryId,
        isVeg: values.isVeg,
        isAvailable: values.isAvailable,
        imageUrl,
      });

      if (result.error) {
        setFormError(result.error);
        return;
      }

      toast.success(item ? "Item updated" : "Item added");
      setOpen(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {item ? strings.menuAdmin.editItem : strings.menuAdmin.addItem}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <ImageField value={imageUrl} onChange={setImageUrl} cafeId={cafeId} />

          <div className="space-y-2">
            <Label htmlFor="item-name">{strings.menuAdmin.itemName}</Label>
            <Input
              id="item-name"
              placeholder="Masala Chai"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs font-medium text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="item-description">
              {strings.menuAdmin.description}{" "}
              <span className="font-normal text-muted-foreground">
                ({strings.common.optional})
              </span>
            </Label>
            <Textarea
              id="item-description"
              placeholder="Slow-brewed chai with ginger and cardamom."
              rows={2}
              {...register("description")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="item-price">{strings.menuAdmin.price}</Label>
              <Input
                id="item-price"
                inputMode="decimal"
                type="number"
                min="0"
                step="0.01"
                placeholder="120"
                {...register("price")}
              />
              {errors.price && (
                <p className="text-xs font-medium text-destructive">
                  {errors.price.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>{strings.menuAdmin.category}</Label>
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder={strings.menuAdmin.category} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        {strings.menuAdmin.uncategorised}
                      </SelectItem>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-lg border p-3">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="item-veg" className="font-normal">
                {strings.menuAdmin.veg}
              </Label>
              <Controller
                control={control}
                name="isVeg"
                render={({ field }) => (
                  <Switch
                    id="item-veg"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="item-available" className="font-normal">
                {strings.menuAdmin.available}
              </Label>
              <Controller
                control={control}
                name="isAvailable"
                render={({ field }) => (
                  <Switch
                    id="item-available"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>

          {formError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              {strings.common.cancel}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {pending ? strings.common.saving : strings.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
