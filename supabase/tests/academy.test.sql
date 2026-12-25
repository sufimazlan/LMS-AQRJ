-- Run with: npm run test:db   (or: supabase test db)
begin;
create extension if not exists pgtap with schema extensions;
select plan(66);

insert into auth.users (id, email, email_confirmed_at) values
	('00000000-0000-0000-0000-0000000000a1', 'sufi@example.test', now()),
	('00000000-0000-0000-0000-0000000000a2', 'ustazah@example.test', now()),
	('00000000-0000-0000-0000-0000000000a3', 'ibu@example.test', now()),
	('00000000-0000-0000-0000-0000000000a4', 'lain@example.test', now());
insert into public.user_roles (account_id, role) values
	('00000000-0000-0000-0000-0000000000a1', 'super_admin'),
	('00000000-0000-0000-0000-0000000000a2', 'admin');
insert into public.learners (id, account_id, display_name, is_self) values
	('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 'Aisyah', false),
	('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a4', 'Orang lain', true);

create temp table ids (name text primary key, id uuid);
grant all on ids to authenticated, anon;

-- A visitor ------------------------------------------------------------------------
set local role anon;
set local "request.jwt.claims" to '{"role":"anon"}';
select lives_ok($$ select public.submit_enquiry('{"name":"Puan Siti","phone":"012-345 6789","who":"anak","age":7,"source":"tiktok"}') $$, 'a visitor may enquire');
select lives_ok($$ select public.submit_enquiry('{"name":"Puan Siti","phone":"0123456789"}') $$, 'asking twice is quiet');
select throws_ok($$ select public.submit_enquiry('{"name":"X","phone":"abc"}') $$, '22023', null, 'a phone number is needed');
select lives_ok($$ select * from public.open_programs() $$, 'a visitor sees open programmes');
select throws_ok($$ select * from public.enquiries $$, '42501', null, 'a visitor cannot read enquiries');
select throws_ok($$ select * from public.students $$, '42501', null, 'a visitor cannot read students');
select throws_ok($$ select public.pay_info() $$, '42501', null, 'a visitor cannot read bank details');
select throws_ok($$ select public.office_today() $$, '42501', null, 'a visitor cannot open the office');

-- A family without a student record ---------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select is((select count(*)::int from public.enquiries), 0, 'a family cannot read enquiries');
select is(public.my_academy('00000000-0000-0000-0000-0000000000b3'), null::jsonb, 'nothing before the code is typed');
select throws_ok($$ select public.my_academy('00000000-0000-0000-0000-0000000000b4') $$, '42501', null, 'not somebody else''s learner');
select throws_ok($$ insert into public.students (name) values ('Curi') $$, '42501', null, 'a family cannot add students');
select throws_ok($$ select public.make_fees(private.today()) $$, '42501', null, 'a family cannot make fees');
select throws_ok($$ select public.finance_facts() $$, '42501', null, 'a family cannot read the finances');
select is(public.my_plan() ->> 'plan', 'percuma', 'everyone starts on the free plan');

-- The ustazah sets up a class -------------------------------------------------------------
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*)::int from public.enquiries), 1, 'one enquiry, not two');
select is((select source from public.enquiries), 'tiktok', 'it remembers where she came from');
insert into ids select 'murid', public.enquiry_to_student((select id from public.enquiries));
select is(public.enquiry_to_student((select id from public.enquiries)), (select id from ids where name = 'murid'), 'pressing twice makes one student');
select is((select status from public.enquiries), 'daftar', 'the enquiry is closed');

with c as (insert into public.classes (name, days, starts, ends, capacity, fee_sen)
	values ('Iqra Petang', '{0,1,2,3,4,5,6}', '17:00', '18:00', 2, 5000) returning id)
insert into ids select 'kelas', id from c;
with s as (insert into public.students (name, phone) values ('Budi', '0111111111') returning id)
insert into ids select 'budi', id from s;
with s as (insert into public.students (name) values ('Cici') returning id)
insert into ids select 'cici', id from s;
select throws_ok($$ insert into public.classes (name, days, starts, ends) values ('Salah', '{9}', '17:00', '18:00') $$, '23514', null, 'day nine does not exist');
select throws_ok($$ update public.students set join_code = 'AAAAAAAA' $$, '42501', null, 'codes are not chosen by hand');
select is((select char_length(join_code) from public.students where name = 'Budi'), 8, 'every student gets a code');

select lives_ok($$ select public.enrol((select id from ids where name = 'kelas'), (select id from ids where name = 'murid')) $$, 'enrol one');
select lives_ok($$ select public.enrol((select id from ids where name = 'kelas'), (select id from ids where name = 'budi')) $$, 'enrol two');
select throws_ok($$ select public.enrol((select id from ids where name = 'kelas'), (select id from ids where name = 'cici')) $$, '54000', null, 'a full class says so');

-- Attendance
select is(public.save_attendance((select id from ids where name = 'kelas'), private.today(), jsonb_build_object((select id from ids where name = 'murid'), 'hadir', (select id from ids where name = 'budi'), 'tidak')), 2, 'two marked');
select is(public.save_attendance((select id from ids where name = 'kelas'), private.today(), jsonb_build_object((select id from ids where name = 'budi'), 'tidak')), 0, 'saving again changes nothing');
select throws_ok($$ select public.save_attendance((select id from ids where name = 'kelas'), private.today(), jsonb_build_object((select id from ids where name = 'cici'), 'hadir')) $$, '22023', null, 'only students of the class');
select throws_ok($$ select public.save_attendance((select id from ids where name = 'kelas'), private.today() + 1, '{}') $$, '22023', null, 'not for tomorrow');

-- Fees
select is(public.make_fees(private.today()), 2, 'two fees');
select is(public.make_fees(private.today()), 0, 'never billed twice');
insert into ids select 'yuran', id from public.fees where student_id = (select id from ids where name = 'murid');
select throws_ok($$ select public.pay_fee((select id from ids where name = 'yuran'), 5001, 'tunai', private.today(), gen_random_uuid()) $$, '22023', null, 'not more than the balance');
select lives_ok($$ select public.pay_fee((select id from ids where name = 'yuran'), 5000, 'tunai', private.today(), '20000000-0000-0000-0000-000000000001') $$, 'pay the fee');
select lives_ok($$ select public.pay_fee((select id from ids where name = 'yuran'), 5000, 'tunai', private.today(), '20000000-0000-0000-0000-000000000001') $$, 'a retry is quiet');
select is((select count(*)::int from public.transactions where fee_id = (select id from ids where name = 'yuran')), 1, 'one payment in the money list');
select throws_ok($$ select public.update_transaction((select id from public.transactions where client_key = '20000000-0000-0000-0000-000000000001'), jsonb_build_object('unit_id', 'aqrj', 'direction', 'masuk', 'amount_sen', 100, 'category', 'yuran', 'method', 'tunai', 'occurred_on', private.today())) $$, '22023', null, 'a fee payment keeps its amount');
select lives_ok($$ select public.void_transaction((select id from public.transactions where client_key = '20000000-0000-0000-0000-000000000001'), 'Salah orang') $$, 'void it');
select is((select paid_sen from public.fees where id = (select id from ids where name = 'yuran')), 0::bigint, 'the fee is open again');
select throws_ok($$ update public.fees set paid_sen = 5000 $$, '42501', null, 'fees change only through payments');
select throws_ok($$ select public.save_balance(private.today(), 100) $$, '42501', null, 'only the super admin types the bank balance');
insert into public.programs (title, kind, starts_on, ends_on, starts, ends, capacity, published)
	values ('Kuliah dhuha', 'kuliah', private.today() + 1, private.today() + 1, '09:00', '10:30', 3, true);

-- The family connects with the code -----------------------------------------------------------
insert into ids select 'kod', null;
create temp table codes as select join_code from public.students where id = (select id from ids where name = 'murid');
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select throws_ok($$ select public.link_student('00000000-0000-0000-0000-0000000000b3', 'ZZZZZZZZ') $$, 'P0002', null, 'a wrong code');
select is(public.link_student('00000000-0000-0000-0000-0000000000b3', (select lower(left(join_code, 4)) || ' ' || right(join_code, 4) from codes)), 'Puan Siti', 'the right code, typed loosely');
select is(jsonb_array_length(public.my_academy('00000000-0000-0000-0000-0000000000b3') -> 'classes'), 1, 'now the timetable shows');
select is(public.my_academy('00000000-0000-0000-0000-0000000000b3') -> 'attendance' -> 0 ->> 'status', 'hadir', 'and the attendance');
select is((select count(*)::int from public.students), 0, 'but never the student table');
select is((select count(*)::int from public.fees), 0, 'nor other people''s fees');
select lives_ok($$ select public.join_program((select id from public.open_programs()), 'Puan Siti', '0123456789', 2) $$, 'join a programme');
select is((select seats_left from public.open_programs()), 1::bigint, 'one seat left');
select is((select joined from public.open_programs()), true, 'the app knows she joined');

-- Tasmik
select throws_ok($$ select public.submit_tasmik('00000000-0000-0000-0000-0000000000b3', 'Al-Fatihah', '00000000-0000-0000-0000-0000000000a3/00000000-0000-0000-0000-000000000001.m4a', 40, null) $$, '22023', null, 'consent comes first');
select lives_ok($$ select public.submit_tasmik('00000000-0000-0000-0000-0000000000b3', 'Al-Fatihah', '00000000-0000-0000-0000-0000000000a3/00000000-0000-0000-0000-000000000001.m4a', 40, 'v1') $$, 'send a recording');
select throws_ok($$ select public.submit_tasmik('00000000-0000-0000-0000-0000000000b3', 'x2', '00000000-0000-0000-0000-0000000000a4/00000000-0000-0000-0000-000000000002.m4a', 40, 'v1') $$, '42501', null, 'not from another family''s folder');
select lives_ok($$ select public.submit_tasmik('00000000-0000-0000-0000-0000000000b3', 'An-Nas', '00000000-0000-0000-0000-0000000000a3/00000000-0000-0000-0000-000000000003.m4a', 40, null) $$, 'a second one');
select throws_ok($$ select public.submit_tasmik('00000000-0000-0000-0000-0000000000b3', 'Al-Falaq', '00000000-0000-0000-0000-0000000000a3/00000000-0000-0000-0000-000000000004.m4a', 40, null) $$, '54000', null, 'two a week');
select throws_ok($$ select public.review_tasmik((select id from public.tasmik limit 1), 3, 3, 3, '') $$, '42501', null, 'nobody marks themselves');
select lives_ok($$ select public.request_pass('asas', 'REF1') $$, 'ask for a plan');
select throws_ok($$ select public.settle_pass((select id from public.passes), 'tunai') $$, '42501', null, 'nobody confirms their own payment');

set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}';
select is((select count(*)::int from public.tasmik), 0, 'another family hears nothing');
select throws_ok($$ select public.join_program((select id from public.open_programs()), 'Lain', '0199999999', 2) $$, '54000', null, 'no more seats than there are');

-- Back to the ustazah ---------------------------------------------------------------------------
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*)::int from public.tasmik_queue()), 2, 'two recordings waiting');
select lives_ok($$ select public.review_tasmik((select id from public.tasmik_queue() limit 1), 3, 2, 3, 'Bagus') $$, 'answer one');
select lives_ok($$ select public.settle_pass((select id from public.list_passes()), 'duitnow') $$, 'open the plan');
insert into public.posts (title, topic) values ('Betul ke salah?', 'tajwid');
select throws_ok($$ update public.posts set status = 'siar' $$, '22023', null, 'nothing is posted without approval');
update public.posts set status = 'lulus';
update public.posts set caption = 'Ayat baharu';
select is((select status from public.posts), 'semak', 'an approved post that changes needs approval again');

set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select is(public.my_plan() ->> 'plan', 'asas', 'the plan is open');

reset role;
select lives_ok($$ select public.run_jobs(((private.today() + 1) + time '20:00') at time zone 'Asia/Kuala_Lumpur') $$, 'the timed jobs run');

select * from finish();
rollback;
