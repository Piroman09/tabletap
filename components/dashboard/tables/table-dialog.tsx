"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createTable, renameTable } from "@/app/(dashboard)/dashboard/tables/actions";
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
import type { CafeTable } from "@/lib/types";

const schema = z.object({
  label: z.string().trim().min(1, "Table label is required").max(40),
});

type FormValues = z.infer<typeof schema>;

export function TableDialog({
  table,
  trigger,
}: {
  table?: Pick<CafeTable, "id" | "label">;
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
    defaultValues: { label: table?.label ?? "" },
  });

  useEffect(() => {
    if (open) {
      reset({ label: table?.label ?? "" });
      setFormError(null);
    }
  }, [open, table?.label, reset]);

  async function onSubmit(values: FormValues) {
    setPending(true);
    setFormError(null);
    try {
      const result = table
        ? await renameTable(table.id, values.label)
        : await createTable(values.label);

      if (result.error) {
        setFormError(result.error);
        return;
      }

      toast.success(table ? "Table renamed" : "Table added");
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
            {table ? strings.tables.editTable : strings.tables.addTable}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="table-label">{strings.tables.tableLabel}</Label>
            <Input
              id="table-label"
              autoFocus
              placeholder="T1"
              {...register("label")}
            />
            {errors.label && (
              <p className="text-xs font-medium text-destructive">
                {errors.label.message}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {strings.tables.labelHint}
            </p>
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
