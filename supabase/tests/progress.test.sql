-- Run with: npm run test:db   (or: supabase test db)
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

insert into auth.users (id, email, email_confirmed_at) values
	('00000000-0000-0000-0000-0000000000a2', 'ustazah@example.test', now()),
	('00000000-0000-0000-0000-0000000000a3', 'ibu@example.test', now()),
	('00000000-0000-0000-0000-0000000000a4', 'lain@example.test', now());
insert into public.user_roles (account_id, role) values ('00000000-0000-0000-0000-0000000000a2', 'admin');
insert into public.learners (id, account_id, display_name, is_self) values
	('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 'Aisyah', false),
	('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a4', 'Lain', true);
insert into public.classes (id, name, days, starts, ends) values
	('00000000-0000-0000-0000-0000000000c1', 'Petang', '{0,1,2,3,4,5,6}', '17:00', '18:00'),
	('00000000-0000-0000-0000-0000000000c2', 'Malam', '{0,1,2,3,4,5,6}', '18:00', '19:00');
insert into public.students (id, name, card_code, learner_id) values
	('00000000-0000-0000-0000-0000000000d1', 'Aisyah', 'KADAAAA1', '00000000-0000-0000-0000-0000000000b3'),
	('00000000-0000-0000-0000-0000000000d2', 'Budi', 'KADBBBB2', null),
	('00000000-0000-0000-0000-0000000000d3', 'Cici', 'KADCCCC3', null);
insert into public.enrolments (class_id, student_id, started_on) values
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', '2026-01-01'),
	('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000d1', '2026-01-01'),
	('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d2', '2026-01-01');

-- The clock, tested through the inner function ------------------------------------------------
create function pg_temp.scan(p_who text, p_clock text) returns jsonb language sql as $$
	select private.check_in(('00000000-0000-0000-0000-0000000000' || p_who)::uuid,
		('2026-12-20 ' || p_clock || '+08')::timestamptz, '00000000-0000-0000-0000-0000000000a2', 'kad') $$;
select is(pg_temp.scan('d1', '15:59') ->> 'result', 'tiada_kelas', 'too early');
select is(pg_temp.scan('d1', '16:50') ->> 'status', 'hadir', 'on time');
select is(pg_temp.scan('d1', '16:51') ->> 'result', 'sudah', 'a second scan changes nothing');
select is(pg_temp.scan('d1', '17:30') ->> 'class', 'Malam', 'the next class once the first is marked');
select is(pg_temp.scan('d2', '17:10') ->> 'status', 'hadir', 'ten minutes is still on time');
select is(pg_temp.scan('d3', '17:00') ->> 'result', 'tiada_kelas', 'not in any class');
select is((select count(*)::int from public.notifications where account_id = '00000000-0000-0000-0000-0000000000a3' and kind = 'hadir'), 2, 'the family hears about each arrival');
delete from public.attendance;
select is(pg_temp.scan('d1', '17:11') ->> 'status', 'lewat', 'late after ten minutes');
select is(private.run_attendance_jobs('2026-12-20 18:10+08'), 0, 'not straight after class');
select is(private.run_attendance_jobs('2026-12-20 18:20+08'), 1, 'whoever did not come is absent');
select is(private.run_attendance_jobs('2026-12-20 18:40+08'), 0, 'once only');
select is(private.run_attendance_jobs('2026-12-21 18:20+08'), 0, 'a class with nobody marked is left alone');
select is((select status || via from public.attendance where student_id = '00000000-0000-0000-0000-0000000000d2'), 'tidakauto', 'marked by the system');
delete from public.attendance;

-- A family --------------------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select throws_ok($$ select public.check_in('KADAAAA1') $$, '42501', null, 'a family cannot mark attendance');
select throws_ok($$ select private.check_in(null, now(), null, 'kad') $$, '42501', null, 'nor through the inner function');
select throws_ok($$ select public.new_card('00000000-0000-0000-0000-0000000000d1') $$, '42501', null, 'nor make cards');
select throws_ok($$ select public.save_progress('00000000-0000-0000-0000-0000000000d1', '{}', 'x') $$, '42501', null, 'nor pass a page');
select throws_ok($$ select public.progress_overview() $$, '42501', null, 'nor see the others');
select is((select count(*)::int from public.progress), 0, 'nor read the table');
select throws_ok($$ insert into public.progress (client_key, student_id, kind, book, first, last, place, recorded_by) values (gen_random_uuid(), '00000000-0000-0000-0000-0000000000d1', 'iqra', 1, 1, 1, 'kelas', auth.uid()) $$, '42501', null, 'nor write to it');
select lives_ok($$ select public.save_practice('00000000-0000-0000-0000-0000000000b3', '{"key":"10000000-0000-0000-0000-000000000001","kind":"hafazan","parts":[{"n":112,"first":1,"last":4},{"n":113,"first":1,"last":5}],"heard":true,"slips":1,"seconds":40,"grade":"lancar"}') $$, 'practice at home');
select lives_ok($$ select public.save_practice('00000000-0000-0000-0000-0000000000b3', '{"key":"10000000-0000-0000-0000-000000000001","kind":"hafazan","parts":[{"n":112,"first":1,"last":4}]}') $$, 'a retry is quiet');
select is(jsonb_array_length(public.my_progress('00000000-0000-0000-0000-0000000000b3') -> 'rows'), 2, 'two short surahs, saved once');
select is(public.my_progress('00000000-0000-0000-0000-0000000000b3') #>> '{rows,0,grade}', null, 'practice is never passed by itself');
select throws_ok($$ select public.my_progress('00000000-0000-0000-0000-0000000000b4') $$, '42501', null, 'not somebody else''s');
select throws_ok($$ select public.save_practice('00000000-0000-0000-0000-0000000000b4', '{}') $$, '42501', null, 'nor write for them');

-- The ustazah --------------------------------------------------------------------------------------
set local "request.jwt.claims" to '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select throws_ok($$ select public.check_in('SALAH') $$, 'P0002', null, 'an unknown card');
select throws_ok($$ select public.save_progress('00000000-0000-0000-0000-0000000000d1', '{"key":"10000000-0000-0000-0000-000000000002","kind":"iqra","parts":[{"n":3,"first":12,"last":12}]}', 'x') $$, '22023', null, 'she must say how it went');
select throws_ok($$ select public.save_progress('00000000-0000-0000-0000-0000000000d1', '{"key":"10000000-0000-0000-0000-000000000002","kind":"iqra","grade":"lancar","parts":[{"n":7,"first":12,"last":12}]}', 'x') $$, '23514', null, 'there is no seventh book');
select lives_ok($$ select public.save_progress('00000000-0000-0000-0000-0000000000d1', '{"key":"10000000-0000-0000-0000-000000000002","kind":"iqra","grade":"ulang","parts":[{"n":3,"first":12,"last":13}]}', 'Iqra’ 3, m/s 13') $$, 'she passes a page');
select is((select reached from public.students where name = 'Aisyah'), 'Iqra’ 3, m/s 13', 'the place moves by itself');
select is((select (x ->> 'repeats') || (x ->> 'home_days') from jsonb_array_elements(public.progress_overview()) x where x ->> 'name' = 'Aisyah'), '11', 'the list shows a repeat and a day of practice');
select lives_ok($$ select public.void_progress('10000000-0000-0000-0000-000000000002') $$, 'a mistake is taken back');
select is((select (x ->> 'last_day') from jsonb_array_elements(public.progress_overview()) x where x ->> 'name' = 'Aisyah'), null, 'and no longer counts');
select ok(public.new_card('00000000-0000-0000-0000-0000000000d1') <> 'KADAAAA1', 'a new card');
select throws_ok($$ select public.check_in('KADAAAA1') $$, 'P0002', null, 'the lost card stops working');

select * from finish();
rollback;
