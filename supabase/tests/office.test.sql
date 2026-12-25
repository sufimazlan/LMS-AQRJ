-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(65);

insert into auth.users (id, email, email_confirmed_at) values
	('00000000-0000-0000-0000-0000000000a1', 'sufi@example.test', now()),
	('00000000-0000-0000-0000-0000000000a2', 'ustazah@example.test', now()),
	('00000000-0000-0000-0000-0000000000a3', 'pelajar@example.test', now()),
	('00000000-0000-0000-0000-0000000000a4', 'belumsah@example.test', null);
insert into public.user_roles (account_id, role) values
	('00000000-0000-0000-0000-0000000000a1', 'super_admin');
insert into public.learners (account_id, display_name, is_self) values
	('00000000-0000-0000-0000-0000000000a3', 'Pelajar', true);

create temp table ids (name text primary key, id uuid, n text);
grant all on ids to authenticated, service_role;

create function pg_temp.entry(p_key text, p_extra jsonb default '{}') returns jsonb
language sql as $$
	select jsonb_build_object('client_key', p_key, 'unit_id', 'aqrj', 'direction', 'masuk',
		'amount_sen', 12000, 'category', 'yuran', 'method', 'tunai',
		'occurred_on', (now() at time zone 'Asia/Kuala_Lumpur')::date) || p_extra;
$$;
create function pg_temp.doc(p_key text, p_extra jsonb default '{}') returns jsonb
language sql as $$
	select jsonb_build_object('client_key', p_key, 'unit_id', 'aqrj', 'kind', 'sebut_harga',
		'category', 'sewa', 'customer_name', 'Kolej Contoh', 'issued_on', '2026-12-23',
		'due_on', '2027-01-22',
		'items', '[{"d":"Sewa kelas, 4 jam","q":1,"u":16000}]'::jsonb) || p_extra;
$$;

-- The super admin adds staff --------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select is(public.my_access(), 'super_admin', 'Sufi is a super admin');
select is(public.set_staff('Ustazah@Example.test ', 'admin'), 'aktif', 'an existing account becomes staff at once');
select is(public.set_staff('baru@example.test', 'admin'), 'dijemput', 'an unknown address gets an invitation');
select is(public.set_staff('belumsah@example.test', 'super_admin'), 'dijemput', 'an unproved address only gets an invitation');
select throws_ok($$ select public.set_staff('pelajar@example.test', 'guru') $$, '22023', null, 'only staff roles can be given');
select throws_ok($$ select public.remove_staff('sufi@example.test') $$, '22023', null, 'a super admin cannot remove himself');
select throws_ok($$ select public.set_staff('sufi@example.test', 'admin') $$, '22023', null, 'a super admin cannot demote himself');
select is((select count(*)::int from public.list_staff()), 4, 'two staff and two invitations');

-- An address that is not proved cannot collect its invitation ------------------
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}';
select is(public.my_access(), null, 'no role before the address is proved');

-- A learner sees nothing ---------------------------------------------------------
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select is(public.my_access(), null, 'a learner has no staff role');
select throws_ok($$ select public.record_transaction(pg_temp.entry('10000000-0000-0000-0000-000000000001')) $$, '42501', null, 'a learner cannot record money');
select throws_ok($$ select public.save_document(null, pg_temp.doc('10000000-0000-0000-0000-000000000001')) $$, '42501', null, 'a learner cannot make a document');
select throws_ok($$ select public.send_announcement('a', 'b', 'semua') $$, '42501', null, 'a learner cannot announce');
select throws_ok($$ select public.set_staff('pelajar@example.test', 'super_admin') $$, '42501', null, 'a learner cannot give roles');
select throws_ok($$ select public.run_jobs() $$, '42501', null, 'timed jobs are closed to the browser');
select throws_ok($$ select * from public.claim_push() $$, '42501', null, 'the push queue is closed to the browser');
select is((select count(*)::int from public.business_units), 0, 'a learner sees no business details');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('resit', 'x.jpg') $$, '42501', null, 'a learner cannot add a receipt');

-- The ustazah records money --------------------------------------------------------
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is(public.my_access(), 'admin', 'the ustazah is an admin');
insert into ids select 'masuk', (public.record_transaction(pg_temp.entry('20000000-0000-0000-0000-000000000001'))).id;
select is((public.record_transaction(pg_temp.entry('20000000-0000-0000-0000-000000000001'))).id,
	(select id from ids where name = 'masuk'), 'sending twice records once');
insert into ids select 'keluar', (public.record_transaction(pg_temp.entry('20000000-0000-0000-0000-000000000002',
	'{"unit_id":"cuci","direction":"keluar","category":"barang","amount_sen":3550,"source":"imbas"}'))).id;
select throws_ok($$ select public.record_transaction(pg_temp.entry('20000000-0000-0000-0000-000000000003', '{"category":"gaji"}')) $$, '23514', null, 'salary is not income');
select throws_ok($$ select public.record_transaction(pg_temp.entry('20000000-0000-0000-0000-000000000004', '{"occurred_on":"2099-01-01"}')) $$, '22023', null, 'no future dates');
select throws_ok($$ select public.record_transaction(pg_temp.entry('20000000-0000-0000-0000-000000000005', '{"amount_sen":0}')) $$, '23514', null, 'no zero amounts');
select throws_ok($$ update public.transactions set amount_sen = 1 $$, '42501', null, 'no direct changes');
select throws_ok($$ delete from public.transactions $$, '42501', null, 'nothing can be deleted');
select throws_ok($$ select public.review_transactions(array[(select id from ids where name = 'masuk')], true) $$, '42501', null, 'only a super admin checks entries');
with changed as (update public.business_units set bank_account_no = '123' returning 1)
select is((select count(*)::int from changed), 0, 'an admin cannot change bank details');
select is((select count(*)::int from public.audit_log), 0, 'an admin cannot read the change log');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('resit', '2026/12/a.jpg') $$, 'staff can add a receipt photo');
select is((select masuk_sen from public.day_totals(current_date - 2, current_date + 2) where unit_id = 'aqrj'), 12000::bigint, 'AQRJ income today');
select is((select keluar_sen from public.day_totals(current_date - 2, current_date + 2) where unit_id = 'cuci'), 3550::bigint, 'cleaning costs are kept apart');

-- Quotation, invoice, payment -------------------------------------------------------
insert into ids select 'sh', d.id, d.number from public.save_document(null, pg_temp.doc('30000000-0000-0000-0000-000000000001')) d;
select is((select n from ids where name = 'sh'), 'AQRJ/SH/2026/002', 'numbering continues after the paper quotation');
select is((select number from public.save_document(null, pg_temp.doc('30000000-0000-0000-0000-000000000001'))), 'AQRJ/SH/2026/002', 'a retry keeps the number');
select is((select number from public.save_document(null, pg_temp.doc('30000000-0000-0000-0000-000000000002',
	'{"unit_id":"cuci","category":"servis","items":[{"d":"Cuci rumah","q":2.5,"u":2500},{"d":"Water jet","q":1,"u":6000}]}'))),
	'SCR/SH/2026/001', 'the cleaning business has its own numbers');
select is((select total_sen from public.documents where number = 'SCR/SH/2026/001'), 12250::bigint, 'lines are added up in the database');
select throws_ok($$ select public.save_document(null, pg_temp.doc('30000000-0000-0000-0000-000000000003', '{"items":[]}')) $$, '22023', null, 'a document needs a line');
select throws_ok($$ select public.save_document(null, pg_temp.doc('30000000-0000-0000-0000-000000000004', '{"discount_sen":16000}')) $$, '23514', null, 'a discount cannot reach the total');

insert into ids select 'inv', d.id, d.number from public.quote_to_invoice((select id from ids where name = 'sh'), '2027-01-06') d;
select is((select n from ids where name = 'inv'), 'AQRJ/INV/2026/002', 'the quotation becomes the next invoice');
select is((select id from public.quote_to_invoice((select id from ids where name = 'sh'), '2027-01-06')),
	(select id from ids where name = 'inv'), 'pressing twice gives the same invoice');
select is((select status from public.documents where id = (select id from ids where name = 'sh')), 'diterima', 'the quotation is accepted');
select throws_ok($$ select public.pay_invoice((select id from ids where name = 'inv'), 16001, 'tunai', current_date, gen_random_uuid()) $$, '22023', null, 'no overpayment');
select is((select status from public.pay_invoice((select id from ids where name = 'inv'), 6000, 'tunai',
	(now() at time zone 'Asia/Kuala_Lumpur')::date, '40000000-0000-0000-0000-000000000001')), 'baharu', 'part payment keeps it open');
select is((select status from public.pay_invoice((select id from ids where name = 'inv'), 10000, 'duitnow',
	(now() at time zone 'Asia/Kuala_Lumpur')::date, '40000000-0000-0000-0000-000000000002')), 'dibayar', 'the balance closes it');
select throws_ok($$ select public.cancel_document((select id from ids where name = 'inv'), 'silap') $$, '22023', null, 'a paid invoice cannot be cancelled');
select throws_ok($$ select public.save_document((select id from ids where name = 'inv'), pg_temp.doc('30000000-0000-0000-0000-000000000009')) $$, '22023', null, 'a paid invoice cannot be changed');
select lives_ok($$ select public.void_transaction((select id from public.transactions where client_key = '40000000-0000-0000-0000-000000000002'), 'Salah kaedah') $$, 'a payment can be voided');
select is((select status || paid_sen from public.documents where id = (select id from ids where name = 'inv')), 'baharu6000', 'voiding reopens the invoice');
select throws_ok($$ select public.void_transaction((select id from ids where name = 'masuk'), '') $$, '22023', null, 'voiding needs a reason');
select is(public.send_announcement('Kelas ditunda', 'Kelas Sabtu mula jam 10.', 'pelajar'), 1, 'one learner account is told');

-- The super admin monitors --------------------------------------------------------------
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.notifications where kind = 'transaksi'), 5, 'four entries and one void are reported');
select is((select title from public.notifications where url like '%' || (select id from ids where name = 'keluar')), 'Duit keluar RM35.50', 'the amount is in the title');
select is(public.review_transactions(array[(select id from ids where name = 'masuk')], true), 1, 'an entry is checked');
select ok((select count(*) > 5 from public.audit_log), 'the change log is filled');
select lives_ok($$ update public.business_units set bank_account_no = '1234 5678' where id = 'aqrj' $$, 'bank details can be set');
with changed as (update public.notifications set read_at = now() returning 1)
select is((select count(*)::int from changed), (select count(*)::int from public.notifications), 'he marks only his own as read');

set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select throws_ok($$ select public.update_transaction((select id from ids where name = 'masuk'), pg_temp.entry('x')) $$, '42501', null, 'a checked entry is locked for the admin');
select is((select count(*)::int from public.notifications where kind = 'transaksi'), 0, 'the ustazah is not told about her own entries');
select lives_ok($$ select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/abc', repeat('a', 87), repeat('b', 22)) $$, 'a phone can be registered');
select throws_ok($$ select public.save_push_subscription('https://evil.example/x', repeat('a', 87), repeat('b', 22)) $$, '23514', null, 'only real push services are accepted');

-- The server ------------------------------------------------------------------------------
set local role service_role;
select lives_ok($$ select public.run_jobs('2027-01-10 21:05+08') $$, 'evening jobs run');
select lives_ok($$ select public.run_jobs('2027-01-10 21:10+08') $$, 'and may be called again');
select is((select count(*)::int from public.notifications where kind = 'ringkasan'), 1, 'one summary a day');
select is((select count(*)::int from public.notifications where title = '1 invois lewat bayar'), 2, 'both staff hear about the late invoice');
select ok((select count(*) >= 2 from public.claim_push(100)), 'the ustazah''s phone gets her messages');
select is((select count(*)::int from public.claim_push(100)), 0, 'nothing is sent twice');

select * from finish();
rollback;
