-- Four more invoice templates: modern, minimal, elegant, corporate.
alter table public.businesses drop constraint if exists businesses_default_template_check;
alter table public.businesses add constraint businesses_default_template_check
  check (default_template in ('clean', 'bold', 'classic', 'modern', 'minimal', 'elegant', 'corporate'));

-- Sent invoices are frozen by a trigger, but the template column itself never changes here,
-- so widening the allowed values is safe for existing rows.
alter table public.invoices drop constraint if exists invoices_template_check;
alter table public.invoices add constraint invoices_template_check
  check (template in ('clean', 'bold', 'classic', 'modern', 'minimal', 'elegant', 'corporate'));
