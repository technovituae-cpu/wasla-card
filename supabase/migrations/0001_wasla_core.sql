-- Wasla core schema: organisations, members, cards, events, leads, analytics, storage, public functions.
-- Run once in the Supabase SQL editor of the 'wasla' project.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 1 and 120),
  logo_path   text,
  plan        text not null default 'free' check (plan in ('free','pro','teams','odoo')),
  seats       int  not null default 1,
  brand       jsonb not null default '{}'::jsonb,           -- {accent, backdrop}
  stripe_customer text,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  org_id   uuid not null references public.orgs(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  role     text not null default 'member' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists members_user_idx on public.members(user_id);

create table if not exists public.invites (
  code      text primary key default encode(gen_random_bytes(9),'hex'),
  org_id    uuid not null references public.orgs(id) on delete cascade,
  role      text not null default 'member' check (role in ('admin','member')),
  email     text,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '14 days',
  used_by   uuid references auth.users(id),
  used_at   timestamptz
);

create table if not exists public.events (
  id        uuid primary key default gen_random_uuid(),
  org_id    uuid not null references public.orgs(id) on delete cascade,
  name      text not null,
  location  text,
  starts_on date,
  ends_on   date,
  active    boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.cards (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  slug        text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  published   boolean not null default true,
  first_name  text not null default '',
  last_name   text not null default '',
  name_ar     text not null default '',
  title       text not null default '',
  title_ar    text not null default '',
  company     text not null default '',
  company_ar  text not null default '',
  phone       text not null default '',
  whatsapp    text not null default '',
  email       text not null default '',
  website     text not null default '',
  linkedin    text not null default '',
  address     text not null default '',
  bio         text not null default '',
  bio_ar      text not null default '',
  photo_path  text,
  layout      text not null default 'framed' check (layout in ('framed','full')),
  status_line text not null default '',
  status_line_ar text not null default '',
  guide_label text not null default '',
  guide_url   text not null default '',
  event_id    uuid references public.events(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cards_org_idx on public.cards(org_id);
create index if not exists cards_user_idx on public.cards(user_id);

create table if not exists public.leads (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.orgs(id) on delete cascade,
  card_id     uuid references public.cards(id) on delete set null,
  owner_id    uuid references auth.users(id) on delete set null,   -- the rep who met them
  event_id    uuid references public.events(id) on delete set null,
  source      text not null check (source in ('swap','scan','qr','manual')),
  first_name  text not null default '',
  last_name   text not null default '',
  company     text not null default '',
  title       text not null default '',
  phone       text not null default '',
  phone2      text not null default '',
  email       text not null default '',
  website     text not null default '',
  interests   text[] not null default '{}',
  notes       text not null default '',
  card_image_path text,
  consent     boolean not null default false,
  status      text not null default 'new' check (status in ('new','contacted','hot','won','lost')),
  wa_sent_at    timestamptz,
  email_sent_at timestamptz,
  odoo_id       bigint,
  odoo_synced_at timestamptz,
  odoo_error    text,
  created_at  timestamptz not null default now()
);
create index if not exists leads_org_idx on public.leads(org_id, created_at desc);
create index if not exists leads_card_idx on public.leads(card_id);

create table if not exists public.card_events (
  id         bigserial primary key,
  card_id    uuid not null references public.cards(id) on delete cascade,
  org_id     uuid not null references public.orgs(id) on delete cascade,
  kind       text not null check (kind in ('view','save','qr','swap','wallet')),
  created_at timestamptz not null default now()
);
create index if not exists card_events_card_idx on public.card_events(card_id, created_at desc);
create index if not exists card_events_org_idx on public.card_events(org_id, created_at desc);

-- Integration settings. Secrets live in org_secrets, which no client can read.
create table if not exists public.org_settings (
  org_id      uuid primary key references public.orgs(id) on delete cascade,
  odoo_url    text not null default '',
  odoo_db     text not null default '',
  odoo_login  text not null default '',
  odoo_tag    text not null default 'Wasla',
  auto_odoo   boolean not null default false,
  auto_email  boolean not null default false,
  auto_whatsapp boolean not null default false,
  reminder_days int not null default 2,
  email_subject text not null default 'Great meeting you',
  email_body  text not null default '',
  wa_template text not null default '',
  updated_at  timestamptz not null default now()
);
create table if not exists public.org_secrets (
  org_id      uuid primary key references public.orgs(id) on delete cascade,
  odoo_key    text,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- helpers
create or replace function public.is_member(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from members where org_id = o and user_id = auth.uid())
$$;
create or replace function public.is_admin(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from members where org_id = o and user_id = auth.uid() and role in ('owner','admin'))
$$;

create or replace function public.touch_updated() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists cards_touch on public.cards;
create trigger cards_touch before update on public.cards for each row execute function public.touch_updated();

-- ---------------------------------------------------------------- row level security
alter table public.orgs enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.events enable row level security;
alter table public.cards enable row level security;
alter table public.leads enable row level security;
alter table public.card_events enable row level security;
alter table public.org_settings enable row level security;
alter table public.org_secrets enable row level security;

drop policy if exists orgs_read on public.orgs;
create policy orgs_read on public.orgs for select using (public.is_member(id));
drop policy if exists orgs_update on public.orgs;
create policy orgs_update on public.orgs for update using (public.is_admin(id)) with check (public.is_admin(id));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select using (public.is_member(org_id));
drop policy if exists members_admin on public.members;
create policy members_admin on public.members for update using (public.is_admin(org_id)) with check (public.is_admin(org_id));
drop policy if exists members_remove on public.members;
create policy members_remove on public.members for delete using (public.is_admin(org_id) and role <> 'owner');

drop policy if exists invites_admin on public.invites;
create policy invites_admin on public.invites for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));

drop policy if exists events_read on public.events;
create policy events_read on public.events for select using (public.is_member(org_id));
drop policy if exists events_write on public.events;
create policy events_write on public.events for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));

drop policy if exists cards_read on public.cards;
create policy cards_read on public.cards for select using (public.is_member(org_id));
drop policy if exists cards_own_update on public.cards;
create policy cards_own_update on public.cards for update
  using (user_id = auth.uid() or public.is_admin(org_id))
  with check (user_id = auth.uid() or public.is_admin(org_id));
drop policy if exists cards_admin_insert on public.cards;
create policy cards_admin_insert on public.cards for insert with check (public.is_admin(org_id));
drop policy if exists cards_admin_delete on public.cards;
create policy cards_admin_delete on public.cards for delete using (public.is_admin(org_id));

-- Members see their own leads; admins see the whole organisation's.
drop policy if exists leads_read on public.leads;
create policy leads_read on public.leads for select using (owner_id = auth.uid() or public.is_admin(org_id));
drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads for insert with check (public.is_member(org_id) and owner_id = auth.uid());
drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update using (owner_id = auth.uid() or public.is_admin(org_id)) with check (owner_id = auth.uid() or public.is_admin(org_id));
drop policy if exists leads_delete on public.leads;
create policy leads_delete on public.leads for delete using (owner_id = auth.uid() or public.is_admin(org_id));

drop policy if exists card_events_read on public.card_events;
create policy card_events_read on public.card_events for select using (public.is_member(org_id));

drop policy if exists settings_read on public.org_settings;
create policy settings_read on public.org_settings for select using (public.is_member(org_id));
drop policy if exists settings_write on public.org_settings;
create policy settings_write on public.org_settings for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));
-- org_secrets: no client policies at all (service role only); written through set_odoo_key().

grant select, insert, update, delete on public.orgs, public.members, public.invites, public.events, public.cards, public.leads, public.org_settings to authenticated;
grant select on public.card_events to authenticated;
grant usage, select on sequence public.card_events_id_seq to authenticated;

-- ---------------------------------------------------------------- onboarding & team
create or replace function public.create_workspace(p_org text, p_slug text, p_first text, p_last text, p_title text default '', p_email text default '')
returns json language plpgsql security definer set search_path = public as $$
declare o uuid; c uuid; s text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  s := lower(trim(p_slug));
  if exists(select 1 from cards where slug = s) then raise exception 'slug_taken'; end if;
  insert into orgs(name, created_by) values (coalesce(nullif(trim(p_org),''),'My company'), auth.uid()) returning id into o;
  insert into members(org_id, user_id, role) values (o, auth.uid(), 'owner');
  insert into org_settings(org_id) values (o);
  insert into cards(org_id, user_id, slug, first_name, last_name, title, company, email)
    values (o, auth.uid(), s, coalesce(p_first,''), coalesce(p_last,''), coalesce(p_title,''), coalesce(nullif(trim(p_org),''),''), coalesce(p_email,''))
    returning id into c;
  return json_build_object('org_id', o, 'card_id', c, 'slug', s);
end $$;

create or replace function public.slug_available(p_slug text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(trim(p_slug)) ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' and not exists(select 1 from cards where slug = lower(trim(p_slug)))
$$;

create or replace function public.accept_invite(p_code text, p_slug text, p_first text, p_last text, p_title text default '', p_email text default '')
returns json language plpgsql security definer set search_path = public as $$
declare i invites; c uuid; s text; seats_used int; o orgs;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into i from invites where code = p_code and used_at is null and expires_at > now() for update;
  if not found then raise exception 'invite_invalid'; end if;
  select * into o from orgs where id = i.org_id;
  select count(*) into seats_used from members where org_id = i.org_id;
  if seats_used >= greatest(o.seats,1) then raise exception 'no_seats'; end if;
  s := lower(trim(p_slug));
  if exists(select 1 from cards where slug = s) then raise exception 'slug_taken'; end if;
  insert into members(org_id, user_id, role) values (i.org_id, auth.uid(), i.role) on conflict do nothing;
  insert into cards(org_id, user_id, slug, first_name, last_name, title, company, company_ar, email)
    values (i.org_id, auth.uid(), s, coalesce(p_first,''), coalesce(p_last,''), coalesce(p_title,''), o.name, '', coalesce(p_email,''))
    returning id into c;
  update invites set used_by = auth.uid(), used_at = now() where code = p_code;
  return json_build_object('org_id', i.org_id, 'card_id', c, 'slug', s);
end $$;

create or replace function public.invite_info(p_code text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('org', o.name, 'role', i.role)
  from invites i join orgs o on o.id = i.org_id
  where i.code = p_code and i.used_at is null and i.expires_at > now()
$$;

-- ---------------------------------------------------------------- public card functions (anyone with the link)
create or replace function public.public_card(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'slug', c.slug, 'first_name', c.first_name, 'last_name', c.last_name, 'name_ar', c.name_ar,
    'title', c.title, 'title_ar', c.title_ar, 'company', c.company, 'company_ar', c.company_ar,
    'phone', c.phone, 'whatsapp', c.whatsapp, 'email', c.email, 'website', c.website, 'linkedin', c.linkedin,
    'address', c.address, 'bio', c.bio, 'bio_ar', c.bio_ar, 'photo_path', c.photo_path, 'layout', c.layout,
    'status_line', c.status_line, 'status_line_ar', c.status_line_ar, 'guide_label', c.guide_label, 'guide_url', c.guide_url,
    'org_name', o.name, 'org_logo', o.logo_path, 'plan', o.plan,
    'event', (select json_build_object('name', e.name, 'location', e.location, 'starts_on', e.starts_on, 'ends_on', e.ends_on) from events e where e.id = c.event_id and e.active))
  from cards c join orgs o on o.id = c.org_id
  where c.slug = lower(p_slug) and c.published
$$;

create or replace function public.log_card_event(p_slug text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare c cards;
begin
  if p_kind not in ('view','save','qr','wallet') then return; end if;
  select * into c from cards where slug = lower(p_slug) and published;
  if not found then return; end if;
  -- simple flood guard: at most 300 events per card per minute
  if (select count(*) from card_events where card_id = c.id and created_at > now() - interval '1 minute') > 300 then return; end if;
  insert into card_events(card_id, org_id, kind) values (c.id, c.org_id, p_kind);
end $$;

create or replace function public.submit_swap(p_slug text, p jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare c cards; l uuid; nm text; fn text; ln text; ints text[];
begin
  select * into c from cards where slug = lower(p_slug) and published;
  if not found then raise exception 'card_not_found'; end if;
  nm := left(trim(coalesce(p->>'name','')), 120);
  if nm = '' or (coalesce(trim(p->>'phone'),'') = '' and coalesce(trim(p->>'email'),'') = '') then raise exception 'missing_fields'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'consent_required'; end if;
  if (select count(*) from leads where card_id = c.id and source = 'swap' and created_at > now() - interval '1 minute') >= 20 then raise exception 'rate_limited'; end if;
  fn := split_part(nm, ' ', 1); ln := nullif(trim(substr(nm, length(fn) + 1)), '');
  select coalesce(array_agg(left(x,40)), '{}') into ints from (select jsonb_array_elements_text(coalesce(p->'interests','[]'::jsonb)) x limit 8) t;
  insert into leads(org_id, card_id, owner_id, event_id, source, first_name, last_name, company, title, phone, email, interests, notes, consent)
  values (c.org_id, c.id, c.user_id, c.event_id, 'swap', fn, coalesce(ln,''),
          left(coalesce(p->>'company',''),120), left(coalesce(p->>'role',''),120), left(coalesce(p->>'phone',''),40),
          left(lower(coalesce(p->>'email','')),160), ints, left(coalesce(p->>'note',''),1000), true)
  returning id into l;
  insert into card_events(card_id, org_id, kind) values (c.id, c.org_id, 'swap');
  return json_build_object('ok', true, 'lead_id', l);
end $$;

-- ---------------------------------------------------------------- dashboard stats
create or replace function public.org_stats(p_org uuid, p_from timestamptz default now() - interval '30 days')
returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not public.is_member(p_org) then raise exception 'forbidden'; end if;
  select json_build_object(
    'leads',       (select count(*) from leads where org_id = p_org and created_at >= p_from and (owner_id = auth.uid() or public.is_admin(p_org))),
    'views',       (select count(*) from card_events where org_id = p_org and kind = 'view' and created_at >= p_from),
    'saves',       (select count(*) from card_events where org_id = p_org and kind = 'save' and created_at >= p_from),
    'swaps',       (select count(*) from card_events where org_id = p_org and kind = 'swap' and created_at >= p_from),
    'followed',    (select count(*) from leads where org_id = p_org and created_at >= p_from and (wa_sent_at is not null or email_sent_at is not null)),
    'in_odoo',     (select count(*) from leads where org_id = p_org and created_at >= p_from and odoo_id is not null),
    'by_day',      (select coalesce(json_agg(json_build_object('day', d, 'swap', s, 'scan', sc, 'qr', q) order by d), '[]'::json) from (
                      select date_trunc('day', created_at)::date d,
                             count(*) filter (where source='swap') s, count(*) filter (where source='scan') sc, count(*) filter (where source in ('qr','manual')) q
                      from leads where org_id = p_org and created_at >= p_from group by 1) t),
    'interests',   (select coalesce(json_agg(json_build_object('name', i, 'n', n) order by n desc), '[]'::json) from (
                      select unnest(interests) i, count(*) n from leads where org_id = p_org and created_at >= p_from group by 1 limit 8) t),
    'reps',        (select coalesce(json_agg(json_build_object('name', nm, 'n', n) order by n desc), '[]'::json) from (
                      select coalesce(nullif(trim(c.first_name||' '||c.last_name),''),'—') nm, count(l.*) n
                      from cards c left join leads l on l.owner_id = c.user_id and l.org_id = p_org and l.created_at >= p_from
                      where c.org_id = p_org group by 1 order by 2 desc limit 10) t)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------- integrations
create or replace function public.set_odoo_key(p_org uuid, p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(p_org) then raise exception 'forbidden'; end if;
  insert into org_secrets(org_id, odoo_key, updated_at) values (p_org, nullif(trim(p_key),''), now())
  on conflict (org_id) do update set odoo_key = excluded.odoo_key, updated_at = now();
end $$;
create or replace function public.has_odoo_key(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member(p_org) and exists(select 1 from org_secrets where org_id = p_org and odoo_key is not null)
$$;

grant execute on function public.public_card(text), public.log_card_event(text,text), public.submit_swap(text,jsonb), public.slug_available(text), public.invite_info(text) to anon, authenticated;
grant execute on function public.create_workspace(text,text,text,text,text,text), public.accept_invite(text,text,text,text,text,text),
  public.org_stats(uuid,timestamptz), public.set_odoo_key(uuid,text), public.has_odoo_key(uuid), public.is_member(uuid), public.is_admin(uuid) to authenticated;

-- ---------------------------------------------------------------- storage
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('photos','photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true;
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('scans','scans', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- photos/<org_id>/...: members of that org write; everyone reads (public bucket)
drop policy if exists "wasla photos write" on storage.objects;
create policy "wasla photos write" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "wasla photos update" on storage.objects;
create policy "wasla photos update" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "wasla photos delete" on storage.objects;
create policy "wasla photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
-- scans/<org_id>/...: members read and write their org's scans
drop policy if exists "wasla scans rw" on storage.objects;
create policy "wasla scans rw" on storage.objects for all to authenticated
  using (bucket_id = 'scans' and public.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'scans' and public.is_member(((storage.foldername(name))[1])::uuid));
