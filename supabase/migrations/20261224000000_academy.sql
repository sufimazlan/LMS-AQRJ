-- The academy side: classes, students, attendance, fees, enquiries, programmes,
-- recitation review (tasmik), social media plan, e-books, online plans and the
-- numbers behind the finance check.
--
-- Who may do what:
--   * admin / super_admin  read and write all of it.
--   * learners             never read these tables. They get their own part
--                          through functions (my_academy, open_programs, ...).
--   * visitors             may send an enquiry and see open programmes. Nothing else.
--
-- Rules kept here:
--   * Money still goes through functions, and every payment is a row in transactions.
--   * Voiding that transaction undoes the payment by itself.
--   * Nothing is deleted.

-- Classes and students --------------------------------------------------------

create table public.classes (
	id uuid primary key default gen_random_uuid(),
	name text not null check (char_length(btrim(name)) between 2 and 80),
	teacher_name text not null default '' check (char_length(teacher_name) <= 80),
	-- 0 is Sunday.
	days smallint[] not null check (
		cardinality(days) between 1 and 7 and days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
	),
	starts time not null,
	ends time not null,
	place text not null default '' check (char_length(place) <= 120),
	meet_url text not null default '' check (
		meet_url = '' or (meet_url ~ '^https://' and char_length(meet_url) <= 300)
	),
	capacity smallint not null default 10 check (capacity between 1 and 200),
	-- A month. 0 means free.
	fee_sen bigint not null default 0 check (fee_sen between 0 and 10000000),
	active boolean not null default true,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (ends > starts)
);

create trigger classes_set_updated_at before update on public.classes
	for each row execute function private.set_updated_at();

-- Eight characters without look-alikes (0/O, 1/I/L), so it can be read out on the phone.
create function private.join_code() returns text
language sql volatile set search_path = '' as $$
	select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',
		1 + (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))::bit(24)::integer % 31), 1), '')
	from generate_series(1, 8);
$$;

create table public.students (
	id uuid primary key default gen_random_uuid(),
	name text not null check (char_length(btrim(name)) between 1 and 80),
	birth_year smallint check (birth_year between 1900 and 2100),
	gender text check (gender in ('L', 'P')),
	guardian_name text not null default '' check (char_length(guardian_name) <= 80),
	phone text not null default '' check (char_length(phone) <= 30),
	-- Where the student is now, for example "Iqra' 4" or "Juz 12".
	reached text not null default '' check (char_length(reached) <= 80),
	note text not null default '' check (char_length(note) <= 500),
	active boolean not null default true,
	joined_on date not null default private.today(),
	-- Typed once in the learner's app to connect it to this record.
	join_code text not null unique default private.join_code(),
	learner_id uuid unique references public.learners (id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index students_name_idx on public.students (active, name);

create trigger students_set_updated_at before update on public.students
	for each row execute function private.set_updated_at();

create table public.enrolments (
	id uuid primary key default gen_random_uuid(),
	class_id uuid not null references public.classes (id),
	student_id uuid not null references public.students (id),
	started_on date not null default private.today(),
	ended_on date,
	check (ended_on is null or ended_on >= started_on)
);

create unique index enrolments_open_idx on public.enrolments (class_id, student_id)
	where ended_on is null;
create index enrolments_student_idx on public.enrolments (student_id);

create table public.attendance (
	class_id uuid not null references public.classes (id),
	student_id uuid not null references public.students (id),
	day date not null,
	status text not null check (status in ('hadir', 'lewat', 'cuti', 'tidak')),
	marked_by uuid not null references public.accounts (id),
	marked_at timestamptz not null default now(),
	primary key (class_id, day, student_id)
);

create index attendance_student_idx on public.attendance (student_id, day desc);
create index attendance_marked_by_idx on public.attendance (marked_by);

-- A student who leaves also leaves every class.
create function private.student_left() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
	update public.enrolments set ended_on = greatest(started_on, private.today())
	where student_id = new.id and ended_on is null;
	return null;
end;
$$;

create trigger students_left after update of active on public.students
	for each row when (old.active and not new.active) execute function private.student_left();

-- Fees -------------------------------------------------------------------------

create table public.fees (
	id uuid primary key default gen_random_uuid(),
	student_id uuid not null references public.students (id),
	class_id uuid not null references public.classes (id),
	month date not null check (extract(day from month) = 1),
	amount_sen bigint not null check (amount_sen > 0),
	paid_sen bigint not null default 0 check (paid_sen >= 0),
	-- Let off: sponsored, on leave, or family discount.
	waived_reason text check (char_length(waived_reason) between 3 and 200),
	reminded_at timestamptz,
	created_at timestamptz not null default now(),
	unique (student_id, class_id, month)
);

create index fees_month_idx on public.fees (month);
create index fees_class_idx on public.fees (class_id);

alter table public.transactions add column fee_id uuid references public.fees (id);
create index transactions_fee_idx on public.transactions (fee_id);

-- Enquiries ----------------------------------------------------------------------

create table public.enquiries (
	id uuid primary key default gen_random_uuid(),
	name text not null check (char_length(btrim(name)) between 1 and 80),
	phone text not null check (phone ~ '^[0-9+ -]{8,20}$'),
	who text not null default 'anak' check (who in ('diri', 'anak', 'keluarga')),
	age smallint check (age between 3 and 100),
	interest text not null default '' check (char_length(interest) <= 200),
	source text not null default 'lain' check (source in ('whatsapp', 'tiktok', 'facebook',
		'instagram', 'youtube', 'google', 'poster', 'kawan', 'web', 'lain')),
	status text not null default 'baharu'
		check (status in ('baharu', 'dihubungi', 'cubaan', 'daftar', 'tutup')),
	follow_on date,
	note text not null default '' check (char_length(note) <= 1000),
	student_id uuid references public.students (id),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index enquiries_status_idx on public.enquiries (status, created_at desc);
create index enquiries_phone_idx on public.enquiries (phone);
create index enquiries_student_idx on public.enquiries (student_id);

create trigger enquiries_set_updated_at before update on public.enquiries
	for each row execute function private.set_updated_at();

-- Programmes: kuliah dhuha, school-holiday camps, talks --------------------------

create table public.programs (
	id uuid primary key default gen_random_uuid(),
	title text not null check (char_length(btrim(title)) between 2 and 120),
	kind text not null check (kind in ('kuliah', 'cuti_sekolah', 'kem', 'lain')),
	about text not null default '' check (char_length(about) <= 1000),
	speaker text not null default '' check (char_length(speaker) <= 120),
	place text not null default '' check (char_length(place) <= 200),
	starts_on date not null,
	ends_on date not null,
	starts time not null,
	ends time not null,
	capacity smallint not null default 40 check (capacity between 1 and 2000),
	fee_sen bigint not null default 0 check (fee_sen between 0 and 10000000),
	published boolean not null default false,
	cancelled boolean not null default false,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (ends_on >= starts_on)
);

create index programs_day_idx on public.programs (starts_on);

create trigger programs_set_updated_at before update on public.programs
	for each row execute function private.set_updated_at();

create table public.program_signups (
	id uuid primary key default gen_random_uuid(),
	program_id uuid not null references public.programs (id),
	name text not null check (char_length(btrim(name)) between 1 and 80),
	phone text not null check (phone ~ '^[0-9+ -]{8,20}$'),
	people smallint not null default 1 check (people between 1 and 10),
	account_id uuid references public.accounts (id) on delete set null,
	came boolean not null default false,
	cancelled boolean not null default false,
	transaction_id uuid references public.transactions (id),
	created_at timestamptz not null default now()
);

create unique index program_signups_once_idx on public.program_signups (program_id, phone)
	where not cancelled;
create index program_signups_account_idx on public.program_signups (account_id);
create index program_signups_transaction_idx on public.program_signups (transaction_id);

-- Tasmik: a learner records, the ustazah listens and answers ---------------------

create table public.tasmik (
	id uuid primary key default gen_random_uuid(),
	learner_id uuid not null references public.learners (id) on delete cascade,
	-- What was read, by name only. No Quran text is stored.
	title text not null check (char_length(btrim(title)) between 2 and 120),
	audio_path text not null unique check (audio_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(m4a|webm)$'),
	seconds smallint not null check (seconds between 1 and 300),
	created_at timestamptz not null default now(),
	-- One to three stars each.
	makhraj smallint check (makhraj between 1 and 3),
	tajwid smallint check (tajwid between 1 and 3),
	lancar smallint check (lancar between 1 and 3),
	feedback text not null default '' check (char_length(feedback) <= 1000),
	reviewed_by uuid references public.accounts (id),
	reviewed_at timestamptz
);

create index tasmik_waiting_idx on public.tasmik (created_at) where reviewed_at is null;
create index tasmik_learner_idx on public.tasmik (learner_id, created_at desc);
create index tasmik_reviewed_by_idx on public.tasmik (reviewed_by);

-- Social media plan --------------------------------------------------------------

create table public.posts (
	id uuid primary key default gen_random_uuid(),
	title text not null check (char_length(btrim(title)) between 2 and 120),
	topic text not null check (topic in ('tajwid', 'sirah', 'feqah', 'kuliah', 'promosi')),
	platforms text[] not null default '{}' check (
		platforms <@ array['tiktok', 'facebook', 'instagram', 'youtube', 'whatsapp']
	),
	caption text not null default '' check (char_length(caption) <= 2200),
	video_url text not null default '' check (
		video_url = '' or (video_url ~ '^https://' and char_length(video_url) <= 500)
	),
	planned_on date,
	status text not null default 'idea' check (status in ('idea', 'semak', 'lulus', 'siar')),
	-- What the ustazah wants changed.
	remark text not null default '' check (char_length(remark) <= 500),
	views integer not null default 0 check (views >= 0),
	approved_by uuid references public.accounts (id),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index posts_status_idx on public.posts (status, planned_on);
create index posts_approved_by_idx on public.posts (approved_by);

create trigger posts_set_updated_at before update on public.posts
	for each row execute function private.set_updated_at();

-- E-books --------------------------------------------------------------------------

create table public.ebooks (
	id uuid primary key default gen_random_uuid(),
	title text not null check (char_length(btrim(title)) between 2 and 120),
	about text not null default '' check (char_length(about) <= 600),
	price_sen bigint not null default 0 check (price_sen between 0 and 10000000),
	-- Handed out by my_ebooks() only after payment.
	file_url text not null default '' check (
		file_url = '' or (file_url ~ '^https://' and char_length(file_url) <= 500)
	),
	published boolean not null default false,
	created_at timestamptz not null default now()
);

create table public.ebook_orders (
	id uuid primary key default gen_random_uuid(),
	ebook_id uuid not null references public.ebooks (id),
	account_id uuid not null references public.accounts (id) on delete cascade,
	phone text not null check (phone ~ '^[0-9+ -]{8,20}$'),
	transaction_id uuid references public.transactions (id),
	created_at timestamptz not null default now(),
	unique (ebook_id, account_id)
);

create index ebook_orders_account_idx on public.ebook_orders (account_id);
create index ebook_orders_transaction_idx on public.ebook_orders (transaction_id);

-- Online plans: 30-day passes, confirmed by staff until FPX is connected -----------

create table public.passes (
	id uuid primary key default gen_random_uuid(),
	account_id uuid not null references public.accounts (id) on delete cascade,
	plan public.plan_id not null check (plan <> 'percuma'),
	price_sen bigint not null check (price_sen > 0),
	reference text not null default '' check (char_length(reference) <= 60),
	starts_on date,
	ends_on date,
	transaction_id uuid references public.transactions (id),
	rejected boolean not null default false,
	created_at timestamptz not null default now()
);

create index passes_account_idx on public.passes (account_id, ends_on);
create index passes_transaction_idx on public.passes (transaction_id);

-- Now the plan is real: the best pass that is running today.
create or replace function private.account_plan() returns public.plan_id
language sql stable security definer set search_path = '' as $$
	select coalesce((
		select max(plan) from public.passes
		where account_id = (select auth.uid()) and transaction_id is not null
			and private.today() between starts_on and ends_on
	), 'percuma'::public.plan_id);
$$;

-- Bank balance, typed once a week or a month. Drives "how many months can we last". ---

create table public.bank_balances (
	day date primary key,
	amount_sen bigint not null check (amount_sen between 0 and 100000000000),
	entered_by uuid not null default auth.uid() references public.accounts (id)
);

create index bank_balances_entered_by_idx on public.bank_balances (entered_by);

-- Notifications for the new parts --------------------------------------------------

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
	('transaksi', 'bayaran', 'invois', 'ringkasan', 'jadual', 'pengumuman', 'sistem',
	 'pertanyaan', 'yuran', 'tasmik', 'program', 'media', 'pelajar'));

create function private.notify_account(
	p_account uuid, p_kind text, p_title text, p_body text, p_url text
) returns void
language sql security definer set search_path = '' as $$
	insert into public.notifications (account_id, kind, title, body, url)
	select p_account, p_kind, left(p_title, 120), left(p_body, 600), p_url
	where p_account is not null;
$$;

create function private.account_of_student(p_student uuid) returns uuid
language sql stable security definer set search_path = '' as $$
	select l.account_id from public.students s join public.learners l on l.id = s.learner_id
	where s.id = p_student;
$$;

-- Classes: what staff do -------------------------------------------------------------

create function public.enrol(p_class uuid, p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_class public.classes;
begin
	perform private.require_role('admin');
	select * into v_class from public.classes where id = p_class for update;
	if not found or not v_class.active then
		raise exception 'Class not found' using errcode = 'P0002';
	end if;
	if not exists (select 1 from public.students where id = p_student and active) then
		raise exception 'Student not found' using errcode = 'P0002';
	end if;
	if exists (select 1 from public.enrolments
		where class_id = p_class and student_id = p_student and ended_on is null) then
		return;
	end if;
	if (select count(*) from public.enrolments where class_id = p_class and ended_on is null)
		>= v_class.capacity then
		raise exception 'This class is full' using errcode = '54000';
	end if;
	insert into public.enrolments (class_id, student_id) values (p_class, p_student);
	perform private.notify_account(private.account_of_student(p_student), 'jadual',
		'Kelas baharu: ' || v_class.name, 'Lihat hari dan masa dalam Jadual.', '/belajar/jadual');
end;
$$;

create function public.leave_class(p_class uuid, p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	update public.enrolments set ended_on = greatest(started_on, private.today())
	where class_id = p_class and student_id = p_student and ended_on is null;
end;
$$;

-- p_rows: { "<student id>": "hadir" | "lewat" | "cuti" | "tidak" }
create function public.save_attendance(p_class uuid, p_day date, p_rows jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_row record;
	v_count integer := 0;
	v_last text[];
begin
	perform private.check_day(p_day);
	for v_row in select key::uuid as student, value as status from jsonb_each_text(p_rows) loop
		if not exists (select 1 from public.enrolments
			where class_id = p_class and student_id = v_row.student and started_on <= p_day
				and (ended_on is null or ended_on >= p_day)) then
			raise exception 'This student is not in the class' using errcode = '22023';
		end if;
		insert into public.attendance as a (class_id, student_id, day, status, marked_by)
		values (p_class, v_row.student, p_day, v_row.status, v_me)
		on conflict (class_id, day, student_id) do update
		set status = excluded.status, marked_by = v_me, marked_at = now()
		where a.status <> excluded.status;
		if not found then continue; end if;
		v_count := v_count + 1;

		-- Two misses in a row: someone should call.
		if v_row.status = 'tidak' then
			select array_agg(status) into v_last from (
				select status from public.attendance
				where class_id = p_class and student_id = v_row.student
				order by day desc limit 2
			) x;
			if v_last = array['tidak', 'tidak'] then
				perform private.notify_staff('admin', null, 'pelajar',
					(select name from public.students where id = v_row.student)
						|| ' tidak hadir 2 kali berturut-turut',
					'Hubungi keluarga untuk bertanya khabar.',
					'/urus/pelajar?id=' || v_row.student);
			end if;
		end if;
	end loop;
	return v_count;
end;
$$;

-- Fees: what staff do ------------------------------------------------------------------

create function private.make_fees(p_month date) returns integer
language plpgsql security definer set search_path = '' as $$
declare
	v_month date := date_trunc('month', p_month)::date;
	v_count integer;
begin
	insert into public.fees (student_id, class_id, month, amount_sen)
	select e.student_id, e.class_id, v_month, c.fee_sen
	from public.enrolments e
	join public.classes c on c.id = e.class_id
	where c.active and c.fee_sen > 0
		and e.started_on < v_month + interval '1 month'
		and (e.ended_on is null or e.ended_on >= v_month)
	on conflict (student_id, class_id, month) do nothing;
	get diagnostics v_count = row_count;
	return v_count;
end;
$$;

-- Safe to press twice: a student is never billed twice for the same month and class.
create function public.make_fees(p_month date) returns integer
language plpgsql security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	if p_month is null or p_month not between private.today() - 366 and private.today() + 45 then
		raise exception 'The month is out of range' using errcode = '22023';
	end if;
	return private.make_fees(p_month);
end;
$$;

alter table public.transactions drop constraint transactions_source_check;
alter table public.transactions add constraint transactions_source_check
	check (source in ('taip', 'imbas', 'invois', 'yuran', 'program', 'ebook', 'pelan'));

create function private.month_label(p_month date) returns text
language sql immutable set search_path = '' as $$
	select (array['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos',
		'September', 'Oktober', 'November', 'Disember'])[extract(month from p_month)::integer]
		|| ' ' || extract(year from p_month)::integer;
$$;

create function public.pay_fee(p_id uuid, p_amount_sen bigint, p_method text, p_on date, p_key uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_fee public.fees;
	v_name text;
begin
	select * into v_fee from public.fees where id = p_id for update;
	if not found then
		raise exception 'Fee not found' using errcode = 'P0002';
	end if;
	if exists (select 1 from public.transactions where client_key = p_key and fee_id = p_id) then
		return;
	end if;
	if v_fee.waived_reason is not null then
		raise exception 'This fee is waived' using errcode = '22023';
	end if;
	if p_amount_sen is null or p_amount_sen < 1 or p_amount_sen > v_fee.amount_sen - v_fee.paid_sen then
		raise exception 'The amount is more than the balance' using errcode = '22023';
	end if;
	select name into v_name from public.students where id = v_fee.student_id;

	insert into public.transactions (client_key, unit_id, direction, amount_sen, category, method,
		occurred_on, party, note, source, fee_id, created_by)
	values (p_key, 'aqrj', 'masuk', p_amount_sen, 'yuran', p_method, private.check_day(p_on),
		v_name, 'Yuran ' || private.month_label(v_fee.month), 'yuran', p_id, v_me);

	perform private.notify_account(private.account_of_student(v_fee.student_id), 'yuran',
		'Terima kasih, bayaran diterima',
		private.rm(p_amount_sen) || ' untuk yuran ' || v_name || ', ' || private.month_label(v_fee.month) || '.',
		'/belajar/yuran');
end;
$$;

create function public.waive_fee(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	if char_length(btrim(coalesce(p_reason, ''))) < 3 then
		raise exception 'A reason is required' using errcode = '22023';
	end if;
	update public.fees set waived_reason = btrim(p_reason) where id = p_id and paid_sen = 0;
	if not found then
		raise exception 'Void the payments first' using errcode = '22023';
	end if;
end;
$$;

-- Notes that a WhatsApp reminder was opened, and tells the family's app as well.
create function public.remind_fee(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_fee public.fees;
begin
	perform private.require_role('admin');
	select * into v_fee from public.fees where id = p_id for update;
	if not found or v_fee.waived_reason is not null or v_fee.paid_sen >= v_fee.amount_sen then return; end if;
	if v_fee.reminded_at is null or v_fee.reminded_at < now() - interval '1 day' then
		perform private.notify_account(private.account_of_student(v_fee.student_id), 'yuran',
			'Peringatan mesra: yuran ' || private.month_label(v_fee.month),
			'Baki ' || private.rm(v_fee.amount_sen - v_fee.paid_sen) || '. Abaikan jika sudah dibayar.',
			'/belajar/yuran');
	end if;
	update public.fees set reminded_at = now() where id = p_id;
end;
$$;

-- A payment that belongs to a fee, a programme, an e-book or a plan cannot be turned into
-- something else. Voiding it takes the payment back everywhere.
create function private.guard_linked_payment() returns trigger
language plpgsql set search_path = '' as $$
begin
	if old.source in ('yuran', 'program', 'ebook', 'pelan') and (
		new.amount_sen <> old.amount_sen or new.direction <> old.direction
		or new.unit_id <> old.unit_id or new.category <> old.category
	) then
		raise exception 'Void this payment and record it again' using errcode = '22023';
	end if;
	return new;
end;
$$;

create trigger transactions_guard_linked before update on public.transactions
	for each row execute function private.guard_linked_payment();

create function private.refresh_linked_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
	if new.fee_id is not null then
		update public.fees set paid_sen = (
			select coalesce(sum(amount_sen), 0) from public.transactions
			where fee_id = new.fee_id and voided_at is null
		) where id = new.fee_id;
	end if;
	if tg_op = 'UPDATE' and new.voided_at is not null then
		update public.program_signups set transaction_id = null where transaction_id = new.id;
		update public.ebook_orders set transaction_id = null where transaction_id = new.id;
		update public.passes set transaction_id = null, starts_on = null, ends_on = null
		where transaction_id = new.id;
	end if;
	return null;
end;
$$;

create trigger transactions_refresh_linked after insert or update of voided_at on public.transactions
	for each row execute function private.refresh_linked_payment();

-- One income row for something that is paid in full. Returns its id.
create function private.record_sale(
	p_source text, p_category text, p_amount bigint, p_party text, p_note text, p_method text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
	v_id uuid;
begin
	insert into public.transactions (client_key, unit_id, direction, amount_sen, category, method,
		occurred_on, party, note, source, created_by)
	values (gen_random_uuid(), 'aqrj', 'masuk', p_amount, p_category, p_method, private.today(),
		left(p_party, 120), left(p_note, 500), p_source, (select auth.uid()))
	returning id into v_id;
	return v_id;
end;
$$;

-- Enquiries --------------------------------------------------------------------------------

-- Open to visitors, so it is careful: one open enquiry for each phone, and a daily limit.
-- It never says whether a phone number is already known.
create function public.submit_enquiry(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_phone text := btrim(coalesce(p ->> 'phone', ''));
	v_digits text := regexp_replace(v_phone, '\D', '', 'g');
	v_name text := btrim(coalesce(p ->> 'name', ''));
begin
	if char_length(v_digits) not between 9 and 13 or char_length(v_name) not between 1 and 80 then
		raise exception 'A name and a phone number are required' using errcode = '22023';
	end if;
	if (select count(*) from public.enquiries where created_at > now() - interval '1 day') >= 200 then
		raise exception 'Too many enquiries today' using errcode = '54000';
	end if;
	if exists (select 1 from public.enquiries
		where regexp_replace(phone, '\D', '', 'g') = v_digits and status in ('baharu', 'dihubungi', 'cubaan')) then
		return;
	end if;
	insert into public.enquiries (name, phone, who, age, interest, source, follow_on)
	values (v_name, v_phone, coalesce(p ->> 'who', 'anak'), (p ->> 'age')::smallint,
		left(btrim(coalesce(p ->> 'interest', '')), 200),
		case when p ->> 'source' in ('whatsapp', 'tiktok', 'facebook', 'instagram', 'youtube',
			'google', 'poster', 'kawan') then p ->> 'source' else 'web' end,
		private.today());
	perform private.notify_staff('admin', null, 'pertanyaan', 'Pertanyaan baharu: ' || v_name,
		'Balas melalui WhatsApp secepat mungkin.', '/urus/pertanyaan');
end;
$$;

-- Makes the student record from an enquiry. Pressing twice gives the same student.
create function public.enquiry_to_student(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
	v_row public.enquiries;
	v_student uuid;
begin
	perform private.require_role('admin');
	select * into v_row from public.enquiries where id = p_id for update;
	if not found then
		raise exception 'Enquiry not found' using errcode = 'P0002';
	end if;
	if v_row.student_id is not null then return v_row.student_id; end if;

	insert into public.students (name, guardian_name, phone, birth_year, note)
	values (v_row.name, case when v_row.who = 'diri' then '' else v_row.name end, v_row.phone,
		case when v_row.age is not null then extract(year from private.today())::integer - v_row.age end,
		v_row.interest)
	returning id into v_student;
	update public.enquiries set status = 'daftar', student_id = v_student, follow_on = null
	where id = p_id;
	return v_student;
end;
$$;

-- Programmes --------------------------------------------------------------------------------

create function private.seats_taken(p_program uuid) returns bigint
language sql stable security definer set search_path = '' as $$
	select coalesce(sum(people), 0) from public.program_signups
	where program_id = p_program and not cancelled;
$$;

create function public.open_programs()
returns table (id uuid, title text, kind text, about text, speaker text, place text,
	starts_on date, ends_on date, starts time, ends time, fee_sen bigint, seats_left bigint, joined boolean)
language sql stable security definer set search_path = '' as $$
	select p.id, p.title, p.kind, p.about, p.speaker, p.place, p.starts_on, p.ends_on, p.starts,
		p.ends, p.fee_sen, greatest(0, p.capacity - private.seats_taken(p.id)),
		exists (select 1 from public.program_signups s where s.program_id = p.id
			and s.account_id = (select auth.uid()) and not s.cancelled)
	from public.programs p
	where p.published and not p.cancelled and p.ends_on >= private.today()
	order by p.starts_on, p.starts limit 50;
$$;

create function public.join_program(p_program uuid, p_name text, p_phone text, p_people integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_program public.programs;
	v_staff boolean := private.has_role('admin');
begin
	select * into v_program from public.programs where id = p_program for update;
	if not found or v_program.cancelled or v_program.ends_on < private.today()
		or not (v_program.published or v_staff) then
		raise exception 'Programme not found' using errcode = 'P0002';
	end if;
	if exists (select 1 from public.program_signups
		where program_id = p_program and phone = btrim(p_phone) and not cancelled) then
		return;
	end if;
	if private.seats_taken(p_program) + coalesce(p_people, 1) > v_program.capacity then
		raise exception 'This programme is full' using errcode = '54000';
	end if;
	insert into public.program_signups (program_id, name, phone, people, account_id)
	values (p_program, btrim(p_name), btrim(p_phone), coalesce(p_people, 1),
		case when not v_staff then (select auth.uid()) end);
	if not v_staff then
		perform private.notify_staff('admin', null, 'program', 'Pendaftaran: ' || v_program.title,
			btrim(p_name) || ' · ' || coalesce(p_people, 1) || ' orang', '/urus/program?id=' || p_program);
	end if;
end;
$$;

create function public.pay_signup(p_id uuid, p_method text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_row public.program_signups;
	v_program public.programs;
begin
	perform private.require_role('admin');
	select * into v_row from public.program_signups where id = p_id for update;
	if not found or v_row.cancelled or v_row.transaction_id is not null then return; end if;
	select * into v_program from public.programs where id = v_row.program_id;
	if v_program.fee_sen = 0 then
		raise exception 'This programme is free' using errcode = '22023';
	end if;
	update public.program_signups set transaction_id = private.record_sale('program', 'program',
		v_program.fee_sen * v_row.people, v_row.name, v_program.title, p_method)
	where id = p_id;
end;
$$;

-- What a learner's app may read about its own student ------------------------------------------

create function public.link_student(p_learner uuid, p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
	v_name text;
begin
	if not private.owns_learner(p_learner) then
		raise exception 'Not your learner' using errcode = '42501';
	end if;
	if exists (select 1 from public.students where learner_id = p_learner) then
		raise exception 'Already connected' using errcode = '22023';
	end if;
	update public.students set learner_id = p_learner
	where join_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
		and learner_id is null and active
	returning name into v_name;
	if v_name is null then
		-- Slows down anyone who tries codes one after another.
		perform pg_sleep(0.5);
		raise exception 'Unknown code' using errcode = 'P0002';
	end if;
	return v_name;
end;
$$;

create function public.my_academy(p_learner uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
	v_student public.students;
begin
	if not private.owns_learner(p_learner) then
		raise exception 'Not your learner' using errcode = '42501';
	end if;
	select * into v_student from public.students where learner_id = p_learner;
	if not found then return null; end if;
	return jsonb_build_object(
		'name', v_student.name,
		'reached', v_student.reached,
		'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
				'teacher_name', c.teacher_name, 'days', c.days, 'starts', c.starts, 'ends', c.ends,
				'place', c.place, 'meet_url', c.meet_url) order by c.starts), '[]')
			from public.enrolments e join public.classes c on c.id = e.class_id
			where e.student_id = v_student.id and e.ended_on is null and c.active),
		'attendance', (select coalesce(jsonb_agg(jsonb_build_object('day', a.day, 'status', a.status,
				'class', a.name) order by a.day desc), '[]')
			from (select t.day, t.status, c.name from public.attendance t
				join public.classes c on c.id = t.class_id
				where t.student_id = v_student.id order by t.day desc limit 24) a),
		'fees', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'month', f.month,
				'class', c.name, 'amount_sen', f.amount_sen, 'paid_sen', f.paid_sen,
				'waived', f.waived_reason is not null) order by f.month desc), '[]')
			from public.fees f join public.classes c on c.id = f.class_id
			where f.student_id = v_student.id and f.month > private.today() - 400)
	);
end;
$$;

-- How to pay AQRJ. Shown to signed-in families; the same details are printed on invoices.
create function public.pay_info() returns jsonb
language sql stable security definer set search_path = '' as $$
	select jsonb_build_object('phone', phone, 'bank_name', bank_name,
		'bank_account_name', bank_account_name, 'bank_account_no', bank_account_no)
	from public.business_units where id = 'aqrj' and (select auth.uid()) is not null;
$$;

-- Tasmik ------------------------------------------------------------------------------------------

-- Two recordings a week for each learner, so the ustazah can answer every one of them.
create function public.submit_tasmik(
	p_learner uuid, p_title text, p_path text, p_seconds integer, p_consent_version text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := (select auth.uid());
	v_id uuid;
begin
	if v_me is null or not private.owns_learner(p_learner) then
		raise exception 'Not your learner' using errcode = '42501';
	end if;
	if split_part(p_path, '/', 1) <> v_me::text then
		raise exception 'Not your recording' using errcode = '42501';
	end if;
	perform 1 from public.learners where id = p_learner for update;
	if (select count(*) from public.tasmik
		where learner_id = p_learner and created_at > now() - interval '7 days') >= 2 then
		raise exception 'Two recordings a week' using errcode = '54000';
	end if;
	if not exists (select 1 from public.consents where learner_id = p_learner and kind = 'recording') then
		if coalesce(btrim(p_consent_version), '') = '' then
			raise exception 'Consent to record is required' using errcode = '22023';
		end if;
		insert into public.consents (account_id, learner_id, kind, version)
		values (v_me, p_learner, 'recording', btrim(p_consent_version));
	end if;
	insert into public.tasmik (learner_id, title, audio_path, seconds)
	values (p_learner, btrim(p_title), p_path, p_seconds) returning id into v_id;
	perform private.notify_staff('admin', null, 'tasmik',
		'Bacaan baharu: ' || (select display_name from public.learners where id = p_learner),
		btrim(p_title), '/urus/tasmik');
	return v_id;
end;
$$;

create function public.review_tasmik(
	p_id uuid, p_makhraj integer, p_tajwid integer, p_lancar integer, p_feedback text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_row public.tasmik;
begin
	update public.tasmik set makhraj = p_makhraj, tajwid = p_tajwid, lancar = p_lancar,
		feedback = btrim(coalesce(p_feedback, '')), reviewed_by = v_me, reviewed_at = now()
	where id = p_id and p_makhraj is not null and p_tajwid is not null and p_lancar is not null
	returning * into v_row;
	if v_row.id is null then
		raise exception 'Give stars for all three' using errcode = '22023';
	end if;
	perform private.notify_account(l.account_id, 'tasmik',
		'Bacaan ' || l.display_name || ' sudah disemak', v_row.title, '/belajar/tasmik')
	from public.learners l where l.id = v_row.learner_id;
end;
$$;

create function public.tasmik_queue(p_done boolean default false)
returns table (id uuid, learner_name text, birth_year smallint, title text, audio_path text,
	seconds smallint, created_at timestamptz, makhraj smallint, tajwid smallint, lancar smallint,
	feedback text, reviewed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	return query select t.id, l.display_name, l.birth_year, t.title, t.audio_path, t.seconds,
			t.created_at, t.makhraj, t.tajwid, t.lancar, t.feedback, t.reviewed_at
		from public.tasmik t join public.learners l on l.id = t.learner_id
		where (t.reviewed_at is not null) = p_done
		order by case when p_done then t.reviewed_at end desc, t.created_at limit 60;
end;
$$;

-- Social media: approval ------------------------------------------------------------------------------

-- An approved post that is changed goes back for approval, so what is posted is what was approved.
create function private.post_rules() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
	if new.status in ('lulus', 'siar') and old.status in ('lulus', 'siar')
		and (new.title, new.caption, new.video_url) is distinct from (old.title, old.caption, old.video_url) then
		new.status := 'semak';
	end if;
	if new.status = 'siar' and old.status not in ('lulus', 'siar') then
		raise exception 'Approve it first' using errcode = '22023';
	end if;
	if new.status = 'lulus' and old.status <> 'lulus' then
		new.approved_by := (select auth.uid());
		new.remark := '';
	elsif new.status in ('idea', 'semak') then
		new.approved_by := null;
	end if;
	if new.status = 'semak' and old.status <> 'semak' then
		perform private.notify_staff('admin', (select auth.uid()), 'media',
			'Untuk diluluskan: ' || new.title, 'Tonton, kemudian tekan Luluskan.', '/urus/media');
	end if;
	return new;
end;
$$;

create trigger posts_rules before update on public.posts
	for each row execute function private.post_rules();

-- E-books --------------------------------------------------------------------------------------------------

create function public.my_ebooks()
returns table (id uuid, title text, about text, price_sen bigint, state text, file_url text)
language sql stable security definer set search_path = '' as $$
	select b.id, b.title, b.about, b.price_sen,
		case when b.price_sen = 0 or o.transaction_id is not null then 'buka'
			when o.id is not null then 'menunggu' else 'jual' end,
		case when b.price_sen = 0 or o.transaction_id is not null then b.file_url else '' end
	from public.ebooks b
	left join public.ebook_orders o on o.ebook_id = b.id and o.account_id = (select auth.uid())
	where (select auth.uid()) is not null and (b.published or o.transaction_id is not null)
	order by b.created_at desc;
$$;

create function public.order_ebook(p_ebook uuid, p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := (select auth.uid());
	v_title text;
begin
	if v_me is null then
		raise exception 'Not signed in' using errcode = '28000';
	end if;
	select title into v_title from public.ebooks where id = p_ebook and published and price_sen > 0;
	if v_title is null then
		raise exception 'E-book not found' using errcode = 'P0002';
	end if;
	insert into public.ebook_orders (ebook_id, account_id, phone) values (p_ebook, v_me, btrim(p_phone))
	on conflict (ebook_id, account_id) do nothing;
	if found then
		perform private.notify_staff('admin', null, 'bayaran', 'Tempahan e-book: ' || v_title,
			private.account_label(v_me) || ' · ' || btrim(p_phone), '/urus/ebook');
	end if;
end;
$$;

create function public.pay_ebook_order(p_id uuid, p_method text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_order public.ebook_orders;
	v_book public.ebooks;
begin
	perform private.require_role('admin');
	select * into v_order from public.ebook_orders where id = p_id for update;
	if not found or v_order.transaction_id is not null then return; end if;
	select * into v_book from public.ebooks where id = v_order.ebook_id;
	update public.ebook_orders set transaction_id = private.record_sale('ebook', 'ebook',
		v_book.price_sen, private.account_label(v_order.account_id), v_book.title, p_method)
	where id = p_id;
	perform private.notify_account(v_order.account_id, 'bayaran', 'E-book anda sudah dibuka',
		v_book.title, '/belajar/ebook');
end;
$$;

create function public.list_ebook_orders()
returns table (id uuid, title text, price_sen bigint, buyer text, phone text, paid boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	return query select o.id, b.title, b.price_sen, private.account_label(o.account_id), o.phone,
			o.transaction_id is not null, o.created_at
		from public.ebook_orders o join public.ebooks b on b.id = o.ebook_id
		order by (o.transaction_id is not null), o.created_at desc limit 100;
end;
$$;

-- Online plans -------------------------------------------------------------------------------------------------

create function private.plan_price(p_plan public.plan_id) returns bigint
language sql immutable set search_path = '' as $$
	select case p_plan when 'asas' then 2900 when 'penuh' then 4900 end::bigint;
$$;

create function public.my_plan() returns jsonb
language sql stable security definer set search_path = '' as $$
	select jsonb_build_object('plan', private.account_plan(),
		'ends_on', (select max(ends_on) from public.passes where account_id = (select auth.uid())
			and transaction_id is not null and plan = private.account_plan() and ends_on >= private.today()),
		'waiting', (select plan from public.passes where account_id = (select auth.uid())
			and transaction_id is null and not rejected order by created_at desc limit 1));
$$;

-- "I have paid": staff check the bank account, then open the plan.
create function public.request_pass(p_plan public.plan_id, p_reference text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := (select auth.uid());
begin
	if v_me is null then
		raise exception 'Not signed in' using errcode = '28000';
	end if;
	perform 1 from public.accounts where id = v_me for update;
	if exists (select 1 from public.passes
		where account_id = v_me and transaction_id is null and not rejected) then
		raise exception 'A request is already waiting' using errcode = '54000';
	end if;
	insert into public.passes (account_id, plan, price_sen, reference)
	values (v_me, p_plan, private.plan_price(p_plan), btrim(coalesce(p_reference, '')));
	perform private.notify_staff('admin', null, 'bayaran',
		'Pelan ' || initcap(p_plan::text) || ': semak bayaran ' || private.rm(private.plan_price(p_plan)),
		private.account_label(v_me), '/urus/yuran?lihat=pelan');
end;
$$;

create function public.list_passes()
returns table (id uuid, buyer text, plan public.plan_id, price_sen bigint, reference text,
	created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	return query select p.id, private.account_label(p.account_id), p.plan, p.price_sen, p.reference,
			p.created_at
		from public.passes p where p.transaction_id is null and not p.rejected order by p.created_at;
end;
$$;

-- p_method null means that no money arrived.
create function public.settle_pass(p_id uuid, p_method text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_pass public.passes;
	v_from date;
begin
	perform private.require_role('admin');
	select * into v_pass from public.passes where id = p_id for update;
	if not found or v_pass.transaction_id is not null or v_pass.rejected then return; end if;

	if p_method is null then
		update public.passes set rejected = true where id = p_id;
		perform private.notify_account(v_pass.account_id, 'bayaran', 'Bayaran belum ditemui',
			'Sila semak semula atau hubungi AQRJ.', '/belajar/yuran');
		return;
	end if;

	-- Renewing early adds the days on top.
	select greatest(private.today(), coalesce(max(ends_on) + 1, private.today())) into v_from
	from public.passes
	where account_id = v_pass.account_id and plan = v_pass.plan and transaction_id is not null;

	update public.passes set starts_on = v_from, ends_on = v_from + 29,
		transaction_id = private.record_sale('pelan', 'yuran', v_pass.price_sen,
			private.account_label(v_pass.account_id), 'Pelan ' || initcap(v_pass.plan::text) || ' 30 hari', p_method)
	where id = p_id;
	perform private.notify_account(v_pass.account_id, 'bayaran',
		'Pelan ' || initcap(v_pass.plan::text) || ' sudah dibuka',
		'Selamat belajar! Semua tahap dalam pelan ini kini terbuka.', '/belajar/kursus');
end;
$$;

-- Lesson editing: the answers, which the browser cannot read from the table ----------------------------------------

create function public.staff_quiz(p_lesson uuid)
returns table (id uuid, "position" smallint, prompt text, options jsonb, correct_index smallint)
language plpgsql stable security definer set search_path = '' as $$
begin
	perform private.require_role('admin');
	return query select q.id, q.position, q.prompt, q.options, q.correct_index
		from public.quiz_questions q where q.lesson_id = p_lesson order by q.position;
end;
$$;

-- Saves a lesson with its video and quiz together.
create function public.save_lesson(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
	v_id uuid := p_id;
	v_level uuid := (p ->> 'level_id')::uuid;
	v_video text := btrim(coalesce(p ->> 'video', ''));
begin
	perform private.require_role('admin');
	if v_video <> '' and v_video !~ '^[A-Za-z0-9_-]{11}$' then
		raise exception 'Not a YouTube video' using errcode = '22023';
	end if;
	if v_id is null then
		insert into public.lessons (level_id, position, title, summary, published)
		values (v_level, (select coalesce(max(position), 0) + 1 from public.lessons where level_id = v_level),
			btrim(p ->> 'title'), btrim(coalesce(p ->> 'summary', '')), (p ->> 'published')::boolean)
		returning id into v_id;
	else
		update public.lessons set title = btrim(p ->> 'title'),
			summary = btrim(coalesce(p ->> 'summary', '')), published = (p ->> 'published')::boolean
		where id = v_id;
	end if;

	if v_video = '' then
		delete from public.lesson_media where lesson_id = v_id;
	else
		insert into public.lesson_media (lesson_id, provider, ref) values (v_id, 'youtube', v_video)
		on conflict (lesson_id) do update set provider = 'youtube', ref = excluded.ref;
	end if;

	delete from public.quiz_questions where lesson_id = v_id;
	insert into public.quiz_questions (lesson_id, position, prompt, options, correct_index)
	select v_id, n, btrim(q ->> 'prompt'), q -> 'options', (q ->> 'correct_index')::smallint
	from jsonb_array_elements(coalesce(p -> 'quiz', '[]')) with ordinality as x (q, n);
	return v_id;
end;
$$;

-- The home screen and the finance check --------------------------------------------------------------------------------

create function public.office_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
	v_day date := private.today();
begin
	perform private.require_role('admin');
	return jsonb_build_object(
		'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
				'starts', c.starts, 'ends', c.ends, 'place', c.place, 'teacher_name', c.teacher_name,
				'students', (select count(*) from public.enrolments e where e.class_id = c.id and e.ended_on is null),
				'marked', exists (select 1 from public.attendance a where a.class_id = c.id and a.day = v_day))
				order by c.starts), '[]')
			from public.classes c where c.active and extract(dow from v_day)::smallint = any (c.days)),
		'fees_open', (select count(*) from public.fees
			where waived_reason is null and paid_sen < amount_sen and month <= v_day),
		'fees_open_sen', (select coalesce(sum(amount_sen - paid_sen), 0) from public.fees
			where waived_reason is null and paid_sen < amount_sen and month <= v_day),
		'enquiries', (select count(*) from public.enquiries
			where status = 'baharu' or (status in ('dihubungi', 'cubaan') and follow_on <= v_day)),
		'tasmik', (select count(*) from public.tasmik where reviewed_at is null),
		'posts', (select count(*) from public.posts where status = 'semak'),
		'passes', (select count(*) from public.passes where transaction_id is null and not rejected),
		'orders', (select count(*) from public.ebook_orders where transaction_id is null),
		'students', (select count(*) from public.students where active),
		'program', (select jsonb_build_object('id', p.id, 'title', p.title, 'starts_on', p.starts_on,
				'starts', p.starts, 'taken', private.seats_taken(p.id), 'capacity', p.capacity)
			from public.programs p where not p.cancelled and p.published and p.ends_on >= v_day
			order by p.starts_on, p.starts limit 1)
	);
end;
$$;

-- Plain numbers only. The limits and the advice are in src/lib/office/health.ts.
create function public.finance_facts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
	v_day date := private.today();
	v_month date := date_trunc('month', private.today())::date;
	v_first date := (select min(occurred_on) from public.transactions where voided_at is null);
begin
	perform private.require_role('admin');
	return jsonb_build_object(
		'day', v_day,
		'billed_sen', (select coalesce(sum(amount_sen), 0) from public.fees
			where month = v_month and waived_reason is null),
		'collected_sen', (select coalesce(sum(paid_sen), 0) from public.fees
			where month = v_month and waived_reason is null),
		'old_fees_sen', (select coalesce(sum(amount_sen - paid_sen), 0) from public.fees
			where month < v_month and waived_reason is null and paid_sen < amount_sen),
		'late_invoices_sen', (select coalesce(sum(total_sen - paid_sen), 0) from public.documents
			where kind = 'invois' and status = 'baharu' and due_on < v_day),
		'late_invoices', (select count(*) from public.documents
			where kind = 'invois' and status = 'baharu' and due_on < v_day),
		-- The last three full months, or fewer when the records are younger.
		'months', (select coalesce(jsonb_agg(jsonb_build_object('month', g.m::date,
				'masuk_sen', (select coalesce(sum(amount_sen), 0) from public.transactions
					where voided_at is null and direction = 'masuk' and occurred_on >= g.m and occurred_on < g.m + interval '1 month'),
				'keluar_sen', (select coalesce(sum(amount_sen), 0) from public.transactions
					where voided_at is null and direction = 'keluar' and occurred_on >= g.m and occurred_on < g.m + interval '1 month')
				) order by g.m), '[]')
			from generate_series(v_month - interval '3 months', v_month - interval '1 month', interval '1 month') g (m)
			where v_first is not null and g.m >= date_trunc('month', v_first)),
		'this_month', (select jsonb_build_object(
				'masuk_sen', coalesce(sum(amount_sen) filter (where direction = 'masuk'), 0),
				'keluar_sen', coalesce(sum(amount_sen) filter (where direction = 'keluar'), 0))
			from public.transactions where voided_at is null and occurred_on >= v_month),
		'balance', (select jsonb_build_object('day', day, 'amount_sen', amount_sen)
			from public.bank_balances order by day desc limit 1),
		'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
				'capacity', c.capacity, 'students', (select count(*) from public.enrolments e
					where e.class_id = c.id and e.ended_on is null)) order by c.name), '[]')
			from public.classes c where c.active),
		'new_students', (select count(*) from public.students where joined_on > v_day - 90),
		'ads_sen', (select coalesce(sum(amount_sen), 0) from public.transactions
			where voided_at is null and direction = 'keluar' and category = 'iklan' and occurred_on > v_day - 90),
		'average_fee_sen', (select coalesce(avg(fee_sen), 0)::bigint from public.classes where active and fee_sen > 0)
	);
end;
$$;

create function public.save_balance(p_day date, p_amount_sen bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('super_admin');
begin
	insert into public.bank_balances (day, amount_sen, entered_by)
	values (private.check_day(p_day), p_amount_sen, v_me)
	on conflict (day) do update set amount_sen = excluded.amount_sen, entered_by = v_me;
end;
$$;

-- Timed jobs ---------------------------------------------------------------------------------------------------------------

alter function public.run_jobs(timestamptz) rename to run_office_jobs;
alter function public.run_office_jobs(timestamptz) set schema private;

create function private.run_academy_jobs(p_now timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_local timestamp := p_now at time zone 'Asia/Kuala_Lumpur';
	v_day date := v_local::date;
	v_hour integer := extract(hour from v_local)::integer;
	v_n bigint;
	v_text text;
	v_row record;
begin
	if v_hour >= 7 and private.once_a_day('kelas', v_day) then
		select count(*), string_agg(to_char(starts, 'HH24:MI') || ' ' || name, ', ' order by starts)
		into v_n, v_text from public.classes
		where active and extract(dow from v_day)::smallint = any (days);
		if v_n > 0 then
			perform private.notify_staff('admin', null, 'jadual', v_n || ' kelas hari ini', v_text, '/urus/kelas');
		end if;
	end if;

	if v_hour >= 8 and extract(day from v_day) = 1 and private.once_a_day('yuran_baharu', v_day) then
		v_n := private.make_fees(v_day);
		if v_n > 0 then
			perform private.notify_staff('admin', null, 'yuran',
				'Yuran ' || private.month_label(v_day) || ' sudah disediakan', v_n || ' bil untuk pelajar.', '/urus/yuran');
		end if;
	end if;

	-- The 5th: one gentle reminder to families whose app is connected.
	if v_hour >= 10 and extract(day from v_day) = 5 and private.once_a_day('ingat_yuran', v_day) then
		for v_row in
			select l.account_id, sum(f.amount_sen - f.paid_sen) as owed
			from public.fees f join public.students s on s.id = f.student_id
			join public.learners l on l.id = s.learner_id
			where f.waived_reason is null and f.paid_sen < f.amount_sen and f.month <= v_day
			group by 1
		loop
			perform private.notify_account(v_row.account_id, 'yuran', 'Peringatan mesra: yuran kelas',
				'Baki ' || private.rm(v_row.owed::bigint) || '. Abaikan jika sudah dibayar.', '/belajar/yuran');
		end loop;
	end if;

	if v_hour >= 9 and private.once_a_day('susulan', v_day) then
		select count(*) into v_n from public.enquiries
		where status in ('baharu', 'dihubungi', 'cubaan') and follow_on <= v_day;
		if v_n > 0 then
			perform private.notify_staff('admin', null, 'pertanyaan', v_n || ' pertanyaan perlu dihubungi',
				'Balas melalui WhatsApp hari ini.', '/urus/pertanyaan');
		end if;
	end if;

	if v_hour >= 10 and private.once_a_day('pelan_tamat', v_day) then
		perform private.notify_account(account_id, 'bayaran',
			'Pelan ' || initcap(plan::text) || ' tamat dalam 3 hari', 'Sambung supaya pelajaran terus terbuka.', '/belajar/yuran')
		from (select account_id, plan, max(ends_on) as last from public.passes
			where transaction_id is not null group by 1, 2) p where last = v_day + 3;
	end if;

	if v_hour >= 18 and private.once_a_day('program_esok', v_day) then
		perform private.notify_account(s.account_id, 'program', 'Esok: ' || p.title,
			concat_ws(' · ', to_char(p.starts, 'HH24:MI'), nullif(p.place, '')), '/belajar/jadual')
		from public.programs p join public.program_signups s on s.program_id = p.id
		where p.starts_on = v_day + 1 and p.published and not p.cancelled and not s.cancelled;
	end if;
end;
$$;

create function public.run_jobs(p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
begin
	perform private.run_office_jobs(p_now);
	perform private.run_academy_jobs(p_now);
end;
$$;

-- Row-level security -------------------------------------------------------------------------------------------------------------

do $$
declare
	v_table text;
begin
	foreach v_table in array array['classes', 'students', 'enrolments', 'attendance', 'fees', 'enquiries',
		'programs', 'program_signups', 'posts', 'ebooks', 'ebook_orders', 'bank_balances', 'passes', 'tasmik']
	loop
		execute format('alter table public.%I enable row level security', v_table);
		execute format('revoke all on public.%I from anon, authenticated', v_table);
		execute format('grant all on public.%I to service_role', v_table);
		execute format('grant select on public.%I to authenticated', v_table);
		execute format('create policy %I on public.%I for select to authenticated
			using ((select private.has_role(''admin'')))', v_table || '_staff_read', v_table);
	end loop;

	-- No money moves in these, so staff may write them directly.
	foreach v_table in array array['classes', 'students', 'enquiries', 'programs', 'posts', 'ebooks']
	loop
		execute format('create policy %I on public.%I for insert to authenticated
			with check ((select private.has_role(''admin'')))', v_table || '_staff_add', v_table);
		execute format('create policy %I on public.%I for update to authenticated
			using ((select private.has_role(''admin''))) with check ((select private.has_role(''admin'')))',
			v_table || '_staff_change', v_table);
	end loop;
end;
$$;

grant insert (name, teacher_name, days, starts, ends, place, meet_url, capacity, fee_sen),
	update (name, teacher_name, days, starts, ends, place, meet_url, capacity, fee_sen, active)
	on public.classes to authenticated;
grant insert (name, birth_year, gender, guardian_name, phone, reached, note),
	update (name, birth_year, gender, guardian_name, phone, reached, note, active)
	on public.students to authenticated;
grant insert (name, phone, who, age, interest, source, status, follow_on, note),
	update (name, phone, who, age, interest, source, status, follow_on, note)
	on public.enquiries to authenticated;
grant insert (title, kind, about, speaker, place, starts_on, ends_on, starts, ends, capacity, fee_sen, published),
	update (title, kind, about, speaker, place, starts_on, ends_on, starts, ends, capacity, fee_sen, published, cancelled)
	on public.programs to authenticated;
grant update (came, cancelled) on public.program_signups to authenticated;
create policy program_signups_staff_change on public.program_signups for update to authenticated
	using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));
grant insert (title, topic, platforms, caption, video_url, planned_on),
	update (title, topic, platforms, caption, video_url, planned_on, status, remark, views)
	on public.posts to authenticated;
grant insert (title, about, price_sen, file_url, published),
	update (title, about, price_sen, file_url, published)
	on public.ebooks to authenticated;

-- Learners see their own recordings and the ustazah's answer.
create policy tasmik_own on public.tasmik for select to authenticated
	using (private.owns_learner(learner_id));

revoke all on all functions in schema private from public;
-- Used as column defaults, which run as the person who adds the row.
grant execute on function private.today(), private.join_code() to authenticated, service_role;

revoke all on function public.enrol(uuid, uuid), public.leave_class(uuid, uuid),
	public.save_attendance(uuid, date, jsonb), public.make_fees(date),
	public.pay_fee(uuid, bigint, text, date, uuid), public.waive_fee(uuid, text), public.remind_fee(uuid),
	public.submit_enquiry(jsonb), public.enquiry_to_student(uuid), public.open_programs(),
	public.join_program(uuid, text, text, integer), public.pay_signup(uuid, text),
	public.link_student(uuid, text), public.my_academy(uuid), public.pay_info(),
	public.submit_tasmik(uuid, text, text, integer, text),
	public.review_tasmik(uuid, integer, integer, integer, text), public.tasmik_queue(boolean),
	public.my_ebooks(), public.order_ebook(uuid, text), public.pay_ebook_order(uuid, text),
	public.list_ebook_orders(), public.my_plan(), public.request_pass(public.plan_id, text),
	public.list_passes(), public.settle_pass(uuid, text), public.staff_quiz(uuid),
	public.save_lesson(uuid, jsonb), public.office_today(), public.finance_facts(),
	public.save_balance(date, bigint), public.run_jobs(timestamptz)
	from public, anon, authenticated;

grant execute on function public.enrol(uuid, uuid), public.leave_class(uuid, uuid),
	public.save_attendance(uuid, date, jsonb), public.make_fees(date),
	public.pay_fee(uuid, bigint, text, date, uuid), public.waive_fee(uuid, text), public.remind_fee(uuid),
	public.submit_enquiry(jsonb), public.enquiry_to_student(uuid), public.open_programs(),
	public.join_program(uuid, text, text, integer), public.pay_signup(uuid, text),
	public.link_student(uuid, text), public.my_academy(uuid), public.pay_info(),
	public.submit_tasmik(uuid, text, text, integer, text),
	public.review_tasmik(uuid, integer, integer, integer, text), public.tasmik_queue(boolean),
	public.my_ebooks(), public.order_ebook(uuid, text), public.pay_ebook_order(uuid, text),
	public.list_ebook_orders(), public.my_plan(), public.request_pass(public.plan_id, text),
	public.list_passes(), public.settle_pass(uuid, text), public.staff_quiz(uuid),
	public.save_lesson(uuid, jsonb), public.office_today(), public.finance_facts(),
	public.save_balance(date, bigint)
	to authenticated;

-- The only two things a visitor may do.
grant execute on function public.submit_enquiry(jsonb), public.open_programs() to anon;

grant execute on function public.run_jobs(timestamptz) to service_role;

-- Recordings: private. A family may add and hear its own; staff may hear all.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tasmik', 'tasmik', false, 6291456, array['audio/mp4', 'audio/webm'])
on conflict (id) do nothing;

create policy tasmik_select on storage.objects for select to authenticated
	using (bucket_id = 'tasmik' and (
		split_part(name, '/', 1) = (select auth.uid())::text or (select private.has_role('admin'))));
create policy tasmik_insert on storage.objects for insert to authenticated
	with check (bucket_id = 'tasmik' and split_part(name, '/', 1) = (select auth.uid())::text);
