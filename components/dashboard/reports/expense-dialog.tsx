"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createExpense,
  updateExpense,
} from "@/app/(dashboard)/dashboard/reports/actions";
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
import { Textarea } from "@/components/ui/textarea";
import { validDateKey } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { Expense } from "@/lib/types";
import { EXPENSE_CATEGORIES } from "@/lib/validations";

const schema = z.object({
  date: z
    .string()
    .refine((value) => validDateKey(value) !== null, "Choose a valid date"),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z
    .string()
    .trim()
    .min(1, "Enter an amount")
    .refine((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed > 0 && parsed <= 10_000_000;
    }, "Enter a valid amount"),
  note: z
    .string()
    .trim()
    .max(200, "Keep the note under 200 characters"),
});

type FormValues = z.infer<typeof schema>;

function defaultsFor(
  expense: Expense | undefined,
  defaultDate: string,
): FormValues {
  return {
    date: expense?.spent_on ?? defaultDate,
    category: expense?.category ?? "ingredients",
    amount: expense ? String(expense.amount) : "",
    note: expense?.note ?? "",
  };
}

export function ExpenseDialog({
  expense,
  defaultDate,
  trigger,
}: {
  expense?: Expense;
  defaultDate: string;
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const fieldId = useId().replace(/:/g, "");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultsFor(expense, defaultDate),
  });

  useEffect(() => {
    if (open) {
      reset(defaultsFor(expense, defaultDate));
      setFormError(null);
    }
  }, [open, expense, defaultDate, reset]);

  async function onSubmit(values: FormValues) {
    setPending(true);
    setFormError(null);

    try {
      const input = {
        spentOn: values.date,
        category: values.category,
        amount: values.amount,
        note: values.note,
      };
      const result = expense
        ? await updateExpense(expense.id, input)
        : await createExpense(input);

      if (result.error) {
        setFormError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success(strings.reports.expenses.saved);
      setOpen(false);
      router.refresh();
    } catch {
      const message = strings.common.somethingWrong;
      setFormError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {expense
              ? strings.reports.expenses.edit
              : strings.reports.expenses.add}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`${fieldId}-date`}>
              {strings.reports.expenses.date}
            </Label>
            <Input
              id={`${fieldId}-date`}
              type="date"
              {...register("date")}
            />
            {errors.date && (
              <p className="text-xs font-medium text-destructive">
                {errors.date.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${fieldId}-category`}>
              {strings.reports.expenses.category}
            </Label>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id={`${fieldId}-category`}>
                    <SelectValue
                      placeholder={strings.reports.expenses.category}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {strings.reports.expenseCategories[category]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.category && (
              <p className="text-xs font-medium text-destructive">
                {errors.category.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${fieldId}-amount`}>
              {strings.reports.expenses.amount} (
              {strings.reports.expenses.amountHint})
            </Label>
            <Input
              id={`${fieldId}-amount`}
              type="number"
              inputMode="decimal"
              min="0.01"
              max="10000000"
              step="0.01"
              placeholder="0"
              {...register("amount")}
            />
            {errors.amount && (
              <p className="text-xs font-medium text-destructive">
                {errors.amount.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${fieldId}-note`}>
              {strings.reports.expenses.note}
            </Label>
            <Textarea
              id={`${fieldId}-note`}
              rows={3}
              placeholder={strings.reports.expenses.noteHint}
              {...register("note")}
            />
            {errors.note && (
              <p className="text-xs font-medium text-destructive">
                {errors.note.message}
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
              {pending ? strings.common.saving : strings.reports.expenses.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
