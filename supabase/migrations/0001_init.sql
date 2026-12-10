-- Billam schema
-- Money is integer kobo. Every table is scoped to a business and protected by row-level security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- 12-character URL-safe id for public links (~71 bits of entropy).
create or replace function public.new_public_id()
returns text language sql volatile as $$
  select string_agg(substr('23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', 1 + (get_byte(b, i) % 55), 1), '')
  from (select gen_random_bytes(12) as b) r, generate_series(0, 11) as i
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  email text,
  phone text,
  address text,
  rc_number text,
  tin text,
  logo_url text,
  brand_color text not null default '#4F46E5' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  vat_registered boolean not null default false,
  vat_mode text not null default 'off' check (vat_mode in ('off', 'exclusive', 'inclusive')),
  bank_name text,
  account_number text check (account_number is null or account_number ~ '^[0-9]{10}$'),
  account_name text,
  invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9-]{1,8}$'),
  next_number integer not null default 1 check (next_number > 0),
  default_due_days integer not null default 14 check (default_due_days between 0 and 365),
  default_template text not null default 'clean' check (default_template in ('clean', 'bold', 'classic')),
  default_notes text,
  reminders_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  email text,
  phone text,
  address text,
  tin text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_business_idx on public.clients (business_id, name);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  description text,
  unit_price_kobo bigint not null default 0 check (unit_price_kobo >= 0),
  vat_applicable boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_business_idx on public.items (business_id, name);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  public_id text not null unique default public.new_public_id(),
  number text,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'viewed', 'partial', 'paid', 'overdue', 'void')),
  issue_date date not null default current_date,
  due_date date not null default (current_date + 14),
  currency text not null default 'NGN' check (currency in ('NGN', 'USD', 'GBP', 'EUR')),
  template text not null default 'clean' check (template in ('clean', 'bold', 'classic')),
  vat_mode text not null default 'off' check (vat_mode in ('off', 'exclusive', 'inclusive')),
  subtotal_kobo bigint not null default 0,
  discount_kobo bigint not null default 0,
  vat_kobo bigint not null default 0,
  shipping_kobo bigint not null default 0,
  total_kobo bigint not null default 0,
  amount_paid_kobo bigint not null default 0,
  notes text,
  sent_at timestamptz,
  viewed_at timestamptz,
  paid_at timestamptz,
  voided_at timestamptz,
  -- NRS e-invoicing (Merchant Buyer Solution) fields, filled once integrated.
  irn text,
  einvoice_status text,
  qr_payload text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, number),
  check (due_date >= issue_date),
  check (amount_paid_kobo >= 0)
);
create index invoices_business_status_idx on public.invoices (business_id, status, due_date);
create index invoices_client_idx on public.invoices (client_id);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  position integer not null,
  description text not null check (char_length(description) between 1 and 300),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price_kobo bigint not null check (unit_price_kobo >= 0),
  vat_rate numeric(5, 2) not null default 0 check (vat_rate >= 0 and vat_rate <= 100),
  line_total_kobo bigint not null,
  vat_kobo bigint not null default 0
);
create index invoice_items_invoice_idx on public.invoice_items (invoice_id, position);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  amount_kobo bigint not null check (amount_kobo > 0),
  method text not null check (method in ('paystack', 'transfer', 'cash', 'pos', 'other')),
  provider_ref text unique,
  note text,
  paid_at timestamptz not null default now(),
  receipt_public_id text not null unique default public.new_public_id(),
  created_at timestamptz not null default now()
);
create index payments_invoice_idx on public.payments (invoice_id);

create table public.invoice_events (
  id bigint generated always as identity primary key,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  type text not null check (type in ('created', 'sent', 'viewed', 'reminded', 'paid', 'partial', 'voided', 'overdue')),
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index invoice_events_invoice_idx on public.invoice_events (invoice_id, created_at desc);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  scheduled_for date not null,
  channel text not null default 'email' check (channel in ('email', 'whatsapp')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'skipped', 'failed')),
  sent_at timestamptz,
  unique (invoice_id, scheduled_for, channel)
);
create index reminders_due_idx on public.reminders (status, scheduled_for);

create trigger businesses_touch before update on public.businesses for each row execute function public.touch_updated_at();
create trigger clients_touch before update on public.clients for each row execute function public.touch_updated_at();
create trigger items_touch before update on public.items for each row execute function public.touch_updated_at();
create trigger invoices_touch before update on public.invoices for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Immutability: once an invoice leaves draft, its content is frozen.
-- Only lifecycle fields may change; corrections go through void (and credit notes later).
-- ---------------------------------------------------------------------------

create or replace function public.guard_sent_invoice()
returns trigger language plpgsql as $$
begin
  if old.status <> 'draft' then
    if (new.client_id, new.number, new.issue_date, new.due_date, new.currency, new.template, new.vat_mode,
        new.subtotal_kobo, new.discount_kobo, new.vat_kobo, new.shipping_kobo, new.total_kobo, new.notes, new.business_id)
       is distinct from
       (old.client_id, old.number, old.issue_date, old.due_date, old.currency, old.template, old.vat_mode,
        old.subtotal_kobo, old.discount_kobo, old.vat_kobo, old.shipping_kobo, old.total_kobo, old.notes, old.business_id)
    then
      raise exception 'Invoice % has been sent and can no longer be edited', old.number using errcode = 'P0001';
    end if;
    if new.status = 'draft' then
      raise exception 'A sent invoice cannot return to draft' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create trigger invoices_guard before update on public.invoices for each row execute function public.guard_sent_invoice();

create or replace function public.guard_invoice_items()
returns trigger language plpgsql as $$
declare
  v_status text;
begin
  select status into v_status from public.invoices where id = coalesce(new.invoice_id, old.invoice_id);
  if v_status is not null and v_status <> 'draft' then
    raise exception 'Line items of a sent invoice cannot change' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

create trigger invoice_items_guard before insert or update or delete on public.invoice_items
  for each row execute function public.guard_invoice_items();

-- An invoice may only bill a client of the same business.
create or replace function public.check_invoice_client()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.client_id is not null and not exists (
    select 1 from public.clients where id = new.client_id and business_id = new.business_id
  ) then
    raise exception 'Client not found' using errcode = 'P0002';
  end if;
  return new;
end $$;

create trigger invoices_client_check before insert or update of client_id, business_id on public.invoices
  for each row execute function public.check_invoice_client();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

create or replace function public.my_business_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.businesses where owner_id = auth.uid()
$$;

alter table public.businesses enable row level security;
alter table public.clients enable row level security;
alter table public.items enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.invoice_events enable row level security;
alter table public.reminders enable row level security;

create policy "owner manages business" on public.businesses
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owner manages clients" on public.clients
  for all using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

create policy "owner manages items" on public.items
  for all using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

create policy "owner manages invoices" on public.invoices
  for all using (business_id = public.my_business_id()) with check (business_id = public.my_business_id());

create policy "owner manages invoice items" on public.invoice_items
  for all using (exists (select 1 from public.invoices i where i.id = invoice_id and i.business_id = public.my_business_id()))
  with check (exists (select 1 from public.invoices i where i.id = invoice_id and i.business_id = public.my_business_id()));

-- Payments, events and reminders are written by security-definer functions or the service role only.
create policy "owner reads payments" on public.payments
  for select using (exists (select 1 from public.invoices i where i.id = invoice_id and i.business_id = public.my_business_id()));

create policy "owner reads events" on public.invoice_events
  for select using (exists (select 1 from public.invoices i where i.id = invoice_id and i.business_id = public.my_business_id()));

-- Owners may log a manual reminder they just sent; nothing else.
create policy "owner logs manual reminders" on public.invoice_events
  for insert with check (
    type = 'reminded'
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.business_id = public.my_business_id())
  );

create policy "owner reads reminders" on public.reminders
  for select using (exists (select 1 from public.invoices i where i.id = invoice_id and i.business_id = public.my_business_id()));

-- ---------------------------------------------------------------------------
-- Lifecycle functions
-- ---------------------------------------------------------------------------

-- Assigns the next number atomically, freezes the invoice, schedules reminders.
create or replace function public.send_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invoices;
  v_biz public.businesses;
  v_number text;
begin
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if v_inv.id is null or v_inv.business_id is distinct from public.my_business_id() then
    raise exception 'Invoice not found' using errcode = 'P0002';
  end if;

  if v_inv.status <> 'draft' then
    return v_inv; -- already sent: sending again is a no-op
  end if;

  if not exists (select 1 from public.invoice_items where invoice_id = p_invoice_id) then
    raise exception 'Add at least one line item before sending' using errcode = 'P0001';
  end if;

  update public.businesses
     set next_number = next_number + 1
   where id = v_inv.business_id
  returning * into v_biz;

  v_number := v_biz.invoice_prefix || '-' || lpad((v_biz.next_number - 1)::text, 4, '0');

  update public.invoices
     set number = v_number, status = 'sent', sent_at = now()
   where id = p_invoice_id
  returning * into v_inv;

  insert into public.invoice_events (invoice_id, type, meta) values (p_invoice_id, 'sent', jsonb_build_object('number', v_number));

  if v_biz.reminders_enabled then
    insert into public.reminders (invoice_id, scheduled_for)
    select p_invoice_id, d::date
      from unnest(array[v_inv.due_date - 1, v_inv.due_date, v_inv.due_date + 3, v_inv.due_date + 7]) as d
     where d::date > current_date
    on conflict do nothing;
  end if;

  return v_inv;
end $$;

-- Records a payment. Owners can record manual payments; the service role records Paystack payments.
-- Idempotent on provider_ref.
create or replace function public.record_payment(
  p_invoice_id uuid,
  p_amount_kobo bigint,
  p_method text,
  p_provider_ref text default null,
  p_note text default null,
  p_paid_at timestamptz default now()
)
returns public.payments
language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invoices;
  v_pay public.payments;
  v_paid bigint;
begin
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if v_inv.id is null then
    raise exception 'Invoice not found' using errcode = 'P0002';
  end if;
  if coalesce(auth.role(), '') <> 'service_role' and v_inv.business_id is distinct from public.my_business_id() then
    raise exception 'Invoice not found' using errcode = 'P0002';
  end if;
  if v_inv.status in ('draft', 'void') then
    raise exception 'Payments can only be recorded on sent invoices' using errcode = 'P0001';
  end if;
  if p_amount_kobo <= 0 then
    raise exception 'Amount must be more than zero' using errcode = 'P0001';
  end if;

  if p_provider_ref is not null then
    select * into v_pay from public.payments where provider_ref = p_provider_ref;
    if v_pay.id is not null then
      return v_pay; -- already recorded (webhook retry or callback + webhook race)
    end if;
  end if;

  insert into public.payments (invoice_id, amount_kobo, method, provider_ref, note, paid_at)
  values (p_invoice_id, p_amount_kobo, p_method, p_provider_ref, p_note, coalesce(p_paid_at, now()))
  returning * into v_pay;

  v_paid := v_inv.amount_paid_kobo + p_amount_kobo;

  update public.invoices
     set amount_paid_kobo = v_paid,
         status = case when v_paid >= total_kobo then 'paid' else 'partial' end,
         paid_at = case when v_paid >= total_kobo then coalesce(p_paid_at, now()) else null end
   where id = p_invoice_id;

  insert into public.invoice_events (invoice_id, type, meta)
  values (p_invoice_id, case when v_paid >= v_inv.total_kobo then 'paid' else 'partial' end,
          jsonb_build_object('amount_kobo', p_amount_kobo, 'method', p_method, 'payment_id', v_pay.id));

  if v_paid >= v_inv.total_kobo then
    update public.reminders set status = 'skipped' where invoice_id = p_invoice_id and status = 'pending';
  end if;

  return v_pay;
end $$;

-- Undo for a manual payment recorded by mistake. Paystack payments cannot be undone here.
create or replace function public.delete_manual_payment(p_payment_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_pay public.payments;
  v_inv public.invoices;
  v_paid bigint;
begin
  select * into v_pay from public.payments where id = p_payment_id;
  select * into v_inv from public.invoices where id = v_pay.invoice_id for update;
  if v_pay.id is null or v_inv.business_id is distinct from public.my_business_id() then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if v_pay.method = 'paystack' then
    raise exception 'Online payments cannot be removed' using errcode = 'P0001';
  end if;

  delete from public.payments where id = p_payment_id;
  v_paid := greatest(0, v_inv.amount_paid_kobo - v_pay.amount_kobo);

  update public.invoices
     set amount_paid_kobo = v_paid,
         paid_at = null,
         status = case
           when v_paid >= total_kobo then 'paid'
           when v_paid > 0 then 'partial'
           when due_date < current_date then 'overdue'
           when viewed_at is not null then 'viewed'
           else 'sent' end
   where id = v_inv.id;
end $$;

create or replace function public.void_invoice(p_invoice_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invoices;
begin
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if v_inv.id is null or v_inv.business_id is distinct from public.my_business_id() then
    raise exception 'Invoice not found' using errcode = 'P0002';
  end if;
  if v_inv.status = 'draft' then
    delete from public.invoices where id = p_invoice_id; -- drafts are simply discarded
    return;
  end if;
  if v_inv.amount_paid_kobo > 0 then
    raise exception 'An invoice with payments cannot be voided' using errcode = 'P0001';
  end if;
  update public.invoices set status = 'void', voided_at = now() where id = p_invoice_id;
  update public.reminders set status = 'skipped' where invoice_id = p_invoice_id and status = 'pending';
  insert into public.invoice_events (invoice_id, type) values (p_invoice_id, 'voided');
end $$;

-- ---------------------------------------------------------------------------
-- Public (customer-facing) reads. These return only fields that are safe to show a customer.
-- ---------------------------------------------------------------------------

create or replace function public.get_public_invoice(p_public_id text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'invoice', jsonb_build_object(
      'id', i.id, 'public_id', i.public_id, 'number', i.number, 'status', i.status,
      'issue_date', i.issue_date, 'due_date', i.due_date, 'currency', i.currency, 'template', i.template,
      'vat_mode', i.vat_mode, 'subtotal_kobo', i.subtotal_kobo, 'discount_kobo', i.discount_kobo,
      'vat_kobo', i.vat_kobo, 'shipping_kobo', i.shipping_kobo, 'total_kobo', i.total_kobo,
      'amount_paid_kobo', i.amount_paid_kobo, 'notes', i.notes, 'paid_at', i.paid_at, 'irn', i.irn),
    'business', jsonb_build_object(
      'name', b.name, 'email', b.email, 'phone', b.phone, 'address', b.address, 'rc_number', b.rc_number,
      'tin', b.tin, 'logo_url', b.logo_url, 'brand_color', b.brand_color, 'bank_name', b.bank_name,
      'account_number', b.account_number, 'account_name', b.account_name),
    'client', case when c.id is null then null else jsonb_build_object(
      'name', c.name, 'email', c.email, 'phone', c.phone, 'address', c.address, 'tin', c.tin) end,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'description', it.description, 'quantity', it.quantity, 'unit_price_kobo', it.unit_price_kobo,
        'vat_rate', it.vat_rate, 'line_total_kobo', it.line_total_kobo) order by it.position)
      from public.invoice_items it where it.invoice_id = i.id), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'amount_kobo', p.amount_kobo, 'method', p.method, 'paid_at', p.paid_at,
        'receipt_public_id', p.receipt_public_id) order by p.paid_at)
      from public.payments p where p.invoice_id = i.id), '[]'::jsonb)
  )
  from public.invoices i
  join public.businesses b on b.id = i.business_id
  left join public.clients c on c.id = i.client_id
  where i.public_id = p_public_id and i.status <> 'draft'
$$;

create or replace function public.get_public_receipt(p_receipt_id text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'payment', jsonb_build_object(
      'amount_kobo', p.amount_kobo, 'method', p.method, 'provider_ref', p.provider_ref,
      'paid_at', p.paid_at, 'receipt_public_id', p.receipt_public_id),
    'invoice', jsonb_build_object(
      'public_id', i.public_id, 'number', i.number, 'currency', i.currency, 'total_kobo', i.total_kobo,
      'amount_paid_kobo', i.amount_paid_kobo, 'status', i.status),
    'business', jsonb_build_object(
      'name', b.name, 'email', b.email, 'phone', b.phone, 'address', b.address,
      'logo_url', b.logo_url, 'brand_color', b.brand_color),
    'client', case when c.id is null then null else jsonb_build_object('name', c.name, 'email', c.email) end
  )
  from public.payments p
  join public.invoices i on i.id = p.invoice_id
  join public.businesses b on b.id = i.business_id
  left join public.clients c on c.id = i.client_id
  where p.receipt_public_id = p_receipt_id
$$;

-- Records the first customer view. Views by the business owner are ignored.
create or replace function public.mark_invoice_viewed(p_public_id text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invoices;
begin
  select * into v_inv from public.invoices where public_id = p_public_id for update;
  if v_inv.id is null or v_inv.status = 'draft' then
    return;
  end if;
  if auth.uid() is not null and v_inv.business_id = public.my_business_id() then
    return;
  end if;
  if v_inv.viewed_at is null then
    update public.invoices
       set viewed_at = now(),
           status = case when status = 'sent' then 'viewed' else status end
     where id = v_inv.id;
    insert into public.invoice_events (invoice_id, type) values (v_inv.id, 'viewed');
  end if;
end $$;

-- Daily job: flags overdue invoices. Run by the cron route with the service role.
create or replace function public.flag_overdue_invoices()
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  with flagged as (
    update public.invoices
       set status = 'overdue'
     where status in ('sent', 'viewed') and due_date < current_date
    returning id
  ), ev as (
    insert into public.invoice_events (invoice_id, type) select id, 'overdue' from flagged
  )
  select count(*) into v_count from flagged;
  return v_count;
end $$;

revoke all on function public.flag_overdue_invoices() from public, anon, authenticated;
grant execute on function public.flag_overdue_invoices() to service_role;
revoke all on function public.record_payment(uuid, bigint, text, text, text, timestamptz) from public, anon;
grant execute on function public.record_payment(uuid, bigint, text, text, text, timestamptz) to authenticated, service_role;
revoke all on function public.send_invoice(uuid) from public, anon;
grant execute on function public.send_invoice(uuid) to authenticated;
revoke all on function public.void_invoice(uuid) from public, anon;
grant execute on function public.void_invoice(uuid) to authenticated;
revoke all on function public.delete_manual_payment(uuid) from public, anon;
grant execute on function public.delete_manual_payment(uuid) to authenticated;
grant execute on function public.get_public_invoice(text) to anon, authenticated;
grant execute on function public.get_public_receipt(text) to anon, authenticated;
grant execute on function public.mark_invoice_viewed(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: public bucket for logos, one folder per business.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy "logos are public" on storage.objects for select using (bucket_id = 'logos');

create policy "owner uploads own logo" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = public.my_business_id()::text);

create policy "owner updates own logo" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = public.my_business_id()::text);

create policy "owner deletes own logo" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = public.my_business_id()::text);
