-- Column-level guards: clients may only change the fields the app edits.
revoke all on all tables in schema public from anon;  -- anon uses only the public RPCs
-- Plan, seats and billing fields change only through the service role (billing webhooks).
revoke update on public.orgs from authenticated;
grant update (name, logo_path, brand) on public.orgs to authenticated;

-- Cards can't be moved to another organisation or handed to another user from the client.
revoke update on public.cards from authenticated;
grant update (published, first_name, last_name, name_ar, title, title_ar, company, company_ar, phone, whatsapp, email, website,
  linkedin, address, bio, bio_ar, photo_path, layout, status_line, status_line_ar, guide_label, guide_url, event_id) on public.cards to authenticated;

-- Leads can't be moved between organisations or re-owned from the client; Odoo fields are written by the sync function.
revoke update on public.leads from authenticated;
grant update (first_name, last_name, company, title, phone, phone2, email, website, interests, notes, status, wa_sent_at, email_sent_at, card_image_path)
  on public.leads to authenticated;

-- Admins can change roles but never create a second owner.
drop policy if exists members_admin on public.members;
create policy members_admin on public.members for update using (public.is_admin(org_id)) with check (public.is_admin(org_id) and role <> 'owner');
revoke update on public.members from authenticated;
grant update (role) on public.members to authenticated;
-- Members join only through accept_invite(); the owner row is created by create_workspace().
revoke insert on public.members from authenticated;

-- An event chosen on a card must belong to the same organisation.
create or replace function public.card_event_guard() returns trigger language plpgsql as $$
begin
  if new.event_id is not null and not exists(select 1 from public.events where id = new.event_id and org_id = new.org_id) then
    raise exception 'event_not_in_org';
  end if;
  return new;
end $$;
drop trigger if exists cards_event_guard on public.cards;
create trigger cards_event_guard before insert or update of event_id on public.cards for each row execute function public.card_event_guard();
