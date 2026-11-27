-- Wasla 0003: card designs, colour themes and several cards per person.
alter table public.cards drop constraint if exists cards_layout_check;
alter table public.cards add constraint cards_layout_check check (layout in ('framed','full','classic','minimal'));
alter table public.cards add column if not exists theme text not null default 'sage';
alter table public.cards drop constraint if exists cards_theme_check;
alter table public.cards add constraint cards_theme_check check (theme in ('sage','sky','blush','sand','night'));
alter table public.cards add column if not exists accent text not null default '' check (accent = '' or accent ~ '^#[0-9a-fA-F]{6}$');
alter table public.cards add column if not exists kind text not null default 'business' check (kind in ('business','personal','event'));
alter table public.cards add column if not exists label text not null default '';

grant update (layout, theme, accent, kind, label) on public.cards to authenticated;

-- A person can hold up to 5 cards in their organisation (seats count people, not cards).
create or replace function public.create_card(p_org uuid, p_slug text, p_kind text default 'business', p_label text default '', p_copy_from uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare s text; c uuid; src cards;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.is_member(p_org) then raise exception 'forbidden'; end if;
  if p_kind not in ('business','personal','event') then raise exception 'bad_kind'; end if;
  if (select count(*) from cards where org_id = p_org and user_id = auth.uid()) >= 5 then raise exception 'card_limit'; end if;
  s := lower(trim(p_slug));
  if not public.slug_available(s) then raise exception 'slug_taken'; end if;
  select * into src from cards where id = p_copy_from and user_id = auth.uid() and org_id = p_org;
  insert into cards(org_id, user_id, slug, kind, label, first_name, last_name, name_ar, title, title_ar, company, company_ar,
                    phone, whatsapp, email, website, linkedin, address, photo_path, layout, theme, accent)
  values (p_org, auth.uid(), s, p_kind, left(coalesce(p_label,''),40),
          coalesce(src.first_name,''), coalesce(src.last_name,''), coalesce(src.name_ar,''),
          case when p_kind = 'personal' then '' else coalesce(src.title,'') end, case when p_kind = 'personal' then '' else coalesce(src.title_ar,'') end,
          case when p_kind = 'personal' then '' else coalesce(src.company,'') end, case when p_kind = 'personal' then '' else coalesce(src.company_ar,'') end,
          coalesce(src.phone,''), coalesce(src.whatsapp,''), case when p_kind = 'personal' then '' else coalesce(src.email,'') end,
          case when p_kind = 'personal' then '' else coalesce(src.website,'') end, coalesce(src.linkedin,''), '',
          src.photo_path, coalesce(src.layout,'framed'), case when p_kind = 'personal' then 'blush' else coalesce(src.theme,'sage') end, coalesce(src.accent,''))
  returning id into c;
  return json_build_object('card_id', c, 'slug', s);
end $$;
grant execute on function public.create_card(uuid,text,text,text,uuid) to authenticated;

-- Owners can delete their own extra cards (not their last one).
drop policy if exists cards_own_delete on public.cards;
create policy cards_own_delete on public.cards for delete
  using (user_id = auth.uid() and (select count(*) from public.cards c2 where c2.user_id = auth.uid() and c2.org_id = cards.org_id) > 1);

create or replace function public.public_card(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'slug', c.slug, 'kind', c.kind, 'first_name', c.first_name, 'last_name', c.last_name, 'name_ar', c.name_ar,
    'title', c.title, 'title_ar', c.title_ar, 'company', c.company, 'company_ar', c.company_ar,
    'phone', c.phone, 'whatsapp', c.whatsapp, 'email', c.email, 'website', c.website, 'linkedin', c.linkedin,
    'address', c.address, 'bio', c.bio, 'bio_ar', c.bio_ar, 'photo_path', c.photo_path, 'layout', c.layout, 'theme', c.theme, 'accent', c.accent,
    'status_line', c.status_line, 'status_line_ar', c.status_line_ar, 'guide_label', c.guide_label, 'guide_url', c.guide_url,
    'org_name', o.name, 'org_logo', o.logo_path, 'plan', o.plan,
    'event', (select json_build_object('name', e.name, 'location', e.location, 'starts_on', e.starts_on, 'ends_on', e.ends_on) from events e where e.id = c.event_id and e.active))
  from cards c join orgs o on o.id = c.org_id
  where c.slug = lower(p_slug) and c.published
$$;
