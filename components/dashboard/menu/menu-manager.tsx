"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteCategory,
  deleteMenuItem,
  moveCategory,
  moveMenuItem,
  setCategoryVisibility,
  setItemAvailability,
} from "@/app/(dashboard)/dashboard/menu/actions";
import { ConfirmButton } from "@/components/dashboard/confirm-button";
import { CategoryDialog } from "@/components/dashboard/menu/category-dialog";
import { ItemDialog } from "@/components/dashboard/menu/item-dialog";
import { VegMark } from "@/components/menu/veg-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { strings } from "@/lib/strings";
import { formatCurrency } from "@/lib/format";
import type { Category, MenuItem } from "@/lib/types";

function ItemRow({
  item,
  cafeId,
  categories,
  isFirst,
  isLast,
}: {
  item: MenuItem;
  cafeId: string;
  categories: Category[];
  isFirst: boolean;
  isLast: boolean;
}) {
  const router = useRouter();
  const [availablePending, setAvailablePending] = useState(false);
  const [movePending, setMovePending] = useState(false);

  async function toggleAvailability(checked: boolean) {
    setAvailablePending(true);
    try {
      const result = await setItemAvailability(item.id, checked);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    } finally {
      setAvailablePending(false);
    }
  }

  async function move(direction: "up" | "down") {
    setMovePending(true);
    try {
      const result = await moveMenuItem(item.id, direction);
      if (result.error) toast.error(result.error);
      else router.refresh();
    } finally {
      setMovePending(false);
    }
  }

  return (
    <div className="py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
            {item.image_url ? (
              <Image
                src={item.image_url}
                alt={item.name}
                width={56}
                height={56}
                className="h-14 w-14 object-cover"
              />
            ) : (
              <UtensilsCrossed className="h-5 w-5 text-muted-foreground/50" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <VegMark isVeg={item.is_veg} size={13} />
              <p className="font-medium leading-snug">{item.name}</p>
              {!item.is_available && (
                <Badge variant="warning">{strings.menu.outOfStock}</Badge>
              )}
            </div>
            {item.description && (
              <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                {item.description}
              </p>
            )}
            <p className="mt-1 text-sm font-semibold">
              {formatCurrency(item.price)}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1 sm:justify-end">
          <div className="mr-2 flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {item.is_available
                ? strings.menuAdmin.available
                : strings.menu.outOfStock}
            </span>
            <Switch
              checked={item.is_available}
              onCheckedChange={toggleAvailability}
              disabled={availablePending}
              aria-label={`Toggle availability for ${item.name}`}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => move("up")}
            disabled={isFirst || movePending}
            aria-label={`Move ${item.name} up`}
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => move("down")}
            disabled={isLast || movePending}
            aria-label={`Move ${item.name} down`}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
          <ItemDialog
            item={item}
            categories={categories}
            cafeId={cafeId}
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                aria-label={`Edit ${item.name}`}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            }
          />
          <ConfirmButton
            label={`Delete ${item.name}`}
            title={strings.menuAdmin.deleteItem}
            description={strings.menuAdmin.deleteItemBody}
            confirmLabel={strings.common.delete}
            successMessage="Item deleted"
            onConfirm={() => deleteMenuItem(item.id)}
          >
            <Trash2 className="h-4 w-4" />
          </ConfirmButton>
        </div>
      </div>
    </div>
  );
}

export function MenuManager({
  categories,
  items,
  cafeId,
}: {
  categories: Category[];
  items: MenuItem[];
  cafeId: string;
}) {
  const router = useRouter();
  const [visibilityPending, setVisibilityPending] = useState<string | null>(null);
  const [movePending, setMovePending] = useState<string | null>(null);

  const uncategorised = items.filter((item) => !item.category_id);
  const hasAnything = categories.length > 0 || items.length > 0;

  async function toggleCategory(category: Category) {
    setVisibilityPending(category.id);
    try {
      const result = await setCategoryVisibility(category.id, !category.is_visible);
      if (result.error) toast.error(result.error);
      else router.refresh();
    } finally {
      setVisibilityPending(null);
    }
  }

  async function move(category: Category, direction: "up" | "down") {
    setMovePending(category.id);
    try {
      const result = await moveCategory(category.id, direction);
      if (result.error) toast.error(result.error);
      else router.refresh();
    } finally {
      setMovePending(null);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <CategoryDialog
          trigger={
            <Button type="button" variant="outline">
              <Plus className="h-4 w-4" />
              {strings.menuAdmin.addCategory}
            </Button>
          }
        />
        <ItemDialog
          categories={categories}
          cafeId={cafeId}
          trigger={
            <Button type="button">
              <Plus className="h-4 w-4" />
              {strings.menuAdmin.addItem}
            </Button>
          }
        />
      </div>

      {!hasAnything ? (
        <div className="rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UtensilsCrossed className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-xl font-semibold">
            {strings.menuAdmin.noItems}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Start with a category like Coffee, Snacks or Desserts, then add your
            dishes and prices.
          </p>
          <CategoryDialog
            trigger={
              <Button type="button" className="mt-5">
                <Plus className="h-4 w-4" />
                {strings.menuAdmin.addCategory}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-5">
          {categories.map((category, index) => {
            const categoryItems = items.filter(
              (item) => item.category_id === category.id,
            );

            return (
              <section
                key={category.id}
                className="overflow-hidden rounded-xl border bg-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/50 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="truncate font-display text-lg font-semibold">
                      {category.name}
                    </h2>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                      {categoryItems.length}
                    </span>
                    {!category.is_visible && (
                      <Badge variant="secondary">Hidden</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => move(category, "up")}
                      disabled={index === 0 || movePending === category.id}
                      aria-label={`Move ${category.name} up`}
                    >
                      <ChevronUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => move(category, "down")}
                      disabled={
                        index === categories.length - 1 ||
                        movePending === category.id
                      }
                      aria-label={`Move ${category.name} down`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => toggleCategory(category)}
                      disabled={visibilityPending === category.id}
                      aria-label={
                        category.is_visible
                          ? `${strings.menuAdmin.hide} ${category.name}`
                          : `${strings.menuAdmin.show} ${category.name}`
                      }
                    >
                      {category.is_visible ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </Button>
                    <CategoryDialog
                      category={category}
                      trigger={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Rename ${category.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    />
                    <ConfirmButton
                      label={`Delete ${category.name}`}
                      title={strings.menuAdmin.deleteCategory}
                      description={strings.menuAdmin.deleteCategoryBody}
                      confirmLabel={strings.common.delete}
                      successMessage="Category deleted"
                      onConfirm={() => deleteCategory(category.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </ConfirmButton>
                  </div>
                </div>

                <div className="divide-y px-4">
                  {categoryItems.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 py-5">
                      <p className="text-sm text-muted-foreground">
                        {strings.menuAdmin.noItemsInCategory}
                      </p>
                      <ItemDialog
                        categories={categories}
                        cafeId={cafeId}
                        defaultCategoryId={category.id}
                        trigger={
                          <Button type="button" variant="outline" size="sm">
                            <Plus className="h-3.5 w-3.5" />
                            {strings.menuAdmin.addItem}
                          </Button>
                        }
                      />
                    </div>
                  ) : (
                    categoryItems.map((item, itemIndex) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        cafeId={cafeId}
                        categories={categories}
                        isFirst={itemIndex === 0}
                        isLast={itemIndex === categoryItems.length - 1}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}

          {uncategorised.length > 0 && (
            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="border-b bg-muted/50 px-4 py-3">
                <h2 className="font-display text-lg font-semibold">
                  {strings.menuAdmin.uncategorised}
                </h2>
              </div>
              <div className="divide-y px-4">
                {uncategorised.map((item, itemIndex) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    cafeId={cafeId}
                    categories={categories}
                    isFirst={itemIndex === 0}
                    isLast={itemIndex === uncategorised.length - 1}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
