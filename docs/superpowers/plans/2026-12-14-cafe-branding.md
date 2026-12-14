# Cafe Branding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an owner choose one accessible cafe accent preset and apply it to the public menu, cart, table bill, and order tracking while leaving staff, admin, print, and TableTap branding unchanged.

**Architecture:** One additive `cafes.accent_preset` column stores a fixed preset. A small `lib/branding.ts` module owns the preset list, palette values, normaliser, and CSS-variable helper. Guest roots receive `data-accent` plus inline custom properties; `globals.css` maps those to `--primary`, `--primary-foreground`, and `--ring`. The existing owner Settings form saves the preset and shows a live preview using the current logo.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, Supabase Postgres/RLS, Tailwind CSS, zod, Vitest, Playwright scratch checks.

**Spec:** `docs/superpowers/specs/2026-12-14-cafe-branding-design.md`

## Global Constraints

- Work in the existing checkout at `D:\opencode\cafe-qr-menu`, not a worktree.
- Create and use `feat/cafe-branding`; do not merge to `master` until the whole-branch review is clean.
- Add exactly one migration: `supabase/migrations/006_cafe_accent.sql`. Do not edit migrations `001`–`005`.
- Six presets only, in this order: `forest`, `terracotta`, `ocean`, `plum`, `amber`, `ink`. `forest` is the default and must look identical to the current palette.
- Apply the accent to guest pages only: `/m/[qrToken]`, `/m/[qrToken]/cart`, `/m/[qrToken]/bill`, and `/order/[publicToken]`.
- Do not tint the dashboard, `/admin`, QR print output, status badges, veg/non-veg marks, or the TableTap `--brand`/`--brand-foreground` tokens.
- Preserve existing ordering, table sessions, bills, reports, plan expiry, staff roles, admin, print, and light/dark behavior.
- Baseline is 51 passing Vitest tests. Every task ends with its focused verification and the gates named in that task.
- Use `npx supabase db push --remote --yes` for migrations. The local Supabase stack is unavailable; `supabase migration list --linked` may fail with CLI password auth and is not a gate.
- Verify remote schema with `npx supabase db query --remote --yes "<SQL>"`; use `npx supabase db lint --remote`.
- Demo Cafe ID is `22222222-2222-2222-8222-222222222222`; demo owner ID is `11111111-1111-1111-8111-111111111111`; table tokens are `demotable001`-`demotable004`. Do not delete `SRH` or `HEADD`, or their data.
- Browser-test orders, sessions, and requests must be removed. Restore Demo Cafe to 0 orders/sessions/requests/expenses, `accent_preset = 'forest'`, `is_accepting_orders = true`, and `plan_expires_at = null`.
- Do not commit scratch scripts or credentials under `.superpowers/`.
- Do not run `git clean -fdx`; `.superpowers` is ignored scratch and must survive.
- Stop the dev server before running `npm run build`.
- No git remote is configured; merge locally and do not push.

## Review Focus

1. **Accent contrast and dark mode:** every preset's primary/foreground pair must remain readable in light and dark, and `forest` must look unchanged. Unit contrast test lives in Task 1; browser checks in Task 4 and Task 6.
2. **Owner-only persistence:** only the owner can save or change the accent; manager, staff, kitchen, and anonymous users must not. Database grant check lives in Task 2; Settings/browser check in Task 3.
3. **Guest-scope containment:** dashboard, `/admin`, QR print, status colours, and the TableTap logo must not inherit the cafe accent. Browser checks in Task 4 and Task 6.
4. **Data consistency and fallback:** menu, cart, bill, and tracking must all use the saved preset; tracking polling must keep it; unknown values must fall back to `forest`. Unit tests in Task 1; API/browser checks in Task 4.
5. **Logo and layout regressions:** the existing logo must still render, the settings preview must follow logo changes, the new cart logo must not overflow on mobile, and the owner form must still save. Browser checks in Tasks 3, 4, and 6.

---

## File Structure

Create:

- `lib/branding.ts` — preset list, palette, normaliser, CSS-variable helper.
- `lib/branding.test.ts` — preset, fallback, style, and contrast tests.
- `supabase/migrations/006_cafe_accent.sql` — accent column, constraint, grants.
- `components/dashboard/settings/accent-field.tsx` — preset buttons and live guest preview.

Modify:

- `lib/types.ts` — `Cafe`, `PublicMenuData`, and `PublicOrder` accent fields.
- `lib/validations.ts` — settings schema accepts only known presets.
- `lib/validations.test.ts` — settings schema coverage.
- `app/(dashboard)/dashboard/settings/actions.ts` — save `accent_preset`.
- `components/dashboard/settings/settings-form.tsx` — accent state and control.
- `lib/strings.ts` — settings branding copy.
- `app/globals.css` — map accent variables to action tokens.
- `lib/menu.ts` — load the public menu preset.
- `lib/orders.ts` — load the public order preset.
- `components/menu/menu-client.tsx` — guest accent root.
- `components/cart/cart-client.tsx` — guest accent root and header logo.
- `components/table/table-bill.tsx` — guest accent root.
- `app/m/[qrToken]/bill/page.tsx` — pass the menu preset.
- `components/orders/order-tracker.tsx` — guest accent root.
- `README.md` — feature, migration, branding, security, manual checks.

Do not change `components/dashboard/dashboard-shell.tsx`, `app/admin/**`,
`app/(dashboard)/dashboard/tables/print/page.tsx`, the theme provider, or the
existing logo upload action.

---

## Setup

- [ ] **Step 1: Confirm the starting point**

Run:

```powershell
git status --short
git log --oneline -3
```

Expected: HEAD is `4ae41f6 docs: document staff roles`; the only change is the approved spec and this plan. Do not proceed if unrelated work is modified.

- [ ] **Step 2: Create the feature branch**

```powershell
git switch -c feat/cafe-branding
```

If the branch already exists, switch to it and confirm it is based on `4ae41f6`.

- [ ] **Step 3: Create the scratch ledger**

Create `.superpowers/sdd/2026-12-14-cafe-branding/progress.md` with a one-line
heading. This directory is ignored; do not commit it.

- [ ] **Step 4: Commit the approved spec and plan**

```powershell
git add docs/superpowers/specs/2026-12-14-cafe-branding-design.md docs/superpowers/plans/2026-12-14-cafe-branding.md
git commit -m "docs: add cafe branding design and plan"
```

Expected: one docs commit containing only the spec and plan.

---

## Task 1: Preset Model, Palette, and Validation

**Files:**

- Create: `lib/branding.ts`
- Create: `lib/branding.test.ts`
- Modify: `lib/types.ts`
- Modify: `lib/validations.ts`
- Modify: `lib/validations.test.ts`

### Interfaces

`lib/branding.ts` exports:

```ts
export const ACCENT_PRESETS = [
  "forest",
  "terracotta",
  "ocean",
  "plum",
  "amber",
  "ink",
] as const;

export type AccentPreset = (typeof ACCENT_PRESETS)[number];
export const DEFAULT_ACCENT_PRESET: AccentPreset = "forest";

export type AccentPalette = {
  light: { primary: string; primaryForeground: string };
  dark: { primary: string; primaryForeground: string };
};

export const ACCENT_PALETTES: Record<AccentPreset, AccentPalette>;

export function isAccentPreset(value: unknown): value is AccentPreset;
export function normalizeAccentPreset(
  value: string | null | undefined,
): AccentPreset;
export function accentStyle(accent: AccentPreset): CSSProperties;
```

`lib/types.ts` gains:

```ts
import type { AccentPreset } from "./branding";

// Cafe
accent_preset: AccentPreset;

// PublicMenuData["cafe"] Pick includes:
"accent_preset"

// PublicOrder["cafe"] adds:
accentPreset: AccentPreset;
```

`lib/validations.ts` adds:

```ts
export const settingsInputSchema = z.object({
  // existing fields...
  accentPreset: z.enum(ACCENT_PRESETS),
});
```

### Steps

- [ ] **Step 1: Write the failing branding tests**

Create `lib/branding.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  ACCENT_PALETTES,
  ACCENT_PRESETS,
  DEFAULT_ACCENT_PRESET,
  accentStyle,
  isAccentPreset,
  normalizeAccentPreset,
} from "./branding";

function parseHsl(value: string): [number, number, number] {
  const match = value.match(
    /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/,
  );
  if (!match) throw new Error(`Invalid HSL value: ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function hslToRgb(hsl: [number, number, number]) {
  const [h, s, l] = [hsl[0], hsl[1] / 100, hsl[2] / 100];
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return rgb.map((value) =>
    Math.round((value + m) * 255),
  ) as [number, number, number];
}

function luminance(hsl: string) {
  const channels = hslToRgb(parseHsl(hsl)).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string) {
  const first = luminance(a);
  const second = luminance(b);
  return (
    (Math.max(first, second) + 0.05) /
    (Math.min(first, second) + 0.05)
  );
}

describe("accent presets", () => {
  it("keeps the curated order and default", () => {
    expect(ACCENT_PRESETS).toEqual([
      "forest",
      "terracotta",
      "ocean",
      "plum",
      "amber",
      "ink",
    ]);
    expect(DEFAULT_ACCENT_PRESET).toBe("forest");
  });

  it("normalizes known values and falls back for unknown values", () => {
    for (const preset of ACCENT_PRESETS) {
      expect(normalizeAccentPreset(preset)).toBe(preset);
    }
    expect(normalizeAccentPreset(null)).toBe("forest");
    expect(normalizeAccentPreset(undefined)).toBe("forest");
    expect(normalizeAccentPreset("rose")).toBe("forest");
    expect(normalizeAccentPreset("")).toBe("forest");
  });

  it("recognizes only preset values", () => {
    expect(isAccentPreset("ocean")).toBe(true);
    expect(isAccentPreset("rose")).toBe(false);
    expect(isAccentPreset(null)).toBe(false);
  });

  it("returns the CSS variables used by guest roots and swatches", () => {
    expect(accentStyle("forest")).toMatchObject({
      "--accent-primary-light": "155 55% 23%",
      "--accent-primary-foreground-light": "0 0% 100%",
      "--accent-primary-dark": "155 45% 55%",
      "--accent-primary-foreground-dark": "160 20% 8%",
    });
  });

  it("keeps every preset readable in light and dark", () => {
    for (const preset of ACCENT_PRESETS) {
      const palette = ACCENT_PALETTES[preset];
      expect(
        contrast(palette.light.primary, palette.light.primaryForeground),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(palette.light.primary, "0 0% 100%"),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(palette.dark.primary, palette.dark.primaryForeground),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(palette.dark.primary, "24 10% 7%"),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
```

- [ ] **Step 2: Add failing settings-schema tests**

In `lib/validations.test.ts`, import `settingsInputSchema` and add:

```ts
describe("settings accent schema", () => {
  const validSettings = {
    name: "Demo Cafe",
    address: "",
    phone: "",
    taxPercent: "5",
    isAcceptingOrders: true,
    logoUrl: null,
    accentPreset: "forest",
  };

  it("accepts every accent preset", () => {
    for (const accentPreset of [
      "forest",
      "terracotta",
      "ocean",
      "plum",
      "amber",
      "ink",
    ]) {
      expect(
        settingsInputSchema.safeParse({ ...validSettings, accentPreset })
          .success,
      ).toBe(true);
    }
  });

  it("rejects unknown or missing accents", () => {
    expect(
      settingsInputSchema.safeParse({
        ...validSettings,
        accentPreset: "rose",
      }).success,
    ).toBe(false);
    const missing = { ...validSettings } as Record<string, unknown>;
    delete missing.accentPreset;
    expect(settingsInputSchema.safeParse(missing).success).toBe(false);
  });
});
```

- [ ] **Step 3: Run the focused tests to verify they fail**

```powershell
npm test -- lib/branding.test.ts lib/validations.test.ts
```

Expected: FAIL because `lib/branding.ts` does not exist and `accentPreset` is not in the schema.

- [ ] **Step 4: Implement the branding module**

Create `lib/branding.ts` with the exact preset order and these palette values:

| Preset | Light primary / foreground | Dark primary / foreground |
| --- | --- | --- |
| forest | `155 55% 23%` / `0 0% 100%` | `155 45% 55%` / `160 20% 8%` |
| terracotta | `14 65% 36%` / `0 0% 100%` | `16 75% 62%` / `24 10% 7%` |
| ocean | `205 70% 30%` / `0 0% 100%` | `200 70% 62%` / `24 10% 7%` |
| plum | `285 45% 35%` / `0 0% 100%` | `285 55% 68%` / `24 10% 7%` |
| amber | `38 80% 28%` / `0 0% 100%` | `42 90% 60%` / `24 10% 7%` |
| ink | `220 10% 20%` / `0 0% 100%` | `220 8% 70%` / `24 10% 7%` |

Implement `isAccentPreset` with a string check plus
`(ACCENT_PRESETS as readonly string[]).includes(value)`;
`normalizeAccentPreset` returns the known value or
`DEFAULT_ACCENT_PRESET`; `accentStyle` returns these four custom properties as a
`CSSProperties`-cast object:

```ts
{
  "--accent-primary-light": palette.light.primary,
  "--accent-primary-foreground-light": palette.light.primaryForeground,
  "--accent-primary-dark": palette.dark.primary,
  "--accent-primary-foreground-dark": palette.dark.primaryForeground,
}
```

- [ ] **Step 5: Add the types and validation**

In `lib/types.ts`, import `AccentPreset`, add `accent_preset` to `Cafe`, add it
to the `PublicMenuData["cafe"]` Pick list, and add `accentPreset` to
`PublicOrder["cafe"]`.

In `lib/validations.ts`, import `ACCENT_PRESETS` and add
`accentPreset: z.enum(ACCENT_PRESETS)` to `settingsInputSchema`.

- [ ] **Step 6: Run the focused tests to verify they pass**

```powershell
npm test -- lib/branding.test.ts lib/validations.test.ts
```

Expected: PASS, including all six contrast assertions.

- [ ] **Step 7: Run the full suite**

```powershell
npm test
```

Expected: all tests pass; record the new total in the ledger.

- [ ] **Step 8: Commit**

```powershell
git add lib/branding.ts lib/branding.test.ts lib/types.ts lib/validations.ts lib/validations.test.ts
git commit -m "feat: add cafe accent presets"
```

---

## Task 2: Additive Accent Migration

**Files:**

- Create: `supabase/migrations/006_cafe_accent.sql`

### Interfaces

The migration is the only database change in this slice. It adds one text
column, one check constraint, and the matching column-level update grant. No
tables, RLS policies, or RPCs are added or replaced.

### Steps

- [ ] **Step 1: Write the migration**

Create `supabase/migrations/006_cafe_accent.sql`:

```sql
-- Cafe branding: one fixed accent preset per cafe.
-- Additive migration: existing cafes receive the forest default.

begin;

alter table public.cafes
  add column if not exists accent_preset text not null default 'forest';

alter table public.cafes
  drop constraint if exists cafes_accent_preset_check,
  add constraint cafes_accent_preset_check
    check (
      accent_preset in (
        'forest', 'terracotta', 'ocean', 'plum', 'amber', 'ink'
      )
    );

revoke update on public.cafes from authenticated;
grant update (
  name, logo_url, address, phone, currency, tax_percent,
  is_accepting_orders, accent_preset
) on public.cafes to authenticated;

notify pgrst, 'reload schema';

commit;
```

Do not add a data update; the default applies to existing rows.

- [ ] **Step 2: Apply the migration**

```powershell
npx supabase db push --remote --yes
```

Expected: `006_cafe_accent.sql` is applied to the linked project. If the CLI
reports that the migration is already applied, confirm the remote schema in the
next step before continuing.

- [ ] **Step 3: Verify the column, default, and constraint**

```powershell
npx supabase db query --remote --yes "select column_name, column_default, is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'cafes' and column_name = 'accent_preset';"
npx supabase db query --remote --yes "select pg_get_constraintdef(oid) as definition from pg_constraint where conname = 'cafes_accent_preset_check';"
```

Expected: one column row with `'forest'::text` and `NO`; one constraint
definition listing all six values.

- [ ] **Step 4: Verify grants and existing data**

```powershell
npx supabase db query --remote --yes "select has_column_privilege('authenticated','public.cafes','accent_preset','UPDATE') as accent_update, has_column_privilege('authenticated','public.cafes','plan_expires_at','UPDATE') as plan_update;"
npx supabase db query --remote --yes "select accent_preset, count(*) from public.cafes group by 1 order by 1;"
```

Expected: `accent_update = true`, `plan_update = false`; every existing cafe
row reports `forest`.

- [ ] **Step 5: Lint the remote schema**

```powershell
npx supabase db lint --remote
```

Expected: no schema errors. A deprecation warning is acceptable if the command
still prints valid results.

- [ ] **Step 6: Commit**

```powershell
git add supabase/migrations/006_cafe_accent.sql
git commit -m "feat: add cafe accent migration"
```

---

## Task 3: Owner Settings Control and Save Path

**Files:**

- Create: `components/dashboard/settings/accent-field.tsx`
- Modify: `components/dashboard/settings/settings-form.tsx`
- Modify: `app/(dashboard)/dashboard/settings/actions.ts`
- Modify: `lib/strings.ts`

### Interfaces

`components/dashboard/settings/accent-field.tsx` exports:

```ts
export function AccentField({
  value,
  onChange,
  cafeName,
  logoUrl,
}: {
  value: AccentPreset;
  onChange: (value: AccentPreset) => void;
  cafeName: string;
  logoUrl: string | null;
}): JSX.Element;
```

`SettingsForm` owns `const [accentPreset, setAccentPreset] =
useState<AccentPreset>(normalizeAccentPreset(cafe.accent_preset));` and includes
`accentPreset` in the `saveCafeSettings({...})` payload.

The server action adds `accent_preset: parsed.data.accentPreset` to the existing
`cafes` update. No new action or route is created.

### Steps

- [ ] **Step 1: Add the settings copy**

In `lib/strings.ts`, update `settings.subtitle` to
`"Cafe details, branding, taxes and ordering."` and add:

```ts
menuAccent: "Menu accent",
menuAccentHint:
  "Shown on your public menu, cart, table bill and order status. Each preset is tuned for light and dark mode.",
menuAccentPreview: "Guest preview",
menuAccentPreviewTable: "Table 1 · Dine in",
accents: {
  forest: "Forest",
  terracotta: "Terracotta",
  ocean: "Ocean",
  plum: "Plum",
  amber: "Amber",
  ink: "Ink",
},
```

Keep the existing appearance copy unchanged.

- [ ] **Step 2: Create the accent control and preview**

Build `AccentField` as a labelled button group. Requirements:

- Map `ACCENT_PRESETS` in order.
- Each button is `type="button"`, has `aria-pressed={value === preset}`,
  `data-accent={preset}`, `style={accentStyle(preset)}`, an accessible name
  from `strings.settings.accents[preset]`, and a minimum 44px target.
- Selected state uses a `border-primary`, a subtle `bg-primary/5`, and a check
  icon; unselected state uses the normal card border and hover surface. Do not
  rely on the swatch colour alone.
- The swatch is a small `bg-primary` circle inside the button. The button's own
  `accentStyle` variables make the swatch show the correct light/dark variant.
- Below the group, render a `data-accent={value}` preview with
  `style={accentStyle(value)}`. Show the current logo when `logoUrl` exists,
  otherwise the cafe initial in a `bg-primary/10 text-primary` circle. Show
  `cafeName`, `strings.settings.menuAccentPreviewTable`, a sample `All` chip
  using `bg-primary text-primary-foreground`, a neutral `More`/muted chip, and
  a sample `Add` capsule using `bg-primary text-primary-foreground`.
- Use `strings.settings.menuAccent`, `menuAccentHint`, and
  `menuAccentPreview`; use `strings.menu.all` and `strings.menu.add` for the
  sample labels.
- The preview is presentational; do not add a nested button that submits the
  form.

- [ ] **Step 3: Wire the control into the owner form**

In `SettingsForm`, import `AccentField`, `normalizeAccentPreset`, and the
`AccentPreset` type. Add the state next to `logoUrl`. Render `AccentField` inside
the Cafe profile card after `LogoField`, passing the current `logoUrl` and
`cafe.name`. Add `accentPreset` to the `saveCafeSettings` call. The client zod
schema does not need the accent field because it is controlled state; the server
schema already validates it.

- [ ] **Step 4: Save the preset server-side**

In `saveCafeSettings`, add `accent_preset: parsed.data.accentPreset` to the
update payload. Keep `requireOwner()`, the error handling, and the existing
revalidations.

- [ ] **Step 5: Browser check the settings flow**

Start `npm run dev`. Sign in as the demo owner (`demo@example.com` /
`demo1234`) or use the existing owner cookie helper. At
`/dashboard/settings`:

1. Confirm the six preset names appear and Forest is selected.
2. Select Terracotta; confirm the selected border/check and the preview's
   category chip and Add capsule turn terracotta.
3. Switch the app to dark mode; confirm the preview uses the brighter
   terracotta.
4. Save; confirm the success toast.
5. Reload; confirm Terracotta is still selected.
6. Query `select accent_preset from public.cafes where id =
   '22222222-2222-2222-8222-222222222222';` and confirm `terracotta`.
7. Restore Forest and save before moving on.

Expected: all checks pass, no hydration warning in the settings console.

- [ ] **Step 6: Run the existing gates**

```powershell
npm test
npm run lint
```

Expected: all tests pass, lint clean.

- [ ] **Step 7: Commit**

```powershell
git add components/dashboard/settings/accent-field.tsx components/dashboard/settings/settings-form.tsx "app/(dashboard)/dashboard/settings/actions.ts" lib/strings.ts
git commit -m "feat: add branding settings control"
```

---

## Task 4: Guest Journey Accent and Cart Logo

**Files:**

- Modify: `app/globals.css`
- Modify: `lib/menu.ts`
- Modify: `lib/orders.ts`
- Modify: `components/menu/menu-client.tsx`
- Modify: `components/cart/cart-client.tsx`
- Modify: `components/table/table-bill.tsx`
- Modify: `app/m/[qrToken]/bill/page.tsx`
- Modify: `components/orders/order-tracker.tsx`

### Interfaces

`lib/menu.ts` adds `accent_preset` to the explicit `cafes(...)` select.
`lib/orders.ts` adds `accent_preset` to its `cafes(...)` select, adds it to
`PublicOrderRow`, and returns
`accentPreset: normalizeAccentPreset(cafe.accent_preset)`.

Each guest root receives:

```tsx
data-accent={accent}
style={accentStyle(accent)}
```

where `accent` is `normalizeAccentPreset(...)`. `TableBill` takes a new required
prop `accent: AccentPreset`; `app/m/[qrToken]/bill/page.tsx` passes
`menu.cafe.accent_preset`.

### Steps

- [ ] **Step 1: Add the guest CSS mapping**

In `app/globals.css`, inside `@layer base` after the `.dark` block and before
`*`, add:

```css
[data-accent] {
  --primary: var(--accent-primary-light, 155 55% 23%);
  --primary-foreground: var(--accent-primary-foreground-light, 0 0% 100%);
  --ring: var(--accent-primary-light, 155 55% 23%);
}

.dark [data-accent] {
  --primary: var(--accent-primary-dark, 155 45% 55%);
  --primary-foreground: var(--accent-primary-foreground-dark, 160 20% 8%);
  --ring: var(--accent-primary-dark, 155 45% 55%);
}
```

Do not add per-preset CSS blocks and do not override `--brand` or
`--brand-foreground`.

- [ ] **Step 2: Load the preset in public data**

In `lib/menu.ts`, add `accent_preset` to the `cafes(...)` select. In
`lib/orders.ts`, add `accent_preset` to the `cafes(...)` select, add it to the
row type, import `normalizeAccentPreset` from `@/lib/branding`, and return
`accentPreset` in the mapped `cafe` object.

- [ ] **Step 3: Apply the accent to the menu and cart roots**

In `MenuClient`, resolve
`const accent = normalizeAccentPreset(data.cafe.accent_preset);` and add
`data-accent={accent}` and `style={accentStyle(accent)}` to the outer
`<div className="min-h-screen...">`.

Do the same in `CartClient`. In the cart header, replace the plain cafe-name
line with a compact logo-or-initial treatment matching the menu header:

- 44px image when `data.cafe.logo_url` exists, rounded and bordered.
- Otherwise a 44px `bg-primary/10 text-primary` initial circle.
- The `Your order` heading and `cafe name · Table label` text sit beside it.
- Keep the back link above and the existing content below.
- Do not add the logo to the fixed bottom bar.

- [ ] **Step 4: Apply the accent to the bill and tracking roots**

In `TableBill`, add `accent: AccentPreset` to the props, normalize it, and put
`data-accent`/`style` on the outer `min-h-screen` div. Pass
`accent={menu.cafe.accent_preset}` from `app/m/[qrToken]/bill/page.tsx`.

In `OrderTracker`, resolve
`const accent = normalizeAccentPreset(order.cafe.accentPreset);` and put
`data-accent`/`style` on the outer `min-h-screen` div. The order state updates
from the 10-second poll, so the accent follows a changed cafe preset without a
reload.

- [ ] **Step 5: Browser-check the guest journey**

Start `npm run dev` if it is not already running. As the demo owner, save
Terracotta. Open `/m/demotable001`, add an item, open the cart, place a test
order, open the returned tracking URL, and open the table bill. In light mode
and dark mode confirm:

1. Buttons, selected category chips, links, and focus rings use terracotta.
2. The menu, cart, bill, and tracking pages each have
   `data-accent="terracotta"`.
3. The order tracking API response includes
   `cafe.accentPreset: "terracotta"` and polling does not fall back to green.
4. The TableTap footer logo remains green (`--brand` unchanged).
5. The cart header shows the cafe logo or initial without overflow at 390px.
6. The dashboard nav and primary buttons remain green.
7. `/admin` and the QR print page remain neutral.

Then save Forest again and confirm the guest pages return to the existing green.
Delete the test order/session and restore Demo Cafe to 0 orders and 0 sessions.

- [ ] **Step 6: Run the focused gates**

```powershell
npm test
npm run lint
```

Expected: all tests pass, lint clean.

- [ ] **Step 7: Commit**

```powershell
git add app/globals.css lib/menu.ts lib/orders.ts components/menu/menu-client.tsx components/cart/cart-client.tsx components/table/table-bill.tsx "app/m/[qrToken]/bill/page.tsx" components/orders/order-tracker.tsx
git commit -m "feat: apply cafe accent to guest pages"
```

---

## Task 5: README and Operator Documentation

**Files:**

- Modify: `README.md`

### Steps

- [ ] **Step 1: Document the feature and scope**

In the Features list, add a bullet after Appearance:

> **Cafe branding**: owners choose one of six accessible menu accent presets
> for the public menu, cart, table bill, and order tracking; the existing logo
> is reused throughout the guest journey. Dashboard, admin, and QR print output
> stay TableTap-branded. Menu layout themes are still deferred.

- [ ] **Step 2: Add the migration**

Add `6. supabase/migrations/006_cafe_accent.sql` to the ordered migration list
and add a bullet under "The migrations create":

> The cafe accent preset column, six-value check constraint, and owner-updatable
> column grant. Existing cafes default to `forest`; managers and staff cannot
> change it.

- [ ] **Step 3: Add a Branding section**

After the Appearance section, add a short section covering:

- Where to change the accent: **Settings → Menu accent** (owner only).
- The six presets: Forest, Terracotta, Ocean, Plum, Amber, Ink.
- The accent is stored on the cafe and appears on the public menu, cart, table
  bill, and order tracking; light and dark each use a tuned shade.
- The accent is independent of the per-device Light/Dark/System preference.
- The existing logo is used in the menu, cart, bill, tracking, and settings
  preview.
- Dashboard, admin, QR print, status colours, and the TableTap mark are not
  recoloured.
- Menu layout themes, custom hex colours, and custom domains are not part of
  this slice.

- [ ] **Step 4: Update the manual checklist**

Add owner steps:

1. Open Settings and confirm Forest is selected.
2. Select each preset and confirm the live preview changes.
3. Save Terracotta, reload, and confirm it persisted.
4. Open the public menu, cart, table bill, and order tracking in light and dark;
   confirm the accent is consistent and the logo/cart header is intact.
5. Confirm the dashboard, admin, and QR print remain TableTap green and print
   output stays light.
6. Restore Forest after testing.

- [ ] **Step 5: Check the docs and commit**

```powershell
Select-String -Path README.md -Pattern "Cafe branding|006_cafe_accent|Menu accent|Terracotta"
git add README.md
git commit -m "docs: document cafe branding"
```

Expected: all four patterns appear.

---

## Task 6: Whole-Branch Verification, Cleanup, and Merge

**Files:**

- Scratch only: `.superpowers/sdd/2026-12-14-cafe-branding/` (not committed)

### Steps

- [ ] **Step 1: Run the full gates**

Stop the dev server, then run:

```powershell
npm test
npm run lint
npm run build
npx supabase db lint --remote
```

Expected: all tests pass, lint clean, build exits 0, and DB lint reports no
schema errors. Record the exact test count and commit in the ledger.

- [ ] **Step 2: Run the final browser matrix**

Start the dev server and verify:

- Owner Settings in light and dark, at 1440px and 390px: six preset buttons,
  preview, logo, save/reload, no overflow.
- Public menu, cart, table bill, and order tracking in light and dark, at
  mobile width: consistent accent, readable text, visible focus, no overflow.
- Dashboard, `/admin`, and QR print: unchanged TableTap palette; print stays
  light.
- Manager/staff/kitchen settings access: still redirects away; the accent save
  action remains owner-only.
- Legacy/default behaviour: Forest is the default; invalid data fallback is
  covered by unit tests.

Record screenshots or check results in the ledger.

- [ ] **Step 3: Clean up test data**

Delete any test orders, table sessions, and service requests created for the
browser matrix. Remove temporary auth users or memberships created for permission
checks. Restore Demo Cafe:

```sql
update public.cafes
set accent_preset = 'forest',
    is_accepting_orders = true,
    plan_expires_at = null
where id = '22222222-2222-2222-8222-222222222222';
```

Verify with a count query that Demo Cafe has 0 orders, 0 sessions, 0 requests,
and 0 expenses. Do not touch `SRH` or `HEADD`.

- [ ] **Step 4: Whole-branch review**

Review `git diff 4ae41f6..HEAD` against the spec and Review Focus. If an
independent reviewer is available, use it; otherwise record
`Final review: self-review (no independent reviewer)` and explicitly cover the
palette, migration grants, settings save, all four guest surfaces, fallback,
cart logo, and scope containment. Fix only Critical or Important findings with a
failing test first, then rerun the gates. Record any deferred minors in the
ledger.

- [ ] **Step 5: Merge locally**

```powershell
git switch master
git merge --ff-only feat/cafe-branding
npm test
git branch -d feat/cafe-branding
git status --short
```

Expected: fast-forward merge, tests pass on `master`, branch deleted, working
tree clean. Do not push.

---

## Execution Notes

- Subagent-driven execution is preferred if a fresh reviewer is available. If
  the free-model quota is exhausted, execute inline with the plan and record the
  weaker self-review explicitly.
- The dev server and `npm run build` must not share `.next` concurrently.
- The Supabase CLI may print a deprecation warning while returning valid data;
  judge by the printed result and exit behavior noted in the task.
- Keep all scratch scripts, cookies, screenshots, and ledger entries under
  `.superpowers/`; never commit them.
