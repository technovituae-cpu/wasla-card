-- Wasla 0010: platform owner console.
-- Platform admins (the Wasla owners) can see every registered person and workspace,
-- change a workspace's plan, suspend or restore it, and work the website orders.
-- Nothing here is readable by normal users: every function checks is_platform_admin() first.

create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

-- First platform admin: the owner of the workspace that holds Abdelrahman's card.
insert into public.platform_admins(user_id)
select m.user_id from public.cards c join public.members m on m.org_id = c.org_id and m.role = 'owner'
where c.slug = 'abdelrahman-elsayyad'
on conflict do nothing;

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from platform_admins where user_id = auth.uid())
$$;
grant execute on function public.is_platform_admin() to authenticated;

create or replace function public.need_platform_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

-- ---------------------------------------------------------------- suspension
alter table public.orgs add column if not exists suspended_at timestamptz;
alter table public.orgs add column if not exists admin_note text not null default '';

-- A suspended workspace's cards stop opening.
create or replace function public.public_card(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'slug', c.slug, 'kind', c.kind, 'first_name', c.first_name, 'last_name', c.last_name, 'name_ar', c.name_ar,
    'title', c.title, 'title_ar', c.title_ar, 'company', c.company, 'company_ar', c.company_ar,
    'department', c.department, 'headline', c.headline, 'accreditations', c.accreditations,
    'phone', c.phone, 'whatsapp', c.whatsapp, 'email', c.email, 'website', c.website, 'linkedin', c.linkedin,
    'address', c.address, 'bio', c.bio, 'bio_ar', c.bio_ar, 'photo_path', c.photo_path,
    'cover_path', c.cover_path, 'logo_path', c.logo_path, 'links', c.links,
    'layout', c.layout, 'theme', c.theme, 'accent', c.accent,
    'status_line', c.status_line, 'status_line_ar', c.status_line_ar, 'guide_label', c.guide_label, 'guide_url', c.guide_url,
    'org_name', o.name, 'org_logo', o.logo_path, 'plan', o.plan,
    'event', (select json_build_object('name', e.name, 'location', e.location, 'starts_on', e.starts_on, 'ends_on', e.ends_on) from events e where e.id = c.event_id and e.active))
  from cards c join orgs o on o.id = c.org_id
  where c.slug = lower(p_slug) and c.published and o.suspended_at is null
$$;

-- ...and take no new contacts.
create or replace function public.leads_suspend_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists(select 1 from orgs where id = new.org_id and suspended_at is not null) then raise exception 'card_not_found'; end if;
  return new;
end $$;
drop trigger if exists leads_suspend_guard on public.leads;
create trigger leads_suspend_guard before insert on public.leads for each row execute function public.leads_suspend_guard();

-- ---------------------------------------------------------------- website orders: new plan names
alter table public.inquiries drop constraint if exists inquiries_plan_check;
alter table public.inquiries add constraint inquiries_plan_check
  check (plan in ('','free','premium','pro','business','ent','enterprise','teams','odoo','nfc'));
alter table public.inquiries add column if not exists admin_note text not null default '';

-- ---------------------------------------------------------------- console data
create or replace function public.admin_overview() returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  perform public.need_platform_admin();
  select json_build_object(
    'users',        (select count(*) from auth.users),
    'users_7d',     (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'users_30d',    (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'orgs',         (select count(*) from orgs),
    'suspended',    (select count(*) from orgs where suspended_at is not null),
    'paid',         (select count(*) from orgs where plan_rank(plan) >= 1),
    'by_plan',      (select coalesce(json_object_agg(plan, n), '{}'::json) from (select plan, count(*) n from orgs group by plan) x),
    'cards',        (select count(*) from cards),
    'contacts',     (select count(*) from leads),
    'views_30d',    (select count(*) from card_events where kind = 'view' and created_at > now() - interval '30 days'),
    'orders_new',   (select count(*) from inquiries where status = 'new'),
    'signups',      (select coalesce(json_agg(json_build_object('d', d, 'n', n) order by d), '[]'::json) from (
                       select date_trunc('day', created_at)::date d, count(*) n from auth.users
                       where created_at > now() - interval '30 days' group by 1) s)
  ) into r;
  return r;
end $$;

create or replace function public.admin_orgs() returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  perform public.need_platform_admin();
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select o.id, o.name, o.plan, o.seats, o.created_at, o.suspended_at, o.admin_note,
      (select u.email from members m join auth.users u on u.id = m.user_id where m.org_id = o.id and m.role = 'owner' limit 1) owner_email,
      (select count(*) from members m where m.org_id = o.id) members,
      (select count(*) from cards c where c.org_id = o.id) cards,
      (select count(*) from leads l where l.org_id = o.id) contacts,
      (select count(*) from card_events e where e.org_id = o.id and e.kind = 'view' and e.created_at > now() - interval '30 days') views_30d,
      greatest((select max(e.created_at) from card_events e where e.org_id = o.id),
               (select max(l.created_at) from leads l where l.org_id = o.id),
               (select max(c.updated_at) from cards c where c.org_id = o.id), o.created_at) last_active,
      (select c.slug from cards c where c.org_id = o.id order by c.created_at limit 1) first_slug
    from orgs o) x;
  return r;
end $$;

create or replace function public.admin_org(p_org uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  perform public.need_platform_admin();
  select json_build_object(
    'org', (select row_to_json(o) from (select id, name, plan, seats, created_at, suspended_at, admin_note, missed_contacts from orgs where id = p_org) o),
    'members', (select coalesce(json_agg(json_build_object('user_id', m.user_id, 'email', u.email, 'role', m.role, 'joined', m.created_at,
                  'last_sign_in', u.last_sign_in_at, 'name', coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')) order by m.created_at), '[]'::json)
                from members m join auth.users u on u.id = m.user_id where m.org_id = p_org),
    'cards', (select coalesce(json_agg(json_build_object('slug', c.slug, 'name', trim(c.first_name || ' ' || c.last_name), 'title', c.title,
                'published', c.published, 'views', (select count(*) from card_events e where e.card_id = c.id and e.kind = 'view')) order by c.created_at), '[]'::json)
              from cards c where c.org_id = p_org),
    'contacts', (select count(*) from leads where org_id = p_org),
    'events', (select count(*) from events where org_id = p_org)
  ) into r;
  return r;
end $$;

create or replace function public.admin_users() returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  perform public.need_platform_admin();
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select u.id, u.email, u.created_at, u.last_sign_in_at,
      coalesce(u.raw_app_meta_data->>'provider', 'email') provider,
      coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '') name,
      exists(select 1 from platform_admins p where p.user_id = u.id) is_admin,
      (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'role', m.role, 'plan', o.plan)), '[]'::json)
         from members m join orgs o on o.id = m.org_id where m.user_id = u.id) workspaces
    from auth.users u) x;
  return r;
end $$;

create or replace function public.admin_inquiries() returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  perform public.need_platform_admin();
  select coalesce(json_agg(i order by i.created_at desc), '[]'::json) into r from inquiries i;
  return r;
end $$;

-- ---------------------------------------------------------------- console actions
create or replace function public.admin_set_plan(p_org uuid, p_plan text, p_seats int default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.need_platform_admin();
  if p_plan not in ('free','premium','pro','business','enterprise') then raise exception 'bad_plan'; end if;
  update orgs set plan = p_plan, seats = greatest(1, least(5000, coalesce(p_seats, case when p_plan = 'business' then greatest(seats, 5) else seats end)))
  where id = p_org;
  if not found then raise exception 'not_found'; end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_suspend(p_org uuid, p_on boolean, p_note text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.need_platform_admin();
  update orgs set suspended_at = case when p_on then coalesce(suspended_at, now()) else null end,
                  admin_note = coalesce(left(p_note, 500), admin_note)
  where id = p_org;
  if not found then raise exception 'not_found'; end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_set_note(p_org uuid, p_note text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.need_platform_admin();
  update orgs set admin_note = left(coalesce(p_note, ''), 500) where id = p_org;
  return json_build_object('ok', found);
end $$;

create or replace function public.admin_inquiry_status(p_id uuid, p_status text, p_note text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.need_platform_admin();
  if p_status not in ('new','contacted','won','lost') then raise exception 'bad_status'; end if;
  update inquiries set status = p_status, admin_note = coalesce(left(p_note, 1000), admin_note) where id = p_id;
  return json_build_object('ok', found);
end $$;

-- Add or remove another platform admin by email (they must have signed up already).
create or replace function public.admin_grant(p_email text, p_on boolean) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  perform public.need_platform_admin();
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'user_not_found'; end if;
  if p_on then insert into platform_admins(user_id) values (u) on conflict do nothing;
  else
    if u = auth.uid() then raise exception 'cannot_remove_self'; end if;
    delete from platform_admins where user_id = u;
  end if;
  return json_build_object('ok', true);
end $$;

-- The workspace owner sees their own suspension in the dashboard.
create or replace function public.org_status(p_org uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('suspended', o.suspended_at is not null) from orgs o where o.id = p_org and public.is_member(p_org)
$$;

revoke execute on function public.admin_overview(), public.admin_orgs(), public.admin_org(uuid), public.admin_users(), public.admin_inquiries(),
  public.admin_set_plan(uuid,text,int), public.admin_suspend(uuid,boolean,text), public.admin_set_note(uuid,text),
  public.admin_inquiry_status(uuid,text,text), public.admin_grant(text,boolean), public.need_platform_admin() from public, anon;
grant execute on function public.admin_overview(), public.admin_orgs(), public.admin_org(uuid), public.admin_users(), public.admin_inquiries(),
  public.admin_set_plan(uuid,text,int), public.admin_suspend(uuid,boolean,text), public.admin_set_note(uuid,text),
  public.admin_inquiry_status(uuid,text,text), public.admin_grant(text,boolean), public.org_status(uuid) to authenticated;
