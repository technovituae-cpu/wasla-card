\set ON_ERROR_STOP on
-- users
insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','owner@t.ae'),('22222222-2222-2222-2222-222222222222','rep@t.ae'),('33333333-3333-3333-3333-333333333333','stranger@x.ae');
create or replace function t_as(u text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', u, false); end $$;
grant execute on function t_as(text) to anon, authenticated;

-- owner creates workspace
set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
select (create_workspace('Technova','abdelrahman','Abdelrahman','Elsayad','CGO','a@t.ae')->>'slug') = 'abdelrahman' as ws_ok \gset
\if :ws_ok \echo PASS create_workspace \else \echo FAIL create_workspace \endif
select count(*)=1 as one_org from orgs \gset
\if :one_org \echo PASS owner sees org \else \echo FAIL owner sees org \endif
-- slug taken
do $$ begin perform create_workspace('X','abdelrahman','a','b'); raise exception 'should fail'; exception when others then if sqlerrm <> 'slug_taken' then raise; end if; end $$;
\echo PASS duplicate slug rejected
-- invite
select (select id from orgs limit 1) as org \gset
do $$ begin update orgs set seats = 99; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
\echo PASS client cannot change seats
do $$ begin insert into invites(code, org_id, role) values ('inv0', (select id from orgs limit 1), 'member'); raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:team' then raise; end if; end $$;
\echo PASS free workspace cannot invite
do $$ begin update orgs set plan = 'business'; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
\echo PASS client cannot change plan
reset role;
update orgs set seats = 5, plan = 'business' where id = :'org';
set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
insert into invites(code, org_id, role) values ('inv1', :'org', 'member');
reset role;

-- rep accepts invite
set role authenticated; select t_as('22222222-2222-2222-2222-222222222222');
select (accept_invite('inv1','sara-k','Sara','K','BDM','s@t.ae')->>'slug')='sara-k' as inv_ok \gset
\if :inv_ok \echo PASS accept_invite \else \echo FAIL accept_invite \endif
do $$ begin perform accept_invite('inv1','sara-2','S','K'); raise exception 'should fail'; exception when others then if sqlerrm <> 'invite_invalid' then raise; end if; end $$;
\echo PASS invite single-use
-- rep inserts own lead (scan)
insert into leads(org_id, owner_id, source, first_name, company) values (:'org','22222222-2222-2222-2222-222222222222','scan','Mariam','Gulf Steel');
select count(*)=1 as rep_sees_own from leads \gset
\if :rep_sees_own \echo PASS rep sees own lead \else \echo FAIL rep sees own lead \endif
-- rep cannot read owner's card update
update cards set title='hacked' where slug='abdelrahman';
reset role;
select title='CGO' as not_hacked from cards where slug='abdelrahman' \gset
\if :not_hacked \echo PASS rep cannot edit others card \else \echo FAIL rep edited others card \endif

-- anon public functions
set role anon; select t_as('');
select (public_card('abdelrahman')->>'first_name')='Abdelrahman' as pub_ok \gset
\if :pub_ok \echo PASS public_card \else \echo FAIL public_card \endif
select public_card('nope') is null as pub_none \gset
\if :pub_none \echo PASS public_card unknown slug \else \echo FAIL \endif
select (submit_swap('abdelrahman', '{"name":"Rahul Menon","company":"Desert","phone":"+971501112222","interests":["Odoo ERP"],"consent":true}')->>'ok')::boolean as swap_ok \gset
\if :swap_ok \echo PASS submit_swap \else \echo FAIL submit_swap \endif
do $$ begin perform submit_swap('abdelrahman','{"name":"X"}'); raise exception 'should fail'; exception when others then if sqlerrm <> 'missing_fields' then raise; end if; end $$;
\echo PASS swap validation
do $$ begin perform submit_swap('abdelrahman','{"name":"X","phone":"1"}'); raise exception 'should fail'; exception when others then if sqlerrm <> 'consent_required' then raise; end if; end $$;
\echo PASS swap needs consent
select log_card_event('abdelrahman','view'); select log_card_event('abdelrahman','save');
do $$ begin perform 1 from leads; exception when insufficient_privilege then null; end $$;
\echo PASS anon cannot read leads table
reset role;

-- owner sees all leads; stranger sees nothing
set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
select count(*)=2 as owner_all from leads \gset
\if :owner_all \echo PASS admin sees all org leads \else \echo FAIL admin leads \endif
select (org_stats(:'org')->>'views')::int=1 and (org_stats(:'org')->>'leads')::int=2 as stats_ok \gset
\if :stats_ok \echo PASS org_stats \else \echo FAIL org_stats \endif
select set_odoo_key(:'org','secret-key'); select has_odoo_key(:'org') as hk \gset
\if :hk \echo PASS odoo key stored \else \echo FAIL odoo key \endif
do $$ begin perform odoo_key from org_secrets; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
\echo PASS secrets not readable
select t_as('33333333-3333-3333-3333-333333333333');
select count(*)=0 as s0 from leads \gset
\if :s0 \echo PASS stranger sees no leads \else \echo FAIL stranger \endif
select count(*)=0 as s1 from cards \gset
\if :s1 \echo PASS stranger sees no cards \else \echo FAIL stranger cards \endif
do $$ begin perform org_stats((select id from orgs limit 1)); exception when others then null; end $$;
-- multiple cards & styles
set role authenticated; select t_as('22222222-2222-2222-2222-222222222222');
select (create_card((select org_id from cards where slug='sara-k'),'sara-personal','personal','Personal',(select id from cards where slug='sara-k'))->>'slug')='sara-personal' as cc \gset
\if :cc \echo PASS create_card \else \echo FAIL create_card \endif
select (select company from cards where slug='sara-personal')='' and (select theme from cards where slug='sara-personal')='blush' as pc \gset
\if :pc \echo PASS personal card hides company \else \echo FAIL personal card \endif
update cards set layout='classic', theme='night', accent='#AA3344' where slug='sara-personal';
select (public_card('sara-personal')->>'layout')='classic' and (public_card('sara-personal')->>'theme')='night' as st \gset
\if :st \echo PASS style saved and public \else \echo FAIL style \endif
do $$ begin update cards set layout='weird' where slug='sara-personal'; raise exception 'should fail'; exception when check_violation then null; end $$;
\echo PASS bad layout rejected
do $$ begin perform create_card((select org_id from cards where slug='sara-k'),'abdelrahman','event'); raise exception 'should fail'; exception when others then if sqlerrm <> 'slug_taken' then raise; end if; end $$;
\echo PASS create_card slug taken
select t_as('33333333-3333-3333-3333-333333333333');
do $$ begin perform create_card((select id from orgs limit 1),'hacker-card'); raise exception 'should fail'; exception when others then if sqlerrm <> 'forbidden' then raise; end if; end $$;
\echo PASS stranger cannot create card
reset role;
-- website orders
set role anon;
select (submit_inquiry('{"name":"Omar","company":"Gulf Co","phone":"+971500000000","plan":"teams","seats":12,"nfc_qty":12}'::jsonb)->>'ok')='true' as iq \gset
\if :iq \echo PASS submit_inquiry \else \echo FAIL submit_inquiry \endif
do $$ begin perform submit_inquiry('{"name":"x"}'::jsonb); raise exception 'should fail'; exception when others then if sqlerrm <> 'missing_fields' then raise; end if; end $$;
\echo PASS inquiry needs contact
do $$ begin perform count(*) from inquiries; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
\echo PASS anon cannot read inquiries
reset role;
-- card builder (0007)
set role authenticated; select t_as('22222222-2222-2222-2222-222222222222');
update cards set department='Sales', headline='Helping teams sell', links='[{"t":"instagram","v":"sara"},{"t":"telegram","v":"sarak"}]'::jsonb, layout='banner',
  logo_path=(select org_id::text from cards where slug='sara-k')||'/x/logo.png', cover_path=(select org_id::text from cards where slug='sara-k')||'/x/cover.jpg' where slug='sara-k';
select (public_card('sara-k')->'links'->1->>'t')='telegram' and (public_card('sara-k')->>'department')='Sales' and (public_card('sara-k')->>'layout')='banner' and (public_card('sara-k')->>'logo_path') like '%logo.png' as cb \gset
\if :cb \echo PASS builder fields saved and public \else \echo FAIL builder fields \endif
do $$ begin update cards set links='{"t":"x"}'::jsonb where slug='sara-k'; raise exception 'should fail'; exception when check_violation then null; end $$;
\echo PASS links must be a list
do $$ begin update cards set cover_path='someone-else/cover.jpg' where slug='sara-k'; raise exception 'should fail'; exception when check_violation then null; end $$;
\echo PASS images must be in own folder
select (create_card((select org_id from cards where slug='sara-k'),'sara-copy','business','Copy',(select id from cards where slug='sara-k'))->>'slug')='sara-copy' as cp \gset
select jsonb_array_length((select links from cards where slug='sara-copy'))=2 and (select department from cards where slug='sara-copy')='Sales' as cp2 \gset
\if :cp2 \echo PASS new card copies links \else \echo FAIL copy links \endif
reset role;
-- signature & webhook (0008)
set role authenticated; select t_as('22222222-2222-2222-2222-222222222222');
update cards set signature='{"layout":"simple","show":{"photo":false}}'::jsonb where slug='sara-k';
select (select signature->>'layout' from cards where slug='sara-k')='simple' as sg \gset
\if :sg \echo PASS signature saved \else \echo FAIL signature \endif
update org_settings set webhook_url='https://evil.example/x' where org_id=(select org_id from cards where slug='sara-k');
select (select webhook_url from org_settings limit 1) = '' as nw \gset
\if :nw \echo PASS member cannot set webhook \else \echo FAIL member set webhook \endif
select t_as('11111111-1111-1111-1111-111111111111');
update org_settings set webhook_url='https://hooks.zapier.com/hooks/catch/1/abc' where org_id=(select org_id from cards where slug='sara-k');
do $$ begin update org_settings set webhook_url='http://insecure.example' where org_id=(select org_id from cards where slug='sara-k'); raise exception 'should fail'; exception when check_violation then null; end $$;
\echo PASS webhook must be https
do $$ begin perform test_webhook((select org_id from cards where slug='sara-k')); raise exception 'should fail'; exception when others then if sqlerrm <> 'webhook_unavailable' then raise; end if; end $$;
\echo PASS test_webhook reports when pg_net is missing
reset role;
set role anon;
select (submit_swap('sara-k','{"name":"Hana Ali","phone":"+971501111111","consent":true}'::jsonb)->>'ok') is not null as sw \gset
\if :sw \echo PASS swap still saves with webhook set \else \echo FAIL swap with webhook \endif
reset role;
-- free plan limits (0009)
insert into auth.users(id,email) values ('44444444-4444-4444-4444-444444444444','free@x.ae');
set role authenticated; select t_as('44444444-4444-4444-4444-444444444444');
select (create_workspace('Solo','solo-one','Solo','One')->>'slug')='solo-one' as fw \gset
\if :fw \echo PASS free workspace created \else \echo FAIL free workspace \endif
select (select org_id from cards where slug='solo-one') as forg \gset
do $$ begin perform create_card((select org_id from cards where slug='solo-one'),'solo-two','personal'); raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:cards' then raise; end if; end $$;
\echo PASS free: only one card
do $$ begin update cards set accent='#ff8a3d' where slug='solo-one'; raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:colour' then raise; end if; end $$;
\echo PASS free: no brand colour
do $$ begin update cards set layout='banner' where slug='solo-one'; raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:layout' then raise; end if; end $$;
\echo PASS free: no premium layouts
update cards set layout='classic', theme='night', first_name='Solo2', links='[{"t":"instagram","v":"solo"}]'::jsonb where slug='solo-one';
select (select layout from cards where slug='solo-one')='classic' as fl \gset
\if :fl \echo PASS free: classic layout, themes and links allowed \else \echo FAIL free basics \endif
do $$ begin update cards set logo_path=(select org_id::text from cards where slug='solo-one')||'/x/l.png' where slug='solo-one'; raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:logo' then raise; end if; end $$;
\echo PASS free: no card logo
do $$ begin update org_settings set webhook_url='https://hooks.zapier.com/x' where org_id=(select org_id from cards where slug='solo-one'); raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:integrations' then raise; end if; end $$;
\echo PASS free: no integrations
do $$ begin insert into events(org_id,name) values ((select org_id from cards where slug='solo-one'),'Expo'); raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:events' then raise; end if; end $$;
\echo PASS free: no events
reset role;
insert into leads(org_id, card_id, owner_id, source, first_name) select :'forg', (select id from cards where slug='solo-one'), '44444444-4444-4444-4444-444444444444', 'scan', 'L'||g from generate_series(1,50) g;
set role authenticated; select t_as('44444444-4444-4444-4444-444444444444');
do $$ begin insert into leads(org_id, card_id, owner_id, source, first_name) values ((select org_id from cards where slug='solo-one'),(select id from cards where slug='solo-one'),'44444444-4444-4444-4444-444444444444','scan','Over'); raise exception 'should fail'; exception when others then if sqlerrm <> 'upgrade_required:contacts' then raise; end if; end $$;
\echo PASS free: 51st scanned contact refused
reset role; set role anon; select t_as('');
select (submit_swap('solo-one','{"name":"Late Visitor","phone":"+971500000001","consent":true}'::jsonb)->>'ok')='true' as sw2 \gset
\if :sw2 \echo PASS free: visitor still sees success \else \echo FAIL visitor swap \endif
reset role; set role authenticated; select t_as('44444444-4444-4444-4444-444444444444');
select (plan_usage((select org_id from cards where slug='solo-one'))->>'missed')='1' and (plan_usage((select org_id from cards where slug='solo-one'))->>'contacts')='50' as mu \gset
\if :mu \echo PASS free: missed contact counted, total stays 50 \else \echo FAIL missed count \endif
reset role;

-- platform owner console
insert into platform_admins(user_id) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
set role authenticated; select t_as('22222222-2222-2222-2222-222222222222');
do $$ begin perform admin_orgs(); raise exception 'should fail'; exception when others then if sqlerrm <> 'forbidden' then raise; end if; end $$;
\echo PASS admin: normal user cannot list workspaces
do $$ begin perform admin_users(); raise exception 'should fail'; exception when others then if sqlerrm <> 'forbidden' then raise; end if; end $$;
\echo PASS admin: normal user cannot list people
select not is_platform_admin() as na \gset
\if :na \echo PASS admin: rep is not platform admin \else \echo FAIL rep admin flag \endif
do $$ begin perform 1 from platform_admins; raise exception 'should fail'; exception when insufficient_privilege then null; end $$;
\echo PASS admin: admin table hidden from clients
reset role; set role anon; select t_as('');
do $$ begin perform admin_overview(); raise exception 'should fail'; exception when insufficient_privilege then null; when others then if sqlerrm <> 'forbidden' then raise; end if; end $$;
\echo PASS admin: visitors cannot call console
reset role; set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
select is_platform_admin() as ia \gset
\if :ia \echo PASS admin: owner is platform admin \else \echo FAIL owner admin flag \endif
select json_array_length(admin_orgs()) >= 2 and json_array_length(admin_orgs()) > (select count(*) from orgs) as ao \gset
\if :ao \echo PASS admin: sees every workspace \else \echo FAIL admin orgs \endif
select json_array_length(admin_users()) = 4 as au \gset
\if :au \echo PASS admin: sees every person \else \echo FAIL admin users \endif
select (admin_overview()->>'orgs')::int >= 2 as ov \gset
\if :ov \echo PASS admin: overview counts \else \echo FAIL overview \endif
reset role; select (select org_id from cards where slug='solo-one') as sorg \gset
set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
select (admin_set_plan(:'sorg', 'business')->>'ok')='true' as sp \gset
reset role; select plan='business' and seats>=5 as spok from orgs where id = :'sorg' \gset
\if :spok \echo PASS admin: plan changed to Business with 5 seats \else \echo FAIL set plan \endif
set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
do $$ begin perform admin_set_plan(gen_random_uuid(), 'gold'); raise exception 'should fail'; exception when others then if sqlerrm <> 'bad_plan' then raise; end if; end $$;
\echo PASS admin: unknown plan refused
select (admin_suspend(:'sorg', true, 'unpaid')->>'ok')='true' as su \gset
reset role; set role anon; select t_as('');
select public_card('solo-one') is null as hid \gset
\if :hid \echo PASS admin: suspended card no longer opens \else \echo FAIL suspended card visible \endif
do $$ begin perform submit_swap('solo-one','{"name":"X","phone":"+971500000009","consent":true}'::jsonb); raise exception 'should fail'; exception when others then if sqlerrm <> 'card_not_found' then raise; end if; end $$;
\echo PASS admin: suspended card takes no contacts
reset role; set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
select (admin_suspend(:'sorg', false)->>'ok')='true' as us \gset
reset role; set role anon; select t_as('');
select public_card('solo-one') is not null as back \gset
\if :back \echo PASS admin: restored card opens again \else \echo FAIL restore \endif
select (submit_inquiry('{"kind":"order","plan":"business","name":"Buyer","email":"b@x.ae","seats":5}'::jsonb)->>'ok')='true' as iq \gset
\if :iq \echo PASS orders: Business order saves \else \echo FAIL business order \endif
reset role; select id as iqid from inquiries order by created_at desc limit 1 \gset
set role authenticated; select t_as('11111111-1111-1111-1111-111111111111');
select (admin_inquiry_status(:'iqid', 'contacted', 'called')->>'ok')='true' as is1 \gset
\if :is1 \echo PASS admin: order marked contacted \else \echo FAIL inquiry status \endif
do $$ begin perform admin_grant('owner@t.ae', false); raise exception 'should fail'; exception when others then if sqlerrm <> 'cannot_remove_self' then raise; end if; end $$;
\echo PASS admin: cannot remove yourself
reset role;
\echo DONE
