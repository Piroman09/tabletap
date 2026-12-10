"use client";

import { Plus, Receipt } from "lucide-react";
import { ExpenseDialog } from "@/components/dashboard/reports/expense-dialog";
import { ExpenseList } from "@/components/dashboard/reports/expense-list";
import { Button } from "@/components/ui/button";
import { strings } from "@/lib/strings";
import type { Expense } from "@/lib/types";

export function ExpenseManager({
  expenses,
  currency,
  defaultDate,
  capped,
}: {
  expenses: Expense[];
  currency: string;
  defaultDate: string;
  capped: boolean;
}) {
  return (
    <section>
      <h2 className="font-display text-xl font-semibold tracking-tight">
        {strings.reports.expenses.listTitle}
      </h2>

      {expenses.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Receipt className="h-6 w-6" />
          </span>
          <h3 className="mt-4 font-display text-xl font-semibold">
            {strings.reports.expenses.emptyTitle}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {strings.reports.expenses.emptyBody}
          </p>
          <ExpenseDialog
            defaultDate={defaultDate}
            trigger={
              <Button type="button" className="mt-5">
                <Plus className="h-4 w-4" />
                {strings.reports.expenses.add}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-3">
          <ExpenseList
            expenses={expenses}
            currency={currency}
            defaultDate={defaultDate}
          />
        </div>
      )}

      {capped && (
        <p className="mt-3 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {strings.reports.expenses.capNote}
        </p>
      )}
    </section>
  );
}
