-- Wasla 0011: indexes for the columns the app filters and sorts on (pre-launch checklist P12).
create index if not exists invites_org_idx       on public.invites(org_id);
create index if not exists events_org_idx        on public.events(org_id, starts_on desc);
create index if not exists inquiries_created_idx on public.inquiries(created_at desc);
create index if not exists inquiries_status_idx  on public.inquiries(status) where status = 'new';
create index if not exists cards_event_idx       on public.cards(event_id) where event_id is not null;
create index if not exists leads_status_idx      on public.leads(org_id, status);
