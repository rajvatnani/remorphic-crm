-- Custozo: Items and Orders become separate switches.
-- Items alone gives a catalogue (items page and a shop link with no ordering),
-- e.g. for property agents. Orders needs Items and adds ordering.
-- Safe to run more than once.

alter table public.businesses add column if not exists items_enabled boolean not null default false;

-- Businesses that already take orders keep their items
update public.businesses set items_enabled = true where orders_enabled and not items_enabled;

-- Owners may change the new column from Settings, like the other switches
do $$
begin
  execute (
    select 'grant update (' || string_agg(quote_ident(column_name), ', ') || ') on table public.businesses to authenticated'
    from information_schema.columns
    where table_schema = 'public' and table_name = 'businesses'
      and column_name not in ('id', 'user_id', 'created_at', 'next_item_no')
  );
end $$;
