-- On Supabase, pgcrypto lives in the "extensions" schema. Security-definer functions
-- pin search_path to "public", so a column default that calls new_public_id() from
-- inside them (for example a receipt id created by record_payment) could not find
-- gen_random_bytes(). Pin this function's own search_path so it works from anywhere.
create or replace function public.new_public_id()
returns text language sql volatile
set search_path = public, extensions, pg_catalog
as $$
  select string_agg(substr('23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', 1 + (get_byte(b, i) % 55), 1), '')
  from (select gen_random_bytes(12) as b) r, generate_series(0, 11) as i
$$;
