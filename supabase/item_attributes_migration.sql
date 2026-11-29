-- Custozo: key attributes for items.
-- Each business lists its item fields in Settings (businesses.item_fields,
-- a JSON array like [{"name":"Size","type":"number","unit":"bigha"}]).
-- Each item keeps its values in items.attributes, a JSON object like
-- {"Size": 10}. Values for fields later removed or renamed stay stored.
-- Safe to run more than once.

alter table public.businesses add column if not exists item_fields jsonb not null default '[]'::jsonb;
alter table public.items      add column if not exists attributes  jsonb not null default '{}'::jsonb;

-- Owners may change the new businesses column from Settings
do $$
begin
  execute (
    select 'grant update (' || string_agg(quote_ident(column_name), ', ') || ') on table public.businesses to authenticated'
    from information_schema.columns
    where table_schema = 'public' and table_name = 'businesses'
      and column_name not in ('id', 'user_id', 'created_at', 'next_item_no')
  );
end $$;
