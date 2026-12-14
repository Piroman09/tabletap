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
