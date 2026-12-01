"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createCategory, renameCategory } from "@/app/(dashboard)/dashboard/menu/actions";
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
import { strings } from "@/lib/strings";
import type { Category } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
});

type FormValues = z.infer<typeof schema>;

export function CategoryDialog({
  category,
  trigger,
}: {
  category?: Pick<Category, "id" | "name">;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: category?.name ?? "" },
  });

  useEffect(() => {
    if (open) {
      reset({ name: category?.name ?? "" });
      setFormError(null);
    }
  }, [open, category?.name, reset]);

  async function onSubmit(values: FormValues) {
    setPending(true);
    setFormError(null);
    try {
      const result = category
        ? await renameCategory(category.id, values.name)
        : await createCategory(values.name);
      if (result.error) {
        setFormError(result.error);
        return;
      }
      toast.success(category ? "Category renamed" : "Category added");
      setOpen(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {category ? strings.menuAdmin.editCategory : strings.menuAdmin.addCategory}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category-name">
              {strings.menuAdmin.categoryName}
            </Label>
            <Input
              id="category-name"
              autoFocus
              placeholder="Coffee & Chai"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs font-medium text-destructive">
                {errors.name.message}
              </p>
            )}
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
