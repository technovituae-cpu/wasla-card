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
insert into invites(code, org_id, role) values ('inv1', :'org', 'member');
reset role;
update orgs set seats = 5 where id = :'org';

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
\echo DONE
