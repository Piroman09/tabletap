# Dark Mode Design

**Date:** 2026-12-03  
**Status:** Draft for approval  
**Feature:** Per-browser Light / Dark / System appearance setting across TableTap

## Intent

Give every person using TableTap a polished dark appearance without changing the
cafe's menu content, branding, or database. The dark theme should feel warm and
intentional — espresso/charcoal surfaces, cream text, jade accents — rather than
a mechanical colour inversion.

The setting belongs to the browser, not the cafe. It follows the person across
dashboard, admin, auth, marketing, public menu, cart, and order tracking. A cafe
cannot choose a dark menu for all customers, and the preference does not sync
between devices.

## Goals

- Add a discoverable **Light / Dark / System** preference.
- Persist the preference locally and apply it before the first paint, so a
  reload does not flash the wrong theme.
- Keep the existing light appearance unchanged.
- Make the dark theme cover every screen a user can reach, including modals,
  dropdowns, forms, tables, banners, empty states, toasts, and error pages.
- Keep printed QR sheets light and readable.
- Keep ordering, plan-expiry, cart, and admin behaviour untouched.
- Maintain accessible contrast and visible keyboard focus in both themes.
- Add a quick theme control where people already are, plus a full appearance
  card in dashboard Settings.

## Non-goals

- A cafe-wide theme, customer-facing brand theme, or database setting.
- Syncing appearance across devices or user accounts.
- Custom accent colours, theme scheduling, or per-page themes.
- A visual redesign of layouts, typography, spacing, or content.
- Fixing the separate plan-banner-on-print issue beyond hiding the banner in
  print as part of keeping print output light.
- Multi-language support for the new controls.

## Constraints

- Next.js 14 App Router, React 18, Tailwind CSS with `darkMode: ["class"]`.
- The project already uses shadcn-style HSL tokens in `app/globals.css`.
- Many surfaces use hardcoded `bg-white`, `bg-stone-*`, `text-stone-*`, and
  `border-stone-*`; these need an intentional sweep, not a blanket find/replace.
- The landing-page phone mockup and the QR print page must remain light even
  when the page around them is dark.
- Large brand panels currently use `bg-primary` with white text. In dark mode
  the primary accent becomes a light jade, so those panels need separate brand
  tokens to avoid white-on-light-jade text.
- `next-themes` must be compatible with the current React 18 / Next 14 setup.
- No database migration and no server-side preference storage.

## Approaches Considered

### 1. `next-themes` plus CSS variable tokens — chosen

Use the existing Tailwind class strategy and semantic tokens, add a `.dark`
palette, and let `next-themes` manage the class on `<html>`, localStorage, system
preference, and the no-flash script. Sweep hardcoded surfaces onto semantic tokens
and add dark variants for status colours.

**Why chosen:** It is the smallest reliable implementation for a per-browser
setting across an App Router app. It handles hydration, system changes, and
no-flash rendering without us rebuilding those edge cases. It leaves the
existing light theme intact and centralises future colour changes.

**Cost:** One dependency and a broad but mechanical surface audit.

### 2. Hand-rolled theme provider — rejected

A custom provider would avoid the dependency, but we would own the pre-paint
script, localStorage format, system-preference listener, cross-tab behaviour,
and hydration warnings. That is more custom code for the same result.

### 3. System-only CSS media query — rejected

Simplest, but there is no user setting. It does not satisfy the request.

## Design

### Theme model

- Preference key: `tabletap-theme`.
- Values: `light`, `dark`, `system`.
- Default: `system`.
- Scope: this browser/device only. The UI says so in the Settings card.
- Storage: `localStorage` managed by `next-themes`; no cookies, database rows,
  or server actions.
- Root: `next-themes` sets `class="dark"` on `<html>` when needed. The app uses
  the existing Tailwind class strategy.
- No flash: `next-themes` injects its pre-paint script. `<html>` gets
  `suppressHydrationWarning`.
- Theme switches disable CSS transitions for one frame to avoid a slow colour
  smear across large panels.
- `color-scheme` is set for light and dark so native inputs, scrollbars, and
  form controls adapt.
- The mobile browser `theme-color` meta follows the resolved theme: light brand
  green for light, espresso for dark.

### Palette

The light palette is the existing palette, plus explicit brand tokens whose
values match the current primary so nothing changes visually.

| Token | Light | Dark |
| --- | --- | --- |
| `background` | `0 0% 100%` | `24 10% 7%` |
| `foreground` | `24 10% 12%` | `38 22% 94%` |
| `card` | `0 0% 100%` | `24 9% 10%` |
| `card-foreground` | `24 10% 12%` | `38 22% 94%` |
| `popover` | `0 0% 100%` | `24 9% 10%` |
| `popover-foreground` | `24 10% 12%` | `38 22% 94%` |
| `primary` | `155 55% 23%` | `155 45% 55%` |
| `primary-foreground` | `0 0% 100%` | `160 20% 8%` |
| `brand` | `155 55% 23%` | `155 45% 17%` |
| `brand-foreground` | `0 0% 100%` | `38 22% 94%` |
| `secondary` | `30 20% 96%` | `24 8% 14%` |
| `secondary-foreground` | `24 10% 18%` | `38 18% 90%` |
| `muted` | `30 20% 96%` | `24 8% 14%` |
| `muted-foreground` | `24 6% 46%` | `30 8% 64%` |
| `accent` | `30 25% 94%` | `24 8% 18%` |
| `accent-foreground` | `24 10% 18%` | `38 20% 94%` |
| `destructive` | `0 72% 51%` | `0 60% 55%` |
| `destructive-foreground` | `0 0% 100%` | `0 0% 98%` |
| `border` | `24 12% 90%` | `30 8% 20%` |
| `input` | `24 12% 86%` | `30 8% 24%` |
| `ring` | `155 55% 23%` | `155 45% 55%` |
| `order-flash` | `25 95% 53%` | `25 95% 60%` |

The dark background is warm near-black, not pure black. Cards sit slightly
above it, borders stay visible, and the jade primary is bright enough for
links and primary buttons while using dark text for contrast. Large brand
panels use the deeper `brand` token with cream text.

### Surface sweep

Replace hardcoded light colours with semantic tokens where the colour is part
of the app chrome:

- Page backgrounds: `bg-background`.
- Cards, modals, menus, popovers, and tables: `bg-card` / existing `bg-popover`.
- Subtle sections, table headers, image placeholders, and empty-state icon
  wells: `bg-muted`, `bg-muted/40`, or `bg-accent`.
- Secondary text and icons: `text-muted-foreground`; decorative icons may use
  `text-muted-foreground/50`.
- Dividers and card borders: `border-border`.
- Hover states: `hover:bg-accent`; active navigation: `bg-primary/10
  text-primary`.
- Selected chips and primary actions: `bg-primary text-primary-foreground`.

The landing phone mockup stays a light product illustration. It gets a scoped
`theme-light` class so its semantic tokens resolve to the light palette even
inside a dark page. The QR print page gets the same scoped class.

Status colours receive dark variants rather than becoming theme-neutral:

- Plan last-day banner: amber border/background/text with dark translucent
  amber variants.
- Plan expired banner: red border/background/text with dark translucent red
  variants.
- Order status badges: existing green/blue/amber/stone meanings are preserved
  with dark text and translucent backgrounds.
- Destructive alerts and form errors: existing destructive tokens, which have a
  dark value.
- Order flash animation: use `--order-flash` in the keyframe so the attention
  flash remains amber instead of a hardcoded near-white panel.

The public menu remains fully readable and keeps its existing hierarchy: image
placeholders, item rows, sticky search, category chips, bottom cart bar, and
empty states all use the same tokens.

### Brand panels and logo

Add `brand` and `brand-foreground` Tailwind colours. Use them for:

- Auth left panel.
- Landing hero phone-stage panel.
- Landing "How it works" panel.
- Logo icon background and mark.

The `primary` token remains the action accent: primary buttons, links, focus
rings, active nav, and selected chips. This prevents a light-jade primary from
making large brand panels unreadable.

### Controls

**Full setting:** a new Appearance card on `/dashboard/settings`, outside the
cafe-settings form so it never submits cafe data. It shows a three-option
segmented control with Sun / Moon / Monitor icons, the current selection, and
the note "Saved on this device."

**Quick toggle:** a reusable icon button with a dropdown radio group
Light / Dark / System. It appears in:

- Dashboard desktop sidebar footer and mobile header.
- Admin header.
- Public menu header.
- Landing page header.

The control shows the active option with a check, has an accessible label, and
uses a mounted guard so server and client markup match. Auth pages follow the
stored/system theme but do not add another control; users can set the preference
from the landing page before signing in.

A small client effect keeps the `theme-color` meta tag in sync with the resolved
theme. Sonner's toaster reads the resolved theme instead of being hardcoded to
light.

### Print and light islands

- `.theme-light` re-declares the light tokens on its subtree. It is applied to
  the landing phone mockup and the QR print page.
- The dashboard shell gets `print:bg-white`; the print page root is white.
- The plan banner gets `print:hidden` so a plan warning never appears on a QR
  sheet.
- QR generation colours stay dark green on white.
- `@media print` continues to force a white body and already hides the shell
  navigation. The print page's text, borders, and QR cards stay light.

### Accessibility

- Body text, muted text, buttons, and links are checked against their surfaces
  for WCAG AA contrast in both themes.
- Focus rings remain visible on dark surfaces via the jade `ring` token.
- Theme controls use buttons/radio items with accessible names, not colour-only
  state.
- Status meaning is carried by text and icons, not only colour.
- `prefers-reduced-motion` is respected; theme switching itself is not animated.
- The dark palette avoids pure black and pure white to reduce glare.

## Implementation Boundaries

Expected touch points:

- `package.json`: add `next-themes`.
- `app/layout.tsx`: provider, `suppressHydrationWarning`, theme-color effect.
- `app/globals.css`: dark tokens, brand tokens, `color-scheme`, `theme-light`
  isolate, print overrides.
- `tailwind.config.ts`: brand colours and the order-flash token.
- `components/theme/`: provider, quick toggle, segmented control, theme-colour
  helper if kept separate.
- `components/ui/sonner.tsx`: resolved theme.
- `components/logo.tsx`: brand tokens.
- Auth, landing, dashboard shell, admin header, public menu/cart/order tracker,
  dashboard pages/components, admin table, plan banner, error/not-found, and
  print page: semantic surface sweep and dark status variants.
- `lib/strings.ts`: theme and appearance labels/hints.
- `README.md`: document the per-device theme and verification steps.

No schema, RLS, API, ordering, or subscription changes.

## Testing and Verification

Automated:

- Existing `npm test` suite stays green (14 tests).
- `npm run lint`.
- `npm run build`.

Manual visual checks in a browser:

- Light mode is visually unchanged on the landing page, dashboard, admin,
  public menu, cart, order tracker, and auth screens.
- Switching Light / Dark / System from Settings and from each quick toggle
  updates immediately and persists after reload.
- System mode follows an OS preference change.
- Reloading in dark mode shows no light flash before hydration.
- Check desktop and ~390 px mobile widths.
- Check all dashboard pages, `/admin`, `/m/demotable001`,
  `/m/demotable001/cart`, an order tracking page, signup/login, 404, and error.
- Check dialogs, dropdowns, select menus, toasts, forms, disabled states, and
  empty states.
- Print preview of `/dashboard/tables/print` stays white with a readable QR and
  no plan banner.
- Set the demo cafe expiry to today and yesterday and confirm the plan banners
  remain legible in dark mode; restore the expiry afterwards.
- Confirm a QR scan and an order placement still work in dark mode.

## Rollout

- No migration and no data backfill.
- Existing users see their current light theme unless their OS is dark or they
  choose dark; the default is System.
- The preference is device-local, so no support process is needed for syncing.
- Deploy normally with the rest of the app.

## Decisions Left to the Builder

- Exact dark status-badge values where multiple dark variants would be equally
  legible.
- Whether the quick toggle uses a dropdown radio group or a compact segmented
  popover on narrow headers, as long as it is accessible and does not crowd the
  cafe name.
- Whether the theme-color helper lives inside the provider or in its own small
  client component.
- Exact wording of the settings hint, provided it makes the per-device scope
  clear.
