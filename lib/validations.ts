import { z } from "zod";
import { ACCENT_PRESETS } from "./branding";
import { roundMoney, validDateKey } from "./format";
import { STAFF_ROLES } from "./permissions";
import type { ExpenseCategory } from "./types";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email")
  .max(160);

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: emailSchema,
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Password is too long"),
  cafeName: z.string().trim().min(2, "Enter your cafe name").max(80),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Password is too long"),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
});

export const menuItemInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().max(400).optional().default(""),
  price: z.coerce
    .number({ message: "Enter a valid price" })
    .min(0, "Price cannot be negative")
    .max(999999, "Price is too high"),
  categoryId: z.string().uuid().nullable().optional(),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  imageUrl: z.string().url().nullable().optional(),
});

export const tableInputSchema = z.object({
  label: z.string().trim().min(1, "Table label is required").max(40),
});

export const settingsInputSchema = z.object({
  name: z.string().trim().min(2, "Cafe name is required").max(80),
  address: z.string().trim().max(200).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
  taxPercent: z.coerce
    .number({ message: "Enter a valid tax percent" })
    .min(0, "Tax cannot be negative")
    .max(100, "Tax cannot exceed 100"),
  isAcceptingOrders: z.boolean(),
  logoUrl: z.string().url().nullable().optional(),
  accentPreset: z.enum(ACCENT_PRESETS),
});

export const staffRoleSchema = z.enum(STAFF_ROLES);

export const staffInviteSchema = z.object({
  email: emailSchema,
  role: staffRoleSchema.default("staff"),
});

export const staffRoleUpdateSchema = z.object({
  id: z.string().uuid(),
  role: staffRoleSchema,
});

const orderItemSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20),
});

export const createOrderSchema = z.object({
  qrToken: z.string().trim().min(6).max(64),
  items: z
    .array(orderItemSchema)
    .min(1, "Add at least one item")
    .max(50, "Too many items in one order")
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      for (const item of items) {
        if (seen.has(item.menuItemId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Duplicate item in cart",
          });
          return;
        }
        seen.add(item.menuItemId);
      }
    }),
  customerName: z.string().trim().max(50).optional(),
  customerNote: z.string().trim().max(200).optional(),
});

export const serviceRequestSchema = z.object({
  type: z.enum(["waiter", "bill"]),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const EXPENSE_CATEGORIES = [
  "ingredients",
  "supplies",
  "salaries",
  "rent",
  "utilities",
  "marketing",
  "other",
] as const satisfies readonly ExpenseCategory[];

export const expenseInputSchema = z.object({
  spentOn: z.string().refine(
    (value) => validDateKey(value) !== null,
    "Choose a valid date",
  ),
  category: z.enum(EXPENSE_CATEGORIES, { message: "Choose a category" }),
  amount: z.coerce
    .number({ message: "Enter a valid amount" })
    .positive("Enter an amount above zero")
    .max(10_000_000, "Amount is too high")
    .transform(roundMoney),
  note: z
    .string()
    .trim()
    .max(200, "Keep the note under 200 characters")
    .optional()
    .default("")
    .transform((value) => value || null),
});

export type ExpenseInput = z.infer<typeof expenseInputSchema>;
