-- Wasla 0005: orders and enquiries from the public website.
create table if not exists public.inquiries (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null default 'order' check (kind in ('order','demo','question')),
  plan       text not null default '' check (plan in ('','free','pro','teams','odoo','nfc')),
  billing    text not null default '' check (billing in ('','monthly','yearly')),
  seats      int  not null default 1 check (seats between 0 and 5000),
  nfc_qty    int  not null default 0 check (nfc_qty between 0 and 5000),
  name       text not null,
  company    text not null default '',
  email      text not null default '',
  phone      text not null default '',
  message    text not null default '',
  lang       text not null default 'en',
  status     text not null default 'new' check (status in ('new','contacted','won','lost')),
  created_at timestamptz not null default now()
);
alter table public.inquiries enable row level security;   -- no client policies: read in the Supabase dashboard
revoke all on public.inquiries from anon, authenticated;

create or replace function public.submit_inquiry(p jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare i uuid; nm text := left(trim(coalesce(p->>'name','')), 120);
begin
  if nm = '' or (coalesce(trim(p->>'email'),'') = '' and coalesce(trim(p->>'phone'),'') = '') then raise exception 'missing_fields'; end if;
  if (select count(*) from inquiries where created_at > now() - interval '1 minute') >= 30 then raise exception 'rate_limited'; end if;
  insert into inquiries(kind, plan, billing, seats, nfc_qty, name, company, email, phone, message, lang)
  values (coalesce(nullif(p->>'kind',''),'order'), coalesce(p->>'plan',''), coalesce(p->>'billing',''),
          greatest(0, least(5000, coalesce((p->>'seats')::int, 1))), greatest(0, least(5000, coalesce((p->>'nfc_qty')::int, 0))),
          nm, left(coalesce(p->>'company',''),120), left(lower(coalesce(p->>'email','')),160), left(coalesce(p->>'phone',''),40),
          left(coalesce(p->>'message',''),2000), case when p->>'lang' = 'ar' then 'ar' else 'en' end)
  returning id into i;
  return json_build_object('ok', true, 'id', i);
end $$;
grant execute on function public.submit_inquiry(jsonb) to anon, authenticated;
