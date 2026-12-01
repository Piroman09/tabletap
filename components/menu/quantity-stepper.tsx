"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QuantityStepper({
  quantity,
  onChange,
  disabled,
  className,
}: {
  quantity: number;
  onChange: (quantity: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-11 items-center rounded-full border bg-white",
        className,
      )}
    >
      <button
        type="button"
        className="flex h-11 w-10 items-center justify-center rounded-l-full text-primary disabled:opacity-40"
        onClick={() => onChange(quantity - 1)}
        disabled={disabled}
        aria-label="Decrease quantity"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-7 text-center text-sm font-bold tabular-nums">
        {quantity}
      </span>
      <button
        type="button"
        className="flex h-11 w-10 items-center justify-center rounded-r-full text-primary disabled:opacity-40"
        onClick={() => onChange(quantity + 1)}
        disabled={disabled || quantity >= 20}
        aria-label="Increase quantity"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
