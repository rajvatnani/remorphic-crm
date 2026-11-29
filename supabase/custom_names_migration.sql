-- Custozo: each business names its own leads, customers and items
-- (e.g. Prospect, Patient, Property). The business type no longer sets
-- the customer name. Names are stored singular; the app adds the plural.
-- Safe to run more than once.

alter table public.businesses add column if not exists lead_label text not null default 'Lead';
alter table public.businesses add column if not exists item_label text not null default 'Item';

-- Owners may change the new columns from Settings
do $$
begin
  execute (
    select 'grant update (' || string_agg(quote_ident(column_name), ', ') || ') on table public.businesses to authenticated'
    from information_schema.columns
    where table_schema = 'public' and table_name = 'businesses'
      and column_name not in ('id', 'user_id', 'created_at', 'next_item_no')
  );
end $$;

-- New businesses start as "Customer" whatever their type. Same signature as
-- before; the type must still be one of business_types.
create or replace function public.create_business(
  p_name                    text,
  p_type                    text,
  p_owner_name              text,
  p_phone                   text,
  p_inactive_threshold_days integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id     uuid := auth.uid();
  v_email       text;
  v_business_id uuid;
  v_slug        text;
begin
  if v_user_id is null then
    raise exception 'Not signed in';
  end if;

  -- Already a member (e.g. double submit): nothing to create
  select business_id into v_business_id
  from public.business_users where user_id = v_user_id;
  if found then return v_business_id; end if;

  if trim(coalesce(p_name, '')) = ''
     or trim(coalesce(p_owner_name, '')) = ''
     or trim(coalesce(p_phone, '')) = '' then
    raise exception 'Business name, owner name and phone are required';
  end if;

  select lower(coalesce(email, '')) into v_email from auth.users where id = v_user_id;

  -- A business left over from an earlier failed setup: just link it
  select id into v_business_id from public.businesses where user_id = v_user_id;

  if not found then
    if not exists (select 1 from public.business_types where id = p_type) then
      raise exception 'Unknown business type';
    end if;

    v_slug := trim(both '-' from left(regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'), 40));
    v_slug := coalesce(nullif(v_slug, ''), 'book')
              || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

    insert into public.businesses
      (user_id, name, type, owner_name, phone, inactive_threshold_days, customer_label, slug)
    values
      (v_user_id, trim(p_name), p_type, trim(p_owner_name), trim(p_phone),
       greatest(coalesce(p_inactive_threshold_days, 60), 1), 'Customer', v_slug)
    returning id into v_business_id;
  end if;

  insert into public.business_users (business_id, user_id, email)
  values (v_business_id, v_user_id, v_email);

  return v_business_id;
end;
$$;
