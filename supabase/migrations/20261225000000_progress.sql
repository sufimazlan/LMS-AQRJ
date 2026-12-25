-- Checking in with a card, and a record of what each student has read or memorised.
--
--   * A card holds a random code and nothing else. It only marks attendance, and only when a
--     signed-in member of staff scans it. It is not the join code, which connects a family.
--   * What a teacher hears moves the student on. Practice at home is shown beside it and
--     never counts as passed until a teacher has listened.
--   * Listening happens on the phone. Only the place and the number of slips arrive here.

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
	('transaksi', 'bayaran', 'invois', 'ringkasan', 'jadual', 'pengumuman', 'sistem',
	 'pertanyaan', 'yuran', 'tasmik', 'program', 'media', 'pelajar', 'hadir', 'kemajuan'));

alter table public.students add column card_code text not null unique default private.join_code();

alter table public.attendance
	add column arrived_at timestamptz,
	-- guru: ticked by a teacher. kad: card scanned. auto: filled in after class.
	add column via text not null default 'guru' check (via in ('guru', 'kad', 'auto')),
	alter column marked_by drop not null;

create table public.progress (
	id uuid primary key default gen_random_uuid(),
	client_key uuid not null,
	student_id uuid not null references public.students (id),
	day date not null default private.today(),
	kind text not null check (kind in ('iqra', 'quran', 'hafazan')),
	-- Iqra': book 1 to 6 and a page. Quran and hafazan: a surah and its verses.
	book smallint check (book between 1 and 6),
	surah smallint check (surah between 1 and 114),
	first smallint not null check (first between 1 and 286),
	last smallint not null check (last between 1 and 286),
	grade text check (grade in ('lancar', 'ulang')),
	slips smallint check (slips between 0 and 999),
	seconds integer check (seconds between 0 and 14400),
	-- Filled in by the listener rather than typed.
	heard boolean not null default false,
	place text not null check (place in ('kelas', 'rumah')),
	note text not null default '' check (char_length(note) <= 300),
	-- The place in words, for the student's name card.
	label text not null default '' check (char_length(label) <= 80),
	recorded_by uuid not null references public.accounts (id),
	created_at timestamptz not null default now(),
	voided_at timestamptz,
	check (last >= first),
	check ((kind = 'iqra') = (book is not null) and (kind = 'iqra') = (surah is null))
);

create index progress_student_idx on public.progress (student_id, day desc);
create index progress_key_idx on public.progress (client_key);
create index progress_recorded_by_idx on public.progress (recorded_by);

alter table public.progress enable row level security;
revoke all on public.progress from anon, authenticated;
grant all on public.progress to service_role;
grant select on public.progress to authenticated;
create policy progress_staff_read on public.progress for select to authenticated
	using ((select private.has_role('admin')));

-- Checking in ----------------------------------------------------------------------------

-- The card decides who, the clock decides which class. Doors open an hour before.
create function private.check_in(p_student uuid, p_now timestamptz, p_me uuid, p_via text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
	v_local timestamp := p_now at time zone 'Asia/Kuala_Lumpur';
	v_day date := v_local::date;
	v_time time := v_local::time;
	v_student public.students;
	v_class public.classes;
	v_old text;
	v_status text;
begin
	select * into v_student from public.students where id = p_student and active;
	if not found then
		raise exception 'Unknown card' using errcode = 'P0002';
	end if;
	select c.* into v_class
	from public.classes c join public.enrolments e on e.class_id = c.id
	where e.student_id = p_student and e.ended_on is null and c.active
		and extract(dow from v_day)::smallint = any (c.days)
		and v_local between v_day + c.starts - interval '1 hour' and v_day + c.ends
	-- Two classes in a row: the one that is not marked yet, then the earlier one.
	order by exists (select 1 from public.attendance a
		where a.class_id = c.id and a.day = v_day and a.student_id = p_student and a.status in ('hadir', 'lewat')),
		c.starts
	limit 1;
	if not found then
		return jsonb_build_object('result', 'tiada_kelas', 'name', v_student.name, 'student_id', p_student);
	end if;

	v_status := case when v_time > v_class.starts + interval '10 minutes' then 'lewat' else 'hadir' end;
	select status into v_old from public.attendance
	where class_id = v_class.id and day = v_day and student_id = p_student for update;
	if v_old in ('hadir', 'lewat') then
		return jsonb_build_object('result', 'sudah', 'name', v_student.name, 'student_id', p_student,
			'class', v_class.name, 'status', v_old);
	end if;
	insert into public.attendance as a (class_id, student_id, day, status, marked_by, arrived_at, via)
	values (v_class.id, p_student, v_day, v_status, p_me, p_now, p_via)
	on conflict (class_id, day, student_id) do update
	set status = excluded.status, marked_by = p_me, marked_at = now(), arrived_at = p_now, via = p_via;
	perform private.notify_account(private.account_of_student(p_student), 'hadir',
		v_student.name || ' sudah sampai', v_class.name || ', ' || to_char(v_local, 'HH24:MI') || '.',
		'/belajar/kemajuan');
	return jsonb_build_object('result', 'masuk', 'name', v_student.name, 'student_id', p_student,
		'class', v_class.name, 'status', v_status);
end;
$$;

create function public.check_in(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
begin
	return private.check_in((select id from public.students
		where card_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))), now(), v_me, 'kad');
end;
$$;

-- For a card left at home.
create function public.check_in_by_name(p_student uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
begin
	return private.check_in(p_student, now(), v_me, 'guru');
end;
$$;

-- A lost card stops working as soon as a new one is made.
create function public.new_card(p_student uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
	v_code text;
begin
	perform private.require_role('admin');
	update public.students set card_code = private.join_code() where id = p_student returning card_code into v_code;
	if v_code is null then
		raise exception 'Student not found' using errcode = 'P0002';
	end if;
	return v_code;
end;
$$;

-- After class, whoever was not marked is absent. A class where nobody was marked is left
-- alone: it was probably cancelled.
create function private.run_attendance_jobs(p_now timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare
	v_local timestamp := p_now at time zone 'Asia/Kuala_Lumpur';
	v_day date := v_local::date;
	v_row record;
	v_count integer := 0;
	v_last text[];
begin
	for v_row in
		select c.id as class_id, c.name as class, s.id as student_id, s.name
		from public.classes c
		join public.enrolments e on e.class_id = c.id and e.ended_on is null and e.started_on <= v_day
		join public.students s on s.id = e.student_id
		where c.active and extract(dow from v_day)::smallint = any (c.days)
			and v_local > v_day + c.ends + interval '15 minutes'
			and exists (select 1 from public.attendance a
				where a.class_id = c.id and a.day = v_day and a.status in ('hadir', 'lewat'))
			and not exists (select 1 from public.attendance a
				where a.class_id = c.id and a.day = v_day and a.student_id = s.id)
	loop
		insert into public.attendance (class_id, student_id, day, status, via)
		values (v_row.class_id, v_row.student_id, v_day, 'tidak', 'auto') on conflict do nothing;
		if not found then continue; end if;
		v_count := v_count + 1;
		perform private.notify_account(private.account_of_student(v_row.student_id), 'hadir',
			v_row.name || ' tidak hadir hari ini', v_row.class || '. Hubungi ustazah jika ini silap.', '/belajar/kemajuan');
		select array_agg(status) into v_last from (
			select status from public.attendance
			where class_id = v_row.class_id and student_id = v_row.student_id order by day desc limit 2) x;
		if v_last = array['tidak', 'tidak'] then
			perform private.notify_staff('admin', null, 'pelajar', v_row.name || ' tidak hadir 2 kali berturut-turut',
				'Hubungi keluarga untuk bertanya khabar.', '/urus/pelajar?id=' || v_row.student_id);
		end if;
	end loop;
	return v_count;
end;
$$;

create or replace function public.run_jobs(p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
begin
	perform private.run_office_jobs(p_now);
	perform private.run_academy_jobs(p_now);
	perform private.run_attendance_jobs(p_now);
end;
$$;

-- What was read ----------------------------------------------------------------------------

-- p: { key, kind, parts: [{ n, first, last }], grade, slips, seconds, heard, note }
-- `n` is the Iqra' book or the surah. One recitation can cover several short surahs.
create function private.add_progress(p_student uuid, p_me uuid, p_place text, p jsonb, p_label text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
	v_key uuid := (p ->> 'key')::uuid;
	v_kind text := p ->> 'kind';
begin
	if v_key is null or coalesce(jsonb_array_length(p -> 'parts'), 0) not between 1 and 40 then
		raise exception 'Nothing to save' using errcode = '22023';
	end if;
	perform 1 from public.students where id = p_student and active for update;
	if not found then
		raise exception 'Student not found' using errcode = 'P0002';
	end if;
	-- A retry after a weak signal.
	if exists (select 1 from public.progress where client_key = v_key) then return false; end if;
	insert into public.progress (client_key, student_id, kind, book, surah, first, last, grade, slips, seconds,
		heard, place, note, label, recorded_by)
	select v_key, p_student, v_kind, case when v_kind = 'iqra' then x.n end, case when v_kind <> 'iqra' then x.n end,
		x.first, x.last, p ->> 'grade', (p ->> 'slips')::smallint, (p ->> 'seconds')::integer,
		coalesce((p ->> 'heard')::boolean, false), p_place, btrim(coalesce(p ->> 'note', '')),
		left(btrim(coalesce(p_label, '')), 80), p_me
	from jsonb_to_recordset(p -> 'parts') x (n smallint, first smallint, last smallint);
	return true;
end;
$$;

-- p_label is the place in words, such as "Iqra' 3, m/s 12". It is shown next to the name.
create function public.save_progress(p_student uuid, p jsonb, p_label text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
begin
	if coalesce(p ->> 'grade', '') not in ('lancar', 'ulang') then
		raise exception 'Say how it went' using errcode = '22023';
	end if;
	if not private.add_progress(p_student, v_me, 'kelas', p, p_label) then return; end if;
	if p ->> 'kind' <> 'hafazan' then
		update public.students set reached = left(btrim(p_label), 80) where id = p_student;
	end if;
	perform private.notify_account(private.account_of_student(p_student), 'kemajuan',
		'Bacaan hari ini: ' || left(btrim(p_label), 80),
		case p ->> 'grade' when 'lancar' then 'Lancar, alhamdulillah.' else 'Ulang bahagian ini di rumah.' end,
		'/belajar/kemajuan');
end;
$$;

create function public.save_practice(p_learner uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_student uuid;
begin
	if not private.owns_learner(p_learner) then
		raise exception 'Not your learner' using errcode = '42501';
	end if;
	select id into v_student from public.students where learner_id = p_learner;
	if v_student is null then
		raise exception 'Not connected' using errcode = 'P0002';
	end if;
	if (select count(distinct client_key) from public.progress
		where student_id = v_student and place = 'rumah' and day = private.today()) >= 20 then
		raise exception 'Enough for today' using errcode = '54000';
	end if;
	-- Only a teacher says that something is passed.
	perform private.add_progress(v_student, auth.uid(), 'rumah', p - 'grade' - 'note', '');
end;
$$;

-- Taking a lesson back also takes the student back to the one before.
create function public.void_progress(p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_student uuid;
begin
	perform private.require_role('admin');
	update public.progress set voided_at = now() where client_key = p_key and voided_at is null
	returning student_id into v_student;
	update public.students s set reached = x.label
	from (select label from public.progress where student_id = v_student and place = 'kelas'
		and kind <> 'hafazan' and voided_at is null order by created_at desc limit 1) x
	where s.id = v_student;
end;
$$;

create function public.my_progress(p_learner uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
	v_student public.students;
begin
	if not private.owns_learner(p_learner) then
		raise exception 'Not your learner' using errcode = '42501';
	end if;
	select * into v_student from public.students where learner_id = p_learner;
	if not found then return null; end if;
	return jsonb_build_object('card_code', v_student.card_code, 'name', v_student.name,
		'rows', (select coalesce(jsonb_agg(to_jsonb(p) - 'recorded_by' order by p.day desc, p.created_at desc), '[]')
			from public.progress p where p.student_id = v_student.id and p.voided_at is null));
end;
$$;

-- One line for each student, for the teacher's list.
create function public.progress_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	return (select coalesce(jsonb_agg(x order by x.name), '[]') from (
		select s.id, s.name, s.reached, s.phone,
			(select max(p.day) from public.progress p
				where p.student_id = s.id and p.place = 'kelas' and p.voided_at is null) as last_day,
			(select count(distinct p.day) from public.progress p where p.student_id = s.id and p.place = 'rumah'
				and p.voided_at is null and p.day > private.today() - 7) as home_days,
			-- How many of the newest lessons in a row had to be repeated.
			(select count(*) from (select grade, bool_and(grade = 'ulang') over (order by d desc) as run from (
				select p.client_key, min(p.grade) as grade, max(p.created_at) as d from public.progress p
				where p.student_id = s.id and p.place = 'kelas' and p.voided_at is null group by 1) g) r where run) as repeats,
			(select count(*) from public.attendance a
				where a.student_id = s.id and a.day > private.today() - 30 and a.status in ('hadir', 'lewat')) as came,
			(select count(*) from public.attendance a
				where a.student_id = s.id and a.day > private.today() - 30 and a.status <> 'cuti') as meetings,
			(select e.class_id from public.enrolments e
				where e.student_id = s.id and e.ended_on is null order by e.started_on limit 1) as class_id
		from public.students s where s.active) x);
end;
$$;

revoke all on function private.check_in(uuid, timestamptz, uuid, text), private.run_attendance_jobs(timestamptz),
	private.add_progress(uuid, uuid, text, jsonb, text), public.check_in(text), public.check_in_by_name(uuid),
	public.new_card(uuid), public.save_progress(uuid, jsonb, text), public.save_practice(uuid, jsonb),
	public.void_progress(uuid), public.my_progress(uuid), public.progress_overview()
	from public, anon, authenticated;
grant execute on function public.check_in(text), public.check_in_by_name(uuid), public.new_card(uuid),
	public.save_progress(uuid, jsonb, text), public.save_practice(uuid, jsonb), public.void_progress(uuid),
	public.my_progress(uuid), public.progress_overview() to authenticated;
