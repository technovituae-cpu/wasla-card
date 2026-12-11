-- Card builder: cover photo, card logo, extra name/title fields, social/messaging/business links, two new layouts.
alter table public.cards add column if not exists department text not null default '';
alter table public.cards add column if not exists headline text not null default '';
alter table public.cards add column if not exists accreditations text not null default '';
alter table public.cards add column if not exists cover_path text;
alter table public.cards add column if not exists logo_path text;
alter table public.cards add column if not exists links jsonb not null default '[]'::jsonb;

alter table public.cards drop constraint if exists cards_links_check;
alter table public.cards add constraint cards_links_check
  check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 40 and length(links::text) <= 12000);
alter table public.cards drop constraint if exists cards_text_len_check;
alter table public.cards add constraint cards_text_len_check
  check (length(department) <= 80 and length(headline) <= 160 and length(accreditations) <= 60);
alter table public.cards drop constraint if exists cards_layout_check;
alter table public.cards add constraint cards_layout_check
  check (layout in ('framed','full','classic','minimal','banner','center'));

-- Image paths must live in the card's own org folder.
alter table public.cards drop constraint if exists cards_img_paths_check;
alter table public.cards add constraint cards_img_paths_check check (
  (cover_path is null or cover_path like org_id::text || '/%') and
  (logo_path is null or logo_path like org_id::text || '/%'));

grant update (department, headline, accreditations, cover_path, logo_path, links) on public.cards to authenticated;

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
  where c.slug = lower(p_slug) and c.published
$$;

create or replace function public.create_card(p_org uuid, p_slug text, p_kind text default 'business', p_label text default '', p_copy_from uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare s text; c uuid; src cards; biz boolean := p_kind <> 'personal';
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.is_member(p_org) then raise exception 'forbidden'; end if;
  if p_kind not in ('business','personal','event') then raise exception 'bad_kind'; end if;
  if (select count(*) from cards where org_id = p_org and user_id = auth.uid()) >= 5 then raise exception 'card_limit'; end if;
  s := lower(trim(p_slug));
  if not public.slug_available(s) then raise exception 'slug_taken'; end if;
  select * into src from cards where id = p_copy_from and user_id = auth.uid() and org_id = p_org;
  insert into cards(org_id, user_id, slug, kind, label, first_name, last_name, name_ar, accreditations, title, title_ar, company, company_ar,
                    department, headline, phone, whatsapp, email, website, linkedin, address, photo_path, cover_path, logo_path, links,
                    layout, theme, accent)
  values (p_org, auth.uid(), s, p_kind, left(coalesce(p_label,''),40),
          coalesce(src.first_name,''), coalesce(src.last_name,''), coalesce(src.name_ar,''), coalesce(src.accreditations,''),
          case when biz then coalesce(src.title,'') else '' end, case when biz then coalesce(src.title_ar,'') else '' end,
          case when biz then coalesce(src.company,'') else '' end, case when biz then coalesce(src.company_ar,'') else '' end,
          case when biz then coalesce(src.department,'') else '' end, coalesce(src.headline,''),
          coalesce(src.phone,''), coalesce(src.whatsapp,''), case when biz then coalesce(src.email,'') else '' end,
          case when biz then coalesce(src.website,'') else '' end, coalesce(src.linkedin,''), '',
          src.photo_path, src.cover_path, case when biz then src.logo_path else null end,
          coalesce(src.links, '[]'::jsonb),
          coalesce(src.layout,'framed'), case when biz then coalesce(src.theme,'sage') else 'blush' end, coalesce(src.accent,''))
  returning id into c;
  return json_build_object('card_id', c, 'slug', s);
end $$;
grant execute on function public.create_card(uuid,text,text,text,uuid) to authenticated;
