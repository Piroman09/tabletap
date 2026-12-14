# Cafe branding: accent presets and the existing logo

**Date:** 2026-12-14
**Status:** Approved
**Slice:** Branding, part 1

## Context

TableTap already supports a cafe logo on the public menu, table bill, and order
tracking page. The app palette is fixed TableTap green, with separate `primary`
and `brand` tokens:

- `primary` is the action colour: buttons, links, selected chips, focus rings.
- `brand` is the TableTap identity: the logo mark and large marketing panels.

The dark-mode slice explicitly deferred cafe-wide branding. This slice starts
that work with a small, safe first step: an owner chooses one fixed accent preset
for the guest journey. Layout themes and custom colours are intentionally later.

## Goals

- Let an owner choose a cafe accent from a curated, accessible set.
- Save the choice on the cafe, not on a staff device.
- Apply the accent to every guest surface: public menu, cart, table bill, and
  order tracking.
- Keep the existing logo flow and use the current logo in a live settings
  preview.
- Produce the right accent shade in light and dark mode.
- Keep the dashboard, super-admin area, QR print output, status colours, and
  TableTap branding unchanged.

## Non-goals

- Custom hex colours or a full colour picker.
- Menu layout themes, typography themes, or per-category themes.
- Applying the accent to the staff dashboard or super-admin area.
- Changing QR print colours.
- Syncing the light/dark preference across devices. That remains a local
  device setting.
- Replacing the TableTap logo with the cafe logo in app chrome.
- Browser `theme-color` chrome matching the cafe accent. It remains the
  existing TableTap light/dark colour.
- A new image uploader. The existing logo field stays as it is.

## Approaches considered

### 1. Store a preset slug and override CSS tokens on guest surfaces — chosen

The cafe row stores one of a fixed set of preset names. Each preset is a pair of
light/dark CSS variable values for `primary`, `primary-foreground`, and `ring`.
Guest pages get a `data-accent` attribute on their root. `globals.css` maps the
attribute to the variables. The TableTap `brand` token is not overridden.

**Why chosen:** It keeps one source of truth in the database, works before
paint with no client-side colour calculation, gives each preset deliberately
tuned light/dark values, and confines the visual change to the guest journey.

**Cost:** Each new preset requires two CSS declarations and a visual contrast
check. That is the intended trade-off for a small fixed palette.

### 2. Store an arbitrary hex colour and derive shades in the browser — rejected

A picker feels flexible, but it needs colour maths, contrast validation, dark
mode derivation, and a fallback strategy for poor choices. It also makes the
owner responsible for accessibility. Presets give a better result with less
machinery.

### 3. Store a full theme preset with layout and typography — rejected

That is the later menu-themes slice. Mixing it into the accent work would expand
the review surface and delay a small, useful branding release.

## Design

### Preset model

`lib/branding.ts` owns the fixed preset list, the `AccentPreset` type, the
default, the palette values, the normaliser, and a small `accentStyle` helper
that turns a preset into CSS custom properties. Keeping the palette in one
module means the settings swatches, the preview, and the contrast test all read
the same values. The database check constraint is the source of truth for
writes; the normaliser protects rendering if a value is ever unexpected.

Presets:

| Slug | Label | Character |
| --- | --- | --- |
| `forest` | Forest | Deep jade; current TableTap action colour |
| `terracotta` | Terracotta | Warm clay |
| `ocean` | Ocean | Deep blue |
| `plum` | Plum | Muted aubergine |
| `amber` | Amber | Dark honey |
| `ink` | Ink | Near-black neutral |

`forest` is the default so existing cafes keep the current look without a
backfill or a visual change.

### Palette and CSS

Only the action tokens change:

- `--primary`
- `--primary-foreground`
- `--ring`

`--brand` and `--brand-foreground` stay TableTap green/cream. This keeps the
TableTap logo in the guest footer and app chrome consistent while the cafe's
logo and action colour carry the cafe identity.

Illustrative light/dark values (final values are contrast-checked during
implementation):

| Preset | Light `primary` | Dark `primary` |
| --- | --- | --- |
| Forest | `155 55% 23%` | `155 45% 55%` |
| Terracotta | `14 65% 36%` | `16 75% 62%` |
| Ocean | `205 70% 30%` | `200 70% 62%` |
| Plum | `285 45% 35%` | `285 55% 68%` |
| Amber | `38 80% 28%` | `42 90% 60%` |
| Ink | `220 10% 20%` | `220 8% 70%` |

Light presets use white foreground text. Dark presets use the warm near-black
background token as foreground. Every pairing is checked to WCAG AA for normal
text by the unit test before the preset ships.

`accentStyle(preset)` returns the four custom properties for that preset:

```ts
export function accentStyle(accent: AccentPreset): CSSProperties {
  return {
    "--accent-primary-light": "...",
    "--accent-primary-foreground-light": "...",
    "--accent-primary-dark": "...",
    "--accent-primary-foreground-dark": "...",
  } as CSSProperties;
}
```

`globals.css` maps those custom properties to the action tokens, with the
existing palette as a fallback:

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

The `data-accent` attribute and the `accentStyle(...)` inline variables go on
the root wrapper of each guest surface:

- `MenuClient`
- `CartClient`
- `TableBill`
- `OrderTracker`

`forest` values match the existing palette, so existing cafes look unchanged.
Unknown values fall back to `forest` through the normaliser. The settings preview
is scoped the same way, so the owner sees the actual light/dark result.

### Data model

Additive migration `006_cafe_accent.sql`:

```sql
alter table public.cafes
  add column if not exists accent_preset text not null default 'forest';

alter table public.cafes
  drop constraint if exists cafes_accent_preset_check,
  add constraint cafes_accent_preset_check
    check (accent_preset in ('forest', 'terracotta', 'ocean', 'plum', 'amber', 'ink'));
```

The existing `cafes_update_owner` RLS policy still limits writes to the owner.
The column-level grant is updated so authenticated owners can update
`accent_preset` alongside the existing profile columns, while billing and
subscription columns remain protected:

```sql
revoke update on public.cafes from authenticated;
grant update (
  name, logo_url, address, phone, currency, tax_percent,
  is_accepting_orders, accent_preset
) on public.cafes to authenticated;
```

No backfill is needed: existing rows receive `forest` from the default. The
migration is applied with the existing remote Supabase flow before browser
verification.

### Application data flow

- `lib/types.ts`: `Cafe` gains `accent_preset: AccentPreset`; public menu and
  public order types carry the preset to the client.
- `lib/menu.ts`: select `accent_preset` with the existing public cafe fields.
- `lib/orders.ts`: select `accent_preset` and return it as
  `cafe.accentPreset` for the tracking page and its polling API.
- `app/m/[qrToken]/bill/page.tsx`: pass `menu.cafe.accent_preset` to
  `TableBill`.
- `app/(dashboard)/dashboard/settings/actions.ts`: save `accent_preset` with
  the existing owner-only settings update.
- `lib/validations.ts`: `settingsInputSchema` accepts only a known preset.

No new API route is needed. The existing public-order API returns the field
through `getPublicOrderByToken`.

### Settings experience

The accent control lives in the owner-only Settings form, beside the existing
logo field. It is not a separate device appearance setting.

- A `Menu accent` field shows six preset buttons in a labelled group.
- Each button has a colour swatch and its text label. Selection is shown with a
  border, a check icon, and `aria-pressed`, not colour alone.
- A small live preview shows the current logo or the cafe initial, the cafe
  name, a selected category chip, and a sample `Add` action. It uses the chosen
  preset and inherits the current light/dark mode.
- Changing the logo updates the preview immediately through the existing
  `logoUrl` state.
- The hint says the accent appears on the public menu, cart, table bill, and
  order status, and that presets are tuned for light and dark mode.
- Save uses the existing form action and toast. The accent is not saved until
  the owner submits.
- The separate Appearance card remains device-local and unchanged.

The control is a button group rather than a select so the owner can compare the
palette at a glance. It needs no new dependency.

### Existing logo

The logo field already uploads and removes square images through the existing
storage flow. This slice does not change that flow. It only uses the current
logo in the settings preview and leaves the existing guest-page logo rendering
in place.

The cart header currently shows the cafe name but no logo. It will gain the same
small logo-or-initial treatment used by the menu, bill, and tracking headers, so
the guest journey is consistent.

### Accessibility and dark mode

- All light preset foregrounds are white on a dark accent; all dark presets use
  near-black text on a light accent. Contrast is checked before implementation
  is accepted.
- Focus rings use the accent `--ring`, keeping keyboard focus visible on both
  themes.
- Preset selection is conveyed by text, a check mark, and a border in addition
  to colour.
- Preset buttons meet the 44px touch-target guidance.
- No new animation is introduced.
- Status colours (`new`, `preparing`, `ready`, `served`, `cancelled`), veg/non-veg
  marks, and destructive colours are not tied to the cafe accent.
- The TableTap logo, QR print sheet, dashboard, and admin area remain neutral.

## Testing

- Unit: preset list, normaliser fallback, settings schema accepts all presets,
  rejects unknown/custom values, and keeps existing settings validation.
- Database: migration applies; existing rows read `forest`; the constraint
  rejects an unknown preset; the owner can update the column; non-owner roles
  cannot update the cafe row because the existing policy remains owner-only.
- Browser: owner Settings preview; save an alternate preset and verify it
  persists; public menu, cart, table bill, and order tracking in light and dark;
  logo present; dashboard, admin, and QR print unchanged; mobile layout.
- Regression: existing test suite, lint, build, and public ordering/table
  session checks.
- Cleanup: remove any test order/session/request data created for the browser
  check and restore Demo Cafe to its clean state.

## Rollout

1. Commit the design and plan.
2. Apply migration `006` remotely.
3. Implement the preset model, CSS, data flow, settings control, and cart logo.
4. Run unit, database, browser, and regression checks.
5. Update README with the preset list, migration, security note, and manual
   checklist.
6. Merge locally when the final review is clean. No remote/push is configured.

Menu layout themes remain the next optional branding slice. Custom domains and
payments remain out of scope.
