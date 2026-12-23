-- The staff side ("Urus"): daily money, receipts, quotations, invoices,
-- notifications and staff roles, for every AQRJ business.
--
-- Who may do what:
--   * super_admin  everything, plus: tick transactions as checked, change business
--                  details, add or remove staff, read the change log.
--   * admin        the teacher/ustazah: record money, scan receipts, make quotations
--                  and invoices, send announcements.
--   * everyone else sees none of these tables, only their own notifications.
--
-- Rules kept here:
--   * Money is a whole number of sen. Never a decimal.
--   * Nothing is deleted. A mistake is voided, with a reason, and stays visible.
--   * The browser writes through the functions below, not to the tables.
--   * Dates are Malaysian dates.

-- A super admin passes every admin check.
create or replace function private.has_role(p_role public.user_role) returns boolean
language sql stable security definer set search_path = '' as $$
	select exists (
		select 1 from public.user_roles
		where account_id = (select auth.uid()) and (role = p_role or role = 'super_admin')
	);
$$;

create function private.today() returns date
language sql stable set search_path = '' as $$
	select (now() at time zone 'Asia/Kuala_Lumpur')::date;
$$;

create function private.rm(p_sen bigint) returns text
language sql immutable set search_path = '' as $$
	select 'RM' || to_char(p_sen / 100.0, 'FM999,999,990.00');
$$;

create function private.require_role(p_role public.user_role) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
	if (select auth.uid()) is null then
		raise exception 'Not signed in' using errcode = '28000';
	end if;
	if not private.has_role(p_role) then
		raise exception 'Not allowed' using errcode = '42501';
	end if;
	return (select auth.uid());
end;
$$;

-- Businesses -----------------------------------------------------------------

create table public.business_units (
	id text primary key check (id ~ '^[a-z_]{2,20}$'),
	name text not null check (char_length(btrim(name)) between 2 and 80),
	-- For lists and notifications.
	short_name text not null check (char_length(short_name) between 2 and 20),
	-- Starts every document number, for example AQRJ/INV/2026/002.
	doc_prefix text not null unique check (doc_prefix ~ '^[A-Z]{2,8}$'),
	address text not null default '' check (char_length(address) <= 200),
	phone text not null default '' check (char_length(phone) <= 60),
	email text not null default '' check (char_length(email) <= 120),
	bank_name text not null default '' check (char_length(bank_name) <= 60),
	bank_account_name text not null default '' check (char_length(bank_account_name) <= 120),
	bank_account_no text not null default '' check (bank_account_no ~ '^[0-9 -]{0,34}$'),
	quote_terms text not null default '' check (char_length(quote_terms) <= 1500),
	invoice_terms text not null default '' check (char_length(invoice_terms) <= 1500),
	sort smallint not null default 0,
	updated_at timestamptz not null default now()
);

create trigger business_units_set_updated_at before update on public.business_units
	for each row execute function private.set_updated_at();

insert into public.business_units (id, name, short_name, doc_prefix, address, sort) values
	('aqrj', 'Akademi Quran Raudhatul Jannah', 'AQRJ', 'AQRJ',
	 'Jln Sejati 3/1, Taman Sejati, 32000 Sitiawan, Perak', 1),
	('cuci', 'Servis Cuci Rumah', 'Cuci Rumah', 'SCR', '', 2);

-- Quotations and invoices ----------------------------------------------------

create table public.document_counters (
	unit_id text not null references public.business_units (id),
	kind text not null check (kind in ('sebut_harga', 'invois')),
	year smallint not null,
	last integer not null check (last >= 0),
	primary key (unit_id, kind, year)
);

-- AQRJ/SH/2026/001 and AQRJ/INV/2026/001 were made by hand before this system.
insert into public.document_counters (unit_id, kind, year, last) values
	('aqrj', 'sebut_harga', 2026, 1),
	('aqrj', 'invois', 2026, 1);

create table public.documents (
	id uuid primary key default gen_random_uuid(),
	-- Made by the app before sending, so a retry never creates a second document.
	client_key uuid not null unique,
	kind text not null check (kind in ('sebut_harga', 'invois')),
	unit_id text not null references public.business_units (id),
	number text not null unique,
	status text not null default 'baharu' check (status in ('baharu', 'diterima', 'dibayar', 'batal')),
	category text not null check (
		category in ('yuran', 'sewa', 'program', 'ebook', 'servis', 'derma', 'lain')
	),
	customer_name text not null check (char_length(btrim(customer_name)) between 1 and 120),
	customer_org text not null default '' check (char_length(customer_org) <= 120),
	customer_phone text not null default '' check (char_length(customer_phone) <= 30),
	customer_email text not null default '' check (char_length(customer_email) <= 120),
	customer_address text not null default '' check (char_length(customer_address) <= 300),
	issued_on date not null,
	-- Quotation: valid until. Invoice: pay by.
	due_on date not null,
	-- When the room is used or the house is cleaned. Drives the "coming up" list.
	service_on date,
	service_from time,
	service_to time,
	service_place text not null default '' check (char_length(service_place) <= 300),
	-- [{ "d": description, "q": quantity, "u": unit price in sen }]
	items jsonb not null check (jsonb_typeof(items) = 'array'),
	subtotal_sen bigint not null check (subtotal_sen > 0),
	discount_sen bigint not null default 0 check (discount_sen >= 0),
	total_sen bigint generated always as (subtotal_sen - discount_sen) stored check (total_sen > 0),
	paid_sen bigint not null default 0 check (paid_sen >= 0),
	note text not null default '' check (char_length(note) <= 1000),
	from_id uuid references public.documents (id),
	cancel_reason text check (char_length(cancel_reason) <= 300),
	created_by uuid not null references public.accounts (id),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (due_on >= issued_on)
);

create index documents_list_idx on public.documents (kind, issued_on desc, created_at desc);
create index documents_service_idx on public.documents (service_on) where service_on is not null;
create index documents_from_idx on public.documents (from_id);
create index documents_created_by_idx on public.documents (created_by);
create index documents_unit_idx on public.documents (unit_id);

create trigger documents_set_updated_at before update on public.documents
	for each row execute function private.set_updated_at();

-- Money in and out -----------------------------------------------------------

create type public.money_direction as enum ('masuk', 'keluar');

create table public.transactions (
	id uuid primary key default gen_random_uuid(),
	client_key uuid not null unique,
	unit_id text not null references public.business_units (id),
	direction public.money_direction not null,
	-- Up to RM1,000,000, which catches a slipped decimal point.
	amount_sen bigint not null check (amount_sen between 1 and 100000000),
	category text not null,
	method text not null check (method in ('tunai', 'pindahan', 'duitnow', 'fpx', 'kad', 'lain')),
	occurred_on date not null,
	party text not null default '' check (char_length(party) <= 120),
	ref_no text not null default '' check (char_length(ref_no) <= 60),
	note text not null default '' check (char_length(note) <= 500),
	source text not null default 'taip' check (source in ('taip', 'imbas', 'invois')),
	-- Path in the private "resit" storage bucket.
	receipt_path text check (receipt_path ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.(jpg|webp)$'),
	document_id uuid references public.documents (id),
	created_by uuid not null references public.accounts (id),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	reviewed_by uuid references public.accounts (id),
	reviewed_at timestamptz,
	voided_by uuid references public.accounts (id),
	voided_at timestamptz,
	void_reason text check (char_length(void_reason) <= 300),
	check (
		(direction = 'masuk' and category in
			('yuran', 'sewa', 'program', 'ebook', 'servis', 'derma', 'lain'))
		or (direction = 'keluar' and category in
			('gaji', 'premis', 'bil', 'barang', 'minyak', 'makanan', 'iklan', 'perisian', 'lain'))
	)
);

create index transactions_day_idx on public.transactions (occurred_on desc, created_at desc);
create index transactions_unreviewed_idx on public.transactions (occurred_on)
	where reviewed_at is null and voided_at is null;
create index transactions_document_idx on public.transactions (document_id);
create index transactions_created_by_idx on public.transactions (created_by);
create index transactions_unit_idx on public.transactions (unit_id);

create trigger transactions_set_updated_at before update on public.transactions
	for each row execute function private.set_updated_at();

-- Change log -----------------------------------------------------------------

create table public.audit_log (
	id bigint generated always as identity primary key,
	table_name text not null,
	row_id uuid not null,
	action text not null check (action in ('cipta', 'ubah')),
	-- For a change: { column: [before, after] }.
	changes jsonb not null default '{}',
	account_id uuid,
	at timestamptz not null default now()
);

create index audit_log_row_idx on public.audit_log (row_id, at);

create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
	v_changes jsonb := '{}';
begin
	if tg_op = 'UPDATE' then
		select coalesce(jsonb_object_agg(n.key, jsonb_build_array(o.value, n.value)), '{}')
		into v_changes
		from jsonb_each(to_jsonb(new)) n
		join jsonb_each(to_jsonb(old)) o on o.key = n.key
		where n.value is distinct from o.value and n.key <> 'updated_at';
		if v_changes = '{}' then return null; end if;
	end if;

	insert into public.audit_log (table_name, row_id, action, changes, account_id)
	values (tg_table_name, new.id, case when tg_op = 'INSERT' then 'cipta' else 'ubah' end,
		v_changes, (select auth.uid()));
	return null;
end;
$$;

create trigger transactions_audit after insert or update on public.transactions
	for each row execute function private.write_audit();
create trigger documents_audit after insert or update on public.documents
	for each row execute function private.write_audit();

-- Notifications --------------------------------------------------------------

create table public.notifications (
	id uuid primary key default gen_random_uuid(),
	account_id uuid not null references public.accounts (id) on delete cascade,
	kind text not null check (kind in
		('transaksi', 'bayaran', 'invois', 'ringkasan', 'jadual', 'pengumuman', 'sistem')),
	title text not null check (char_length(title) between 1 and 120),
	body text not null default '' check (char_length(body) <= 600),
	-- A page inside this app, never another site.
	url text not null check (url ~ '^/[a-z]' and char_length(url) <= 200),
	created_at timestamptz not null default now(),
	read_at timestamptz,
	push_claimed_at timestamptz
);

create index notifications_mine_idx on public.notifications (account_id, created_at desc);
create index notifications_outbox_idx on public.notifications (created_at)
	where push_claimed_at is null;

-- One row for each phone or computer that said yes to notifications.
create table public.push_subscriptions (
	endpoint text primary key check (
		char_length(endpoint) <= 1000 and endpoint ~
		'^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'
	),
	account_id uuid not null references public.accounts (id) on delete cascade,
	p256dh text not null check (char_length(p256dh) between 80 and 100),
	auth text not null check (char_length(auth) between 20 and 30),
	created_at timestamptz not null default now()
);

create index push_subscriptions_account_idx on public.push_subscriptions (account_id);

create table public.announcements (
	id uuid primary key default gen_random_uuid(),
	title text not null check (char_length(btrim(title)) between 1 and 120),
	body text not null check (char_length(btrim(body)) between 1 and 600),
	audience text not null check (audience in ('pelajar', 'staf', 'semua')),
	recipients integer not null default 0,
	created_by uuid not null references public.accounts (id),
	created_at timestamptz not null default now()
);

create index announcements_created_by_idx on public.announcements (created_by);

-- Which timed jobs already ran on which day.
create table public.job_runs (
	name text not null,
	day date not null,
	ran_at timestamptz not null default now(),
	primary key (name, day)
);

create function private.notify_staff(
	p_role public.user_role, p_except uuid, p_kind text, p_title text, p_body text, p_url text
) returns void
language sql security definer set search_path = '' as $$
	insert into public.notifications (account_id, kind, title, body, url)
	select distinct r.account_id, p_kind, left(p_title, 120), left(p_body, 600), p_url
	from public.user_roles r
	where (r.role = 'super_admin' or r.role = p_role)
		and r.role in ('admin', 'super_admin')
		and r.account_id is distinct from p_except;
$$;

create function private.account_label(p_account uuid) returns text
language sql stable security definer set search_path = '' as $$
	select coalesce(nullif(btrim(a.full_name), ''), split_part(u.email, '@', 1), 'Staf')
	from public.accounts a join auth.users u on u.id = a.id
	where a.id = p_account;
$$;

-- The super admin hears about every new or voided entry made by someone else.
create function private.transaction_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
	v_unit text := (select short_name from public.business_units where id = new.unit_id);
	v_word text := case new.direction when 'masuk' then 'Duit masuk ' else 'Duit keluar ' end;
	v_url text := '/urus/transaksi/butiran?id=' || new.id;
	v_who text := private.account_label((select auth.uid()));
begin
	if tg_op = 'INSERT' then
		perform private.notify_staff('super_admin', (select auth.uid()), 'transaksi',
			v_word || private.rm(new.amount_sen),
			concat_ws(' · ', v_unit, nullif(new.party, ''), 'direkod oleh ' || v_who), v_url);
	elsif old.voided_at is null and new.voided_at is not null then
		perform private.notify_staff('super_admin', (select auth.uid()), 'transaksi',
			'Dibatalkan: ' || v_word || private.rm(new.amount_sen),
			concat_ws(' · ', v_unit, new.void_reason, 'oleh ' || v_who), v_url);
	end if;
	return null;
end;
$$;

create trigger transactions_notice after insert or update of voided_at on public.transactions
	for each row execute function private.transaction_notice();

-- Keeps an invoice's paid amount equal to the payments that are not voided.
create function private.refresh_invoice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
	v_paid bigint;
	v_doc public.documents;
begin
	if new.document_id is null then return null; end if;

	select coalesce(sum(amount_sen), 0) into v_paid
	from public.transactions where document_id = new.document_id and voided_at is null;

	update public.documents
	set paid_sen = v_paid,
		status = case
			when status = 'batal' then status
			when v_paid >= total_sen then 'dibayar'
			else 'baharu' end
	where id = new.document_id
	returning * into v_doc;

	if tg_op = 'INSERT' and v_doc.status = 'dibayar' then
		perform private.notify_staff('admin', (select auth.uid()), 'bayaran',
			v_doc.number || ' telah dibayar',
			v_doc.customer_name || ' · ' || private.rm(v_doc.total_sen),
			'/urus/dokumen/butiran?id=' || v_doc.id);
	end if;
	return null;
end;
$$;

create trigger transactions_refresh_invoice after insert or update of voided_at on public.transactions
	for each row execute function private.refresh_invoice();

-- Staff ----------------------------------------------------------------------

create table public.staff_invites (
	email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
	role public.user_role not null check (role in ('admin', 'super_admin')),
	invited_by uuid not null references public.accounts (id),
	created_at timestamptz not null default now()
);

create index staff_invites_invited_by_idx on public.staff_invites (invited_by);

-- The caller's role. Also collects a waiting invitation, but only once the
-- e-mail address has been proved, so nobody can claim someone else's.
create function public.my_access() returns text
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := (select auth.uid());
	v_role public.user_role;
begin
	if v_me is null then return null; end if;

	delete from public.staff_invites i using auth.users u
	where u.id = v_me and u.email_confirmed_at is not null and i.email = lower(u.email)
	returning i.role into v_role;

	if v_role is not null then
		insert into public.user_roles (account_id, role) values (v_me, v_role)
		on conflict do nothing;
	end if;

	return (select role::text from public.user_roles where account_id = v_me
		order by (role = 'super_admin') desc, (role = 'admin') desc limit 1);
end;
$$;

create function public.list_staff()
returns table (account_id uuid, email text, full_name text, role text, waiting boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
	perform private.require_role('super_admin');
	return query
		select r.account_id, u.email::text, a.full_name, r.role::text, false
		from public.user_roles r
		join auth.users u on u.id = r.account_id
		join public.accounts a on a.id = r.account_id
		where r.role in ('admin', 'super_admin')
		union all
		select null, i.email, '', i.role::text, true from public.staff_invites i
		order by 5, 2;
end;
$$;

create function public.set_staff(p_email text, p_role public.user_role) returns text
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('super_admin');
	v_email text := lower(btrim(coalesce(p_email, '')));
	v_account uuid;
begin
	if p_role is null or p_role not in ('admin', 'super_admin') then
		raise exception 'Unknown staff role' using errcode = '22023';
	end if;

	select id into v_account from auth.users
	where lower(email) = v_email and email_confirmed_at is not null;

	if v_account is null then
		insert into public.staff_invites (email, role, invited_by) values (v_email, p_role, v_me)
		on conflict (email) do update set role = excluded.role, invited_by = excluded.invited_by;
		return 'dijemput';
	end if;

	if v_account = v_me then
		raise exception 'You cannot change your own role' using errcode = '22023';
	end if;

	delete from public.user_roles where account_id = v_account and role in ('admin', 'super_admin');
	insert into public.user_roles (account_id, role) values (v_account, p_role);
	insert into public.notifications (account_id, kind, title, body, url)
	values (v_account, 'sistem', 'Anda kini staf AQRJ', 'Buka bahagian Urus untuk bermula.', '/urus');
	return 'aktif';
end;
$$;

-- A super admin cannot remove themselves, so there is always at least one.
create function public.remove_staff(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('super_admin');
	v_email text := lower(btrim(coalesce(p_email, '')));
	v_account uuid;
begin
	delete from public.staff_invites where email = v_email;
	select id into v_account from auth.users where lower(email) = v_email;
	if v_account = v_me then
		raise exception 'You cannot remove yourself' using errcode = '22023';
	end if;
	delete from public.user_roles where account_id = v_account and role in ('admin', 'super_admin');
end;
$$;

-- Recording money ------------------------------------------------------------

create function private.check_day(p_day date) returns date
language plpgsql stable set search_path = '' as $$
begin
	if p_day is null or p_day > private.today() or p_day < private.today() - 730 then
		raise exception 'The date must be today or in the last two years' using errcode = '22023';
	end if;
	return p_day;
end;
$$;

create function public.record_transaction(p jsonb) returns public.transactions
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_row public.transactions;
begin
	select * into v_row from public.transactions
	where client_key = (p ->> 'client_key')::uuid and created_by = v_me;
	if found then return v_row; end if;

	insert into public.transactions (client_key, unit_id, direction, amount_sen, category, method,
		occurred_on, party, ref_no, note, source, receipt_path, created_by)
	values ((p ->> 'client_key')::uuid, p ->> 'unit_id',
		(p ->> 'direction')::public.money_direction, (p ->> 'amount_sen')::bigint,
		p ->> 'category', p ->> 'method', private.check_day((p ->> 'occurred_on')::date),
		btrim(coalesce(p ->> 'party', '')), btrim(coalesce(p ->> 'ref_no', '')),
		btrim(coalesce(p ->> 'note', '')),
		case when p ->> 'source' = 'imbas' then 'imbas' else 'taip' end,
		p ->> 'receipt_path', v_me)
	returning * into v_row;
	return v_row;
end;
$$;

-- An admin may correct an entry until the super admin has checked it.
create function private.lock_transaction(p_id uuid) returns public.transactions
language plpgsql security definer set search_path = '' as $$
declare
	v_row public.transactions;
begin
	perform private.require_role('admin');
	select * into v_row from public.transactions where id = p_id for update;
	if not found then
		raise exception 'Transaction not found' using errcode = 'P0002';
	end if;
	if v_row.voided_at is not null then
		raise exception 'This transaction is already voided' using errcode = '22023';
	end if;
	if v_row.reviewed_at is not null and not private.has_role('super_admin') then
		raise exception 'This transaction was already checked' using errcode = '42501';
	end if;
	return v_row;
end;
$$;

create function public.update_transaction(p_id uuid, p jsonb) returns public.transactions
language plpgsql security definer set search_path = '' as $$
declare
	v_old public.transactions := private.lock_transaction(p_id);
	v_row public.transactions;
begin
	-- A payment belongs to its invoice: only the wording may change.
	if v_old.document_id is not null and (
		(p ->> 'amount_sen')::bigint <> v_old.amount_sen
		or p ->> 'direction' <> v_old.direction::text or p ->> 'unit_id' <> v_old.unit_id
	) then
		raise exception 'Void this payment and record it again' using errcode = '22023';
	end if;

	update public.transactions set
		unit_id = p ->> 'unit_id', direction = (p ->> 'direction')::public.money_direction,
		amount_sen = (p ->> 'amount_sen')::bigint, category = p ->> 'category',
		method = p ->> 'method', occurred_on = private.check_day((p ->> 'occurred_on')::date),
		party = btrim(coalesce(p ->> 'party', '')), ref_no = btrim(coalesce(p ->> 'ref_no', '')),
		note = btrim(coalesce(p ->> 'note', '')),
		reviewed_at = null, reviewed_by = null
	where id = p_id returning * into v_row;
	return v_row;
end;
$$;

create function public.void_transaction(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
	perform private.lock_transaction(p_id);
	if char_length(btrim(coalesce(p_reason, ''))) < 3 then
		raise exception 'A reason is required' using errcode = '22023';
	end if;
	update public.transactions
	set voided_at = now(), voided_by = (select auth.uid()), void_reason = btrim(p_reason)
	where id = p_id;
end;
$$;

create function public.review_transactions(p_ids uuid[], p_checked boolean) returns integer
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('super_admin');
	v_count integer;
begin
	update public.transactions
	set reviewed_at = case when p_checked then now() end,
		reviewed_by = case when p_checked then v_me end
	where id = any (p_ids) and voided_at is null and (reviewed_at is null) = p_checked;
	get diagnostics v_count = row_count;
	return v_count;
end;
$$;

-- Totals. Run as the caller, so row-level security still applies.
create function public.day_totals(p_from date, p_to date)
returns table (day date, unit_id text, masuk_sen bigint, keluar_sen bigint, entries bigint, unchecked bigint)
language sql stable security invoker set search_path = '' as $$
	select occurred_on, t.unit_id,
		coalesce(sum(amount_sen) filter (where direction = 'masuk'), 0)::bigint,
		coalesce(sum(amount_sen) filter (where direction = 'keluar'), 0)::bigint,
		count(*), count(*) filter (where reviewed_at is null)
	from public.transactions t
	where occurred_on between p_from and p_to and voided_at is null
	group by 1, 2 order by 1, 2;
$$;

create function public.category_totals(p_from date, p_to date)
returns table (unit_id text, direction public.money_direction, category text, total_sen bigint, entries bigint)
language sql stable security invoker set search_path = '' as $$
	select t.unit_id, t.direction, t.category, sum(amount_sen)::bigint, count(*)
	from public.transactions t
	where occurred_on between p_from and p_to and voided_at is null
	group by 1, 2, 3 order by 4 desc;
$$;

-- Making documents -----------------------------------------------------------

create function private.next_number(p_unit text, p_kind text, p_day date) returns text
language plpgsql security definer set search_path = '' as $$
declare
	v_year integer := extract(year from p_day)::integer;
	v_next integer;
begin
	insert into public.document_counters as c (unit_id, kind, year, last)
	values (p_unit, p_kind, v_year, 1)
	on conflict (unit_id, kind, year) do update set last = c.last + 1
	returning last into v_next;

	return (select doc_prefix from public.business_units where id = p_unit)
		|| case p_kind when 'sebut_harga' then '/SH/' else '/INV/' end
		|| v_year || '/' || lpad(v_next::text, greatest(3, length(v_next::text)), '0');
end;
$$;

-- Checks each line and adds them up. The app's own total is never trusted.
create function private.items_total(p_items jsonb) returns bigint
language plpgsql immutable set search_path = '' as $$
declare
	v_item jsonb;
	v_total bigint := 0;
begin
	if jsonb_typeof(p_items) is distinct from 'array'
		or jsonb_array_length(p_items) not between 1 and 20 then
		raise exception 'A document needs 1 to 20 lines' using errcode = '22023';
	end if;
	for v_item in select value from jsonb_array_elements(p_items) loop
		if char_length(btrim(coalesce(v_item ->> 'd', ''))) not between 1 and 300
			or jsonb_typeof(v_item -> 'q') is distinct from 'number'
			or jsonb_typeof(v_item -> 'u') is distinct from 'number'
			or (v_item ->> 'q')::numeric not between 0.01 and 10000
			or (v_item ->> 'u')::numeric not between 0 and 100000000
			or (v_item ->> 'u')::numeric <> trunc((v_item ->> 'u')::numeric) then
			raise exception 'A line is not valid' using errcode = '22023';
		end if;
		v_total := v_total + round((v_item ->> 'q')::numeric * (v_item ->> 'u')::numeric);
	end loop;
	return v_total;
end;
$$;

create function public.save_document(p_id uuid, p jsonb) returns public.documents
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_items jsonb := p -> 'items';
	v_total bigint := private.items_total(p -> 'items');
	v_discount bigint := coalesce((p ->> 'discount_sen')::bigint, 0);
	v_issued date := (p ->> 'issued_on')::date;
	v_row public.documents;
begin
	if v_issued is null or v_issued not between private.today() - 730 and private.today() + 60 then
		raise exception 'The date is out of range' using errcode = '22023';
	end if;

	if p_id is null then
		select * into v_row from public.documents
		where client_key = (p ->> 'client_key')::uuid and created_by = v_me;
		if found then return v_row; end if;

		insert into public.documents (client_key, kind, unit_id, number, category, customer_name,
			customer_org, customer_phone, customer_email, customer_address, issued_on, due_on,
			service_on, service_from, service_to, service_place, items, subtotal_sen, discount_sen,
			note, created_by)
		values ((p ->> 'client_key')::uuid, p ->> 'kind', p ->> 'unit_id',
			private.next_number(p ->> 'unit_id', p ->> 'kind', v_issued), p ->> 'category',
			btrim(p ->> 'customer_name'), btrim(coalesce(p ->> 'customer_org', '')),
			btrim(coalesce(p ->> 'customer_phone', '')), btrim(coalesce(p ->> 'customer_email', '')),
			btrim(coalesce(p ->> 'customer_address', '')), v_issued, (p ->> 'due_on')::date,
			(p ->> 'service_on')::date, (p ->> 'service_from')::time, (p ->> 'service_to')::time,
			btrim(coalesce(p ->> 'service_place', '')), v_items, v_total, v_discount,
			btrim(coalesce(p ->> 'note', '')), v_me)
		returning * into v_row;
		return v_row;
	end if;

	select * into v_row from public.documents where id = p_id for update;
	if not found then
		raise exception 'Document not found' using errcode = 'P0002';
	end if;
	if v_row.status = 'batal' or v_row.paid_sen > 0 then
		raise exception 'A paid or cancelled document cannot be changed' using errcode = '22023';
	end if;

	-- The number, the kind and the business stay as they were issued.
	update public.documents set
		category = p ->> 'category', customer_name = btrim(p ->> 'customer_name'),
		customer_org = btrim(coalesce(p ->> 'customer_org', '')),
		customer_phone = btrim(coalesce(p ->> 'customer_phone', '')),
		customer_email = btrim(coalesce(p ->> 'customer_email', '')),
		customer_address = btrim(coalesce(p ->> 'customer_address', '')),
		issued_on = v_issued, due_on = (p ->> 'due_on')::date,
		service_on = (p ->> 'service_on')::date, service_from = (p ->> 'service_from')::time,
		service_to = (p ->> 'service_to')::time,
		service_place = btrim(coalesce(p ->> 'service_place', '')),
		items = v_items, subtotal_sen = v_total, discount_sen = v_discount,
		note = btrim(coalesce(p ->> 'note', ''))
	where id = p_id returning * into v_row;
	return v_row;
end;
$$;

-- Accepts a quotation and makes its invoice. Pressing twice gives the same invoice.
create function public.quote_to_invoice(p_id uuid, p_due_on date) returns public.documents
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_quote public.documents;
	v_row public.documents;
begin
	select * into v_quote from public.documents
	where id = p_id and kind = 'sebut_harga' for update;
	if not found then
		raise exception 'Quotation not found' using errcode = 'P0002';
	end if;
	if v_quote.status = 'batal' then
		raise exception 'This quotation is cancelled' using errcode = '22023';
	end if;

	select * into v_row from public.documents where from_id = p_id and status <> 'batal';
	if found then return v_row; end if;

	insert into public.documents (client_key, kind, unit_id, number, category, customer_name,
		customer_org, customer_phone, customer_email, customer_address, issued_on, due_on, service_on,
		service_from, service_to, service_place, items, subtotal_sen, discount_sen, note, from_id, created_by)
	values (gen_random_uuid(), 'invois', v_quote.unit_id,
		private.next_number(v_quote.unit_id, 'invois', private.today()), v_quote.category,
		v_quote.customer_name, v_quote.customer_org, v_quote.customer_phone, v_quote.customer_email,
		v_quote.customer_address, private.today(), greatest(p_due_on, private.today()),
		v_quote.service_on, v_quote.service_from, v_quote.service_to, v_quote.service_place,
		v_quote.items, v_quote.subtotal_sen, v_quote.discount_sen, v_quote.note, p_id, v_me)
	returning * into v_row;

	update public.documents set status = 'diterima' where id = p_id;
	return v_row;
end;
$$;

create function public.pay_invoice(
	p_id uuid, p_amount_sen bigint, p_method text, p_on date, p_key uuid
) returns public.documents
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_row public.documents;
begin
	select * into v_row from public.documents where id = p_id and kind = 'invois' for update;
	if not found then
		raise exception 'Invoice not found' using errcode = 'P0002';
	end if;
	if exists (select 1 from public.transactions where client_key = p_key and document_id = p_id) then
		return v_row;
	end if;
	if v_row.status = 'batal' then
		raise exception 'This invoice is cancelled' using errcode = '22023';
	end if;
	if p_amount_sen is null or p_amount_sen < 1 or p_amount_sen > v_row.total_sen - v_row.paid_sen then
		raise exception 'The amount is more than the balance' using errcode = '22023';
	end if;

	insert into public.transactions (client_key, unit_id, direction, amount_sen, category, method,
		occurred_on, party, ref_no, source, document_id, created_by)
	values (p_key, v_row.unit_id, 'masuk', p_amount_sen, v_row.category, p_method,
		private.check_day(p_on), v_row.customer_name, v_row.number, 'invois', p_id, v_me);

	select * into v_row from public.documents where id = p_id;
	return v_row;
end;
$$;

create function public.cancel_document(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_row public.documents;
begin
	perform private.require_role('admin');
	select * into v_row from public.documents where id = p_id for update;
	if not found then
		raise exception 'Document not found' using errcode = 'P0002';
	end if;
	if v_row.paid_sen > 0 then
		raise exception 'Void the payments first' using errcode = '22023';
	end if;
	if char_length(btrim(coalesce(p_reason, ''))) < 3 then
		raise exception 'A reason is required' using errcode = '22023';
	end if;
	update public.documents set status = 'batal', cancel_reason = btrim(p_reason) where id = p_id;
end;
$$;

-- Notifications: what the browser may do --------------------------------------

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
	if (select auth.uid()) is null then
		raise exception 'Not signed in' using errcode = '28000';
	end if;
	-- The same phone may be used by another account later, so the newest sign-in wins.
	insert into public.push_subscriptions (endpoint, account_id, p256dh, auth)
	values (p_endpoint, (select auth.uid()), p_p256dh, p_auth)
	on conflict (endpoint) do update
	set account_id = excluded.account_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

create function public.remove_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
	delete from public.push_subscriptions
	where endpoint = p_endpoint and account_id = (select auth.uid());
$$;

-- Lets a person check that their own phone rings. At most one a minute.
create function public.send_test_notification() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := (select auth.uid());
begin
	if v_me is null then
		raise exception 'Not signed in' using errcode = '28000';
	end if;
	if exists (select 1 from public.notifications where account_id = v_me and kind = 'sistem'
		and created_at > now() - interval '1 minute') then
		return false;
	end if;
	insert into public.notifications (account_id, kind, title, body, url)
	values (v_me, 'sistem', 'Notifikasi berfungsi', 'Telefon ini akan menerima berita daripada AQRJ.', '/mula');
	return true;
end;
$$;

create function public.send_announcement(p_title text, p_body text, p_audience text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
	v_me uuid := private.require_role('admin');
	v_id uuid;
	v_count integer;
begin
	insert into public.announcements (title, body, audience, created_by)
	values (btrim(p_title), btrim(p_body), p_audience, v_me) returning id into v_id;

	insert into public.notifications (account_id, kind, title, body, url)
	select a.id, 'pengumuman', btrim(p_title), btrim(p_body),
		case when s.is_staff then '/urus/notifikasi' else '/belajar/notifikasi' end
	from public.accounts a
	cross join lateral (
		select exists (select 1 from public.user_roles r
			where r.account_id = a.id and r.role in ('admin', 'super_admin')) as is_staff,
			exists (select 1 from public.learners l
			where l.account_id = a.id and l.archived_at is null) as is_learner
	) s
	where (p_audience in ('pelajar', 'semua') and s.is_learner)
		or (p_audience in ('staf', 'semua') and s.is_staff);
	get diagnostics v_count = row_count;

	update public.announcements set recipients = v_count where id = v_id;
	return v_count;
end;
$$;

-- Notifications: what the server does ----------------------------------------

create function private.once_a_day(p_name text, p_day date) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
	insert into public.job_runs (name, day) values (p_name, p_day) on conflict do nothing;
	return found;
end;
$$;

-- Called every few minutes by the Worker. Each job runs once a day, on or after its hour.
create function public.run_jobs(p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare
	v_local timestamp := p_now at time zone 'Asia/Kuala_Lumpur';
	v_day date := v_local::date;
	v_hour integer := extract(hour from v_local)::integer;
	v_doc record;
	v_in bigint; v_out bigint; v_n bigint; v_open bigint;
begin
	if v_hour >= 8 and private.once_a_day('jadual', v_day) then
		for v_doc in
			select d.*, b.short_name as unit_name from public.documents d
			join public.business_units b on b.id = d.unit_id
			where d.service_on = v_day + 1 and d.status <> 'batal'
				and not exists (select 1 from public.documents i
					where i.from_id = d.id and i.status <> 'batal')
		loop
			perform private.notify_staff('admin', null, 'jadual', 'Esok: ' || v_doc.unit_name,
				concat_ws(' · ', to_char(v_doc.service_from, 'HH24:MI'), v_doc.customer_name,
					nullif(v_doc.service_place, '')),
				'/urus/dokumen/butiran?id=' || v_doc.id);
		end loop;
	end if;

	if v_hour >= 9 and private.once_a_day('invois_lewat', v_day) then
		select count(*), coalesce(sum(total_sen - paid_sen), 0) into v_n, v_open
		from public.documents where kind = 'invois' and status = 'baharu' and due_on < v_day;
		if v_n > 0 then
			perform private.notify_staff('admin', null, 'invois', v_n || ' invois lewat bayar',
				'Jumlah belum terima ' || private.rm(v_open), '/urus/dokumen?tapis=lewat');
		end if;
	end if;

	if v_hour >= 21 and private.once_a_day('ringkasan', v_day) then
		select coalesce(sum(amount_sen) filter (where direction = 'masuk'), 0),
			coalesce(sum(amount_sen) filter (where direction = 'keluar'), 0),
			count(*), count(*) filter (where reviewed_at is null)
		into v_in, v_out, v_n, v_open
		from public.transactions where occurred_on = v_day and voided_at is null;
		perform private.notify_staff('super_admin', null, 'ringkasan',
			'Ringkasan hari ini: ' || case when v_in < v_out then '-' else '' end
				|| private.rm(abs(v_in - v_out)),
			'Masuk ' || private.rm(v_in) || ', keluar ' || private.rm(v_out) || '. '
				|| v_n || ' transaksi, ' || v_open || ' belum disemak.',
			'/urus/transaksi?hari=' || v_day);
	end if;
end;
$$;

-- Hands over unsent notifications with the devices to send them to. A row is
-- claimed once, so two servers never send the same one.
create function public.claim_push(p_limit integer default 40)
returns table (title text, body text, url text, kind text, endpoint text, p256dh text, auth text)
language sql security definer set search_path = '' as $$
	with batch as (
		select id from public.notifications
		where push_claimed_at is null
		order by created_at limit p_limit for update skip locked
	), claimed as (
		update public.notifications n set push_claimed_at = now()
		from batch where n.id = batch.id returning n.*
	)
	select c.title, c.body, c.url, c.kind, s.endpoint, s.p256dh, s.auth
	from claimed c join public.push_subscriptions s on s.account_id = c.account_id
	where c.created_at > now() - interval '12 hours' and c.read_at is null;
$$;

create function public.count_unsent_push() returns bigint
language sql stable security definer set search_path = '' as $$
	select count(*) from public.notifications where push_claimed_at is null;
$$;

-- Phones that uninstalled the app or turned notifications off.
create function public.drop_push(p_endpoints text[]) returns void
language sql security definer set search_path = '' as $$
	delete from public.push_subscriptions where endpoint = any (p_endpoints);
$$;

-- Row-level security ---------------------------------------------------------

alter table public.business_units enable row level security;
alter table public.document_counters enable row level security;
alter table public.documents enable row level security;
alter table public.transactions enable row level security;
alter table public.audit_log enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.announcements enable row level security;
alter table public.job_runs enable row level security;
alter table public.staff_invites enable row level security;

create policy business_units_select on public.business_units for select to authenticated
	using ((select private.has_role('admin')));
create policy business_units_update on public.business_units for update to authenticated
	using ((select private.has_role('super_admin'))) with check ((select private.has_role('super_admin')));
create policy documents_select on public.documents for select to authenticated
	using ((select private.has_role('admin')));
create policy transactions_select on public.transactions for select to authenticated
	using ((select private.has_role('admin')));
create policy audit_log_select on public.audit_log for select to authenticated
	using ((select private.has_role('super_admin')));
create policy announcements_select on public.announcements for select to authenticated
	using ((select private.has_role('admin')));
create policy notifications_select on public.notifications for select to authenticated
	using (account_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
	using (account_id = (select auth.uid())) with check (account_id = (select auth.uid()));

revoke all on public.business_units, public.document_counters, public.documents,
	public.transactions, public.audit_log, public.notifications, public.push_subscriptions,
	public.announcements, public.job_runs, public.staff_invites from anon, authenticated;

grant select on public.business_units, public.documents, public.transactions, public.audit_log,
	public.announcements to authenticated;
grant select (id, account_id, kind, title, body, url, created_at, read_at)
	on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant update (name, address, phone, email, bank_name, bank_account_name, bank_account_no,
	quote_terms, invoice_terms) on public.business_units to authenticated;
grant all on public.business_units, public.document_counters, public.documents,
	public.transactions, public.audit_log, public.notifications, public.push_subscriptions,
	public.announcements, public.job_runs, public.staff_invites to service_role;

-- Functions are open to everyone by default in Postgres, so close them all first.
revoke all on all functions in schema private from public;
revoke all on function
	public.my_access(), public.list_staff(), public.set_staff(text, public.user_role),
	public.remove_staff(text), public.record_transaction(jsonb),
	public.update_transaction(uuid, jsonb), public.void_transaction(uuid, text),
	public.review_transactions(uuid[], boolean), public.day_totals(date, date),
	public.category_totals(date, date), public.save_document(uuid, jsonb),
	public.quote_to_invoice(uuid, date), public.pay_invoice(uuid, bigint, text, date, uuid),
	public.cancel_document(uuid, text), public.save_push_subscription(text, text, text),
	public.remove_push_subscription(text), public.send_announcement(text, text, text),
	public.send_test_notification(), public.run_jobs(timestamptz), public.claim_push(integer), public.count_unsent_push(),
	public.drop_push(text[])
	from public, anon, authenticated;

grant execute on function
	public.my_access(), public.list_staff(), public.set_staff(text, public.user_role),
	public.remove_staff(text), public.record_transaction(jsonb),
	public.update_transaction(uuid, jsonb), public.void_transaction(uuid, text),
	public.review_transactions(uuid[], boolean), public.day_totals(date, date),
	public.category_totals(date, date), public.save_document(uuid, jsonb),
	public.quote_to_invoice(uuid, date), public.pay_invoice(uuid, bigint, text, date, uuid),
	public.cancel_document(uuid, text), public.save_push_subscription(text, text, text),
	public.remove_push_subscription(text), public.send_announcement(text, text, text),
	public.send_test_notification()
	to authenticated;

-- Only the server, with the secret key.
grant execute on function public.run_jobs(timestamptz), public.claim_push(integer),
	public.count_unsent_push(), public.drop_push(text[]) to service_role;

-- Receipt photos -------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resit', 'resit', false, 3145728, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Staff may add and view photos. Nobody may replace or delete one from the app.
create policy resit_select on storage.objects for select to authenticated
	using (bucket_id = 'resit' and (select private.has_role('admin')));
create policy resit_insert on storage.objects for insert to authenticated
	with check (bucket_id = 'resit' and (select private.has_role('admin')));
