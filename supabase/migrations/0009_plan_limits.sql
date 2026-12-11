-- Plan limits, enforced in the database.
-- free (0): 1 card, 50 contacts, Portrait/Classic layouts, page backgrounds only (no brand colour, logo or cover), no integrations, no team.
-- premium (1): 5 cards, unlimited contacts, every design option.
-- pro (2): + integrations (Odoo, webhooks).
-- business (3, also legacy teams/odoo): + team invites and events.
-- enterprise (4): everything.
alter table public.orgs drop constraint if exists orgs_plan_check;
alter table public.orgs add constraint orgs_plan_check check (plan in ('free','premium','pro','business','enterprise','teams','odoo'));
alter table public.orgs add column if not exists missed_contacts int not null default 0;

create or replace function public.plan_rank(p text) returns int language sql immutable as $$
  select case p when 'free' then 0 when 'premium' then 1 when 'pro' then 2 when 'business' then 3 when 'teams' then 3 when 'odoo' then 3 when 'enterprise' then 4 else 0 end
$$;
create or replace function public.org_rank(p_org uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select public.plan_rank(plan) from orgs where id = p_org), 0)
$$;
grant execute on function public.plan_rank(text) to anon, authenticated;
grant execute on function public.org_rank(uuid) to authenticated;

create or replace function public.need_plan(p_org uuid, p_rank int, p_what text) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if public.org_rank(p_org) < p_rank then raise exception 'upgrade_required:%', p_what using errcode = 'P0001'; end if;
end $$;

-- cards: count per plan + design options
create or replace function public.cards_plan_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare r int := public.org_rank(new.org_id);
begin
  if r >= 1 then return new; end if;
  if tg_op = 'INSERT' then
    if (select count(*) from cards where org_id = new.org_id) >= 1 then raise exception 'upgrade_required:cards'; end if;
  end if;
  if new.accent is distinct from (case when tg_op = 'UPDATE' then old.accent else '' end) and coalesce(new.accent, '') <> '' then raise exception 'upgrade_required:colour'; end if;
  if new.layout is distinct from (case when tg_op = 'UPDATE' then old.layout else 'framed' end) and new.layout not in ('framed','classic') then raise exception 'upgrade_required:layout'; end if;
  if new.logo_path is not null and new.logo_path is distinct from (case when tg_op = 'UPDATE' then old.logo_path end) then raise exception 'upgrade_required:logo'; end if;
  if new.cover_path is not null and new.cover_path is distinct from (case when tg_op = 'UPDATE' then old.cover_path end) then raise exception 'upgrade_required:cover'; end if;
  return new;
end $$;
drop trigger if exists cards_plan_guard on public.cards;
create trigger cards_plan_guard before insert or update on public.cards for each row execute function public.cards_plan_guard();

-- company logo on the workspace is a Premium feature too
create or replace function public.orgs_plan_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.plan_rank(new.plan) < 1 and new.logo_path is not null and new.logo_path is distinct from old.logo_path and new.plan = old.plan then
    raise exception 'upgrade_required:logo';
  end if;
  return new;
end $$;
drop trigger if exists orgs_plan_guard on public.orgs;
create trigger orgs_plan_guard before update on public.orgs for each row execute function public.orgs_plan_guard();

-- contacts: 50 on Free. A visitor's details sent from the card are not refused (they see a normal thank-you);
-- they are counted so the owner can see what they missed.
create or replace function public.leads_plan_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.org_rank(new.org_id) >= 1 then return new; end if;
  if (select count(*) from leads where org_id = new.org_id) >= 50 then
    if new.source = 'swap' then
      update orgs set missed_contacts = missed_contacts + 1 where id = new.org_id;
      return null;
    end if;
    raise exception 'upgrade_required:contacts';
  end if;
  return new;
end $$;
drop trigger if exists leads_plan_guard on public.leads;
create trigger leads_plan_guard before insert on public.leads for each row execute function public.leads_plan_guard();

-- integrations: Pro and up
create or replace function public.settings_plan_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.org_rank(new.org_id) >= 2 then return new; end if;
  if (new.webhook_url is distinct from old.webhook_url and new.webhook_url <> '')
     or (new.odoo_url is distinct from old.odoo_url and coalesce(new.odoo_url, '') <> '')
     or (new.auto_odoo and not old.auto_odoo) then
    raise exception 'upgrade_required:integrations';
  end if;
  return new;
end $$;
drop trigger if exists settings_plan_guard on public.org_settings;
create trigger settings_plan_guard before update on public.org_settings for each row execute function public.settings_plan_guard();

-- the lead webhook only fires on Pro and up
create or replace function public.fire_lead_webhook() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  if public.org_rank(new.org_id) < 2 then return new; end if;
  select webhook_url into u from org_settings where org_id = new.org_id;
  if coalesce(u, '') <> '' and to_regnamespace('net') is not null then
    perform net.http_post(url := u, body := public.lead_payload(new), headers := '{"Content-Type":"application/json","User-Agent":"Wasla-Webhook"}'::jsonb);
  end if;
  return new;
exception when others then
  return new;
end $$;

-- team invites and events: Business and up
create or replace function public.team_plan_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.need_plan(new.org_id, 3, case tg_table_name when 'events' then 'events' else 'team' end);
  return new;
end $$;
drop trigger if exists invites_plan_guard on public.invites;
create trigger invites_plan_guard before insert on public.invites for each row execute function public.team_plan_guard();
drop trigger if exists events_plan_guard on public.events;
create trigger events_plan_guard before insert on public.events for each row execute function public.team_plan_guard();

create or replace function public.set_odoo_key(p_org uuid, p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(p_org) then raise exception 'forbidden'; end if;
  perform public.need_plan(p_org, 2, 'integrations');
  insert into org_secrets(org_id, odoo_key, updated_at) values (p_org, nullif(trim(p_key),''), now())
  on conflict (org_id) do update set odoo_key = excluded.odoo_key, updated_at = now();
end $$;

create or replace function public.test_webhook(p_org uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  if not public.is_admin(p_org) then raise exception 'forbidden'; end if;
  perform public.need_plan(p_org, 2, 'integrations');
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

-- what the dashboard needs to show limits
create or replace function public.plan_usage(p_org uuid) returns json
language sql stable security definer set search_path = public as $$
  select case when public.is_member(p_org) then json_build_object(
    'plan', o.plan, 'rank', public.plan_rank(o.plan),
    'cards', (select count(*) from cards where org_id = o.id),
    'contacts', (select count(*) from leads where org_id = o.id),
    'missed', o.missed_contacts) end
  from orgs o where o.id = p_org
$$;
grant execute on function public.plan_usage(uuid) to authenticated;
