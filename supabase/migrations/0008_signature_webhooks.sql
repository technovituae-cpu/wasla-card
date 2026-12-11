-- Email signature settings per card, and a webhook that sends every new contact to Zapier, Make, n8n or any HTTPS endpoint.
alter table public.cards add column if not exists signature jsonb not null default '{}'::jsonb;
alter table public.cards drop constraint if exists cards_signature_check;
alter table public.cards add constraint cards_signature_check check (jsonb_typeof(signature) = 'object' and length(signature::text) <= 6000);
grant update (signature) on public.cards to authenticated;

alter table public.org_settings add column if not exists webhook_url text not null default '';
alter table public.org_settings drop constraint if exists org_settings_webhook_check;
alter table public.org_settings add constraint org_settings_webhook_check check (webhook_url = '' or (webhook_url ~ '^https://[^[:space:]]+$' and length(webhook_url) <= 500));

-- pg_net is available on Supabase; elsewhere (local tests) the webhook simply stays off.
do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net not available'; end $$;

create or replace function public.lead_payload(l public.leads) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'event', 'contact.created', 'id', l.id, 'created_at', l.created_at, 'source', l.source,
    'first_name', l.first_name, 'last_name', l.last_name, 'full_name', trim(l.first_name || ' ' || l.last_name),
    'company', l.company, 'title', l.title, 'phone', l.phone, 'phone2', l.phone2, 'email', l.email, 'website', l.website,
    'interests', to_jsonb(l.interests), 'notes', l.notes, 'consent', l.consent, 'status', l.status,
    'card', (select c.slug from cards c where c.id = l.card_id),
    'met_by', (select u.email from auth.users u where u.id = l.owner_id),
    'event_name', (select e.name from events e where e.id = l.event_id),
    'workspace', (select o.name from orgs o where o.id = l.org_id))
$$;
revoke all on function public.lead_payload(public.leads) from public, anon, authenticated;

create or replace function public.fire_lead_webhook() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  select webhook_url into u from org_settings where org_id = new.org_id;
  if coalesce(u, '') <> '' and to_regnamespace('net') is not null then
    perform net.http_post(url := u, body := public.lead_payload(new), headers := '{"Content-Type":"application/json","User-Agent":"Wasla-Webhook"}'::jsonb);
  end if;
  return new;
exception when others then
  return new; -- a broken webhook must never block saving a contact
end $$;
drop trigger if exists leads_webhook on public.leads;
create trigger leads_webhook after insert on public.leads for each row execute function public.fire_lead_webhook();

create or replace function public.test_webhook(p_org uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  if not public.is_admin(p_org) then raise exception 'forbidden'; end if;
  select webhook_url into u from org_settings where org_id = p_org;
  if coalesce(u, '') = '' then raise exception 'no_webhook'; end if;
  if to_regnamespace('net') is null then raise exception 'webhook_unavailable'; end if;
  perform net.http_post(url := u, headers := '{"Content-Type":"application/json","User-Agent":"Wasla-Webhook"}'::jsonb, body := jsonb_build_object(
    'event', 'contact.created', 'test', true, 'id', gen_random_uuid(), 'created_at', now(), 'source', 'swap',
    'first_name', 'Omar', 'last_name', 'Haddad', 'full_name', 'Omar Haddad', 'company', 'Example Trading LLC', 'title', 'Procurement Manager',
    'phone', '+971500000000', 'phone2', '', 'email', 'omar@example.com', 'website', 'example.com', 'interests', '["A demo"]'::jsonb,
    'notes', 'This is a test contact from Wasla.', 'consent', true, 'status', 'new', 'card', null, 'met_by', null, 'event_name', 'GITEX Global 2026',
    'workspace', (select name from orgs where id = p_org)));
  return json_build_object('ok', true);
end $$;
grant execute on function public.test_webhook(uuid) to authenticated;
