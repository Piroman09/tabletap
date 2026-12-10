"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { deleteExpense } from "@/app/(dashboard)/dashboard/reports/actions";
import { ConfirmButton } from "@/components/dashboard/confirm-button";
import { ExpenseDialog } from "@/components/dashboard/reports/expense-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCurrency, formatDate } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { Expense } from "@/lib/types";

export function ExpenseList({
  expenses,
  currency,
  defaultDate,
}: {
  expenses: Expense[];
  currency: string;
  defaultDate: string;
}) {
  const router = useRouter();

  return (
    <Card>
      <div className="divide-y">
        {expenses.map((expense) => {
          const dateLabel = formatDate(expense.spent_on);
          const amountLabel = formatCurrency(expense.amount, currency);
          const deleteDescription = strings.reports.expenses.deleteBody
            .replace("{date}", dateLabel)
            .replace("{amount}", amountLabel);

          return (
            <div
              key={expense.id}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-sm font-medium">{dateLabel}</p>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                    {strings.reports.expenseCategories[expense.category]}
                  </span>
                </div>
                {expense.note && (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {expense.note}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <p className="text-sm font-semibold tabular-nums">
                  {amountLabel}
                </p>
                <div className="flex items-center gap-0.5">
                  <ExpenseDialog
                    expense={expense}
                    defaultDate={defaultDate}
                    trigger={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
                        aria-label={strings.reports.expenses.edit}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    }
                  />
                  <ConfirmButton
                    label={strings.reports.expenses.delete}
                    title={strings.reports.expenses.deleteTitle}
                    description={deleteDescription}
                    confirmLabel={strings.common.delete}
                    successMessage={strings.reports.expenses.deleted}
                    className="h-9 w-9"
                    onConfirm={async () => {
                      const result = await deleteExpense(expense.id);
                      if (!result.error) router.refresh();
                      return result;
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </ConfirmButton>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
