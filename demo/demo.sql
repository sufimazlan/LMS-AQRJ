-- Sample data for `npm run demo`. Every student, family and customer here is made up, and all
-- days are counted from today, so the demo always looks alive. Never run this on a real project.
insert into auth.users (id, email, email_confirmed_at) values
	('00000000-0000-4000-8000-0000000000a1', 'sufi@contoh.test', now()),
	('00000000-0000-4000-8000-0000000000a2', 'ustazah@contoh.test', now()),
	('00000000-0000-4000-8000-0000000000a3', 'siti@contoh.test', now()),
	('00000000-0000-4000-8000-0000000000a4', 'hassan@contoh.test', now());
update public.accounts a set full_name = v.name
from (values ('a1', 'Sufi'), ('a2', 'Ustazah Noorhayati'), ('a3', 'Siti Aminah'), ('a4', 'Hassan Ahmad')) v (id, name)
where a.id = ('00000000-0000-4000-8000-0000000000' || v.id)::uuid;
insert into public.user_roles (account_id, role) values
	('00000000-0000-4000-8000-0000000000a1', 'super_admin'),
	('00000000-0000-4000-8000-0000000000a2', 'admin');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);

update public.business_units set phone = '012-000 0000', bank_name = 'Bank Contoh',
	bank_account_name = 'Akademi Quran Raudhatul Jannah', bank_account_no = '0000 1111 2222'
where id = 'aqrj';

insert into public.learners (id, account_id, display_name, birth_year, gender, is_self) values
	('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a3', 'Aisyah', extract(year from now())::int - 6, 'P', false),
	('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a3', 'Irfan', extract(year from now())::int - 10, 'L', false),
	('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-0000000000a4', 'Pak Hassan', extract(year from now())::int - 63, 'L', true);
insert into public.consents (account_id, learner_id, kind, version)
select account_id, id, k, 'v0-draf' from public.learners cross join unnest(array['privacy_notice', 'recording']) k;

-- Classes: something happens on every day of the week.
insert into public.classes (id, name, teacher_name, days, starts, ends, place, capacity, fee_sen) values
	('00000000-0000-4000-8000-0000000000c1', 'Iqra’ Kanak-kanak', 'Ustazah Noorhayati', '{1,3,5,6}', '17:00', '18:00', 'Bilik 1', 10, 8000),
	('00000000-0000-4000-8000-0000000000c2', 'Tilawah Dewasa', 'Ustazah Noorhayati', '{0,2,4}', '20:30', '21:45', 'Dewan AQRJ', 8, 10000),
	('00000000-0000-4000-8000-0000000000c3', 'Tajwid Remaja', 'Ustazah Rabiatul', '{0,2,4,6}', '15:00', '16:15', 'Bilik 2', 8, 9000),
	('00000000-0000-4000-8000-0000000000c4', 'Mengaji Santai Warga Emas', 'Ustazah Noorhayati', '{1,3,5}', '10:00', '11:00', 'Dewan AQRJ', 10, 6000);

insert into public.students (name, birth_year, gender, guardian_name, phone, reached, joined_on, note, join_code)
select v.name, extract(year from now())::int - v.age, v.g, v.parent, '012-000 ' || lpad((n * 11)::text, 4, '0'), v.reached,
	private.today() - v.ago, v.note, 'DEMO' || lpad((2220 + n)::text, 4, '0')
from unnest(
	array['Aisyah binti Farid', 'Irfan bin Farid', 'Hassan Ahmad', 'Nur Alya', 'Adam Haziq', 'Sofea Batrisya', 'Danish Aiman', 'Umar Hakimi', 'Hana Humaira', 'Puan Rohani', 'Encik Zainal', 'Puan Kalsom', 'Balqis', 'Luqman', 'Pak Ismail', 'Mak Cik Zaharah', 'Puan Noraini', 'Yusuf'],
	array[6, 10, 63, 7, 8, 6, 9, 7, 5, 44, 51, 57, 14, 15, 64, 61, 48, 13],
	array['P', 'L', 'L', 'P', 'L', 'P', 'L', 'L', 'P', 'P', 'L', 'P', 'P', 'L', 'L', 'P', 'P', 'L'],
	array['Siti Aminah', 'Siti Aminah', '', 'Puan Lina', 'Encik Rosli', 'Puan Mira', 'Puan Ani', 'Encik Faiz', 'Puan Yati', '', '', '', 'Puan Suraya', 'Encik Azman', '', '', '', 'Puan Hawa'],
	array['Iqra’ 2', 'Iqra’ 5', 'Juzuk 3', 'Iqra’ 3', 'Iqra’ 4', 'Iqra’ 1', 'Iqra’ 6', 'Iqra’ 2', 'Iqra’ 1', 'Juzuk 1', 'Iqra’ 6', 'Juzuk 5', 'Juzuk 2', 'Juzuk 4', 'Iqra’ 5', 'Juzuk 1', 'Juzuk 8', 'Juzuk 1'],
	array[200, 200, 150, 340, 300, 45, 260, 60, 20, 190, 80, 400, 220, 130, 75, 90, 30, 160],
	array['Suka belajar dengan gambar.', '', 'Perlu tulisan besar.', '', '', 'Masih malu, duduk di hadapan.', '', '', '', '', 'Kerja syif, kadang-kadang lewat.', '', '', '', 'Cermin mata tebal.', '', '', '']
) with ordinality v (name, age, g, parent, reached, ago, note, n);
update public.students set learner_id = '00000000-0000-4000-8000-0000000000b1' where name like 'Aisyah%';
update public.students set learner_id = '00000000-0000-4000-8000-0000000000b3' where name = 'Hassan Ahmad';
-- The same in every browser, so a card shown on one device can be scanned by another.
update public.students set card_code = 'KAD2' || right(join_code, 4);
-- Irfan is not connected yet, so the code can be tried: DEMO 2222.

insert into public.enrolments (class_id, student_id, started_on)
select ('00000000-0000-4000-8000-0000000000c' || case
		when n in (1, 2, 4, 5, 6, 7, 8, 9) then 1 when n in (13, 14, 18) then 3
		when n in (3, 10, 11, 12, 17) then 2 else 4 end)::uuid, id, joined_on
from (select id, joined_on, right(join_code, 4)::int - 2220 as n from public.students) s;

insert into public.attendance (class_id, student_id, day, status, marked_by)
select e.class_id, e.student_id, d::date,
	case when h < 78 then 'hadir' when h < 86 then 'lewat' when h < 93 then 'cuti' else 'tidak' end,
	'00000000-0000-4000-8000-0000000000a2'
from public.enrolments e join public.classes c on c.id = e.class_id
cross join generate_series(private.today() - 35, private.today() - 1, interval '1 day') d
cross join lateral (select abs(hashtext(e.id::text || d::text)) % 100 as h) r
where extract(dow from d)::smallint = any (c.days) and d::date >= e.started_on;

-- A class that is always on, so that checking in can be tried at any hour. The page sets its
-- time when it opens.
insert into public.classes (id, name, teacher_name, days, starts, ends, place, capacity, fee_sen) values
	('00000000-0000-4000-8000-0000000000c5', 'Kelas Percubaan', 'Ustazah Noorhayati', '{0,1,2,3,4,5,6}', '09:00', '23:00', 'Dewan AQRJ', 10, 0);
insert into public.enrolments (class_id, student_id, started_on)
select '00000000-0000-4000-8000-0000000000c5', id, private.today() from public.students
where name in ('Aisyah binti Farid', 'Hassan Ahmad', 'Nur Alya', 'Adam Haziq', 'Puan Rohani');

-- One reading for each time a student came, ending where the student is now.
insert into public.progress (client_key, student_id, day, kind, book, surah, first, last, grade, slips, place, label, recorded_by, created_at)
select gen_random_uuid(), r.id, r.day, case when r.iqra then 'iqra' else 'quran' end,
	case when r.iqra then (r.at - 1) / 30 + 1 end, case when not r.iqra then r.surah end,
	case when r.iqra then (r.at - 1) % 30 + 1 else r.at end, case when r.iqra then (r.at - 1) % 30 + 1 else r.at + 4 end,
	case when r.back < 3 and r.name = 'Puan Rohani' then 'ulang' when abs(hashtext(r.id::text || r.day::text)) % 100 < 12 then 'ulang' else 'lancar' end,
	null, 'kelas',
	case when r.iqra then 'Iqra’ ' || (r.at - 1) / 30 + 1 || ', m/s ' || (r.at - 1) % 30 + 1
		else (array['Al-Baqarah', 'Ali ‘Imran', 'An-Nisa’'])[r.surah - 1] || ' ' || r.at || '–' || r.at + 4 end,
	'00000000-0000-4000-8000-0000000000a2', (r.day + time '18:00') at time zone 'Asia/Kuala_Lumpur'
from (
	select x.*, case when iqra then greatest(1, (level - 1) * 30 + 18 - back)
			else greatest(1, (array[56, 210, 270, 150, 100])[level] - back * 5) end as at,
		case when level <= 3 then 2 when level = 4 then 3 else 4 end as surah
	from (
		select s.id, s.name, a.day, s.reached like 'Iqra%' as iqra, right(s.reached, 1)::int as level,
			(row_number() over (partition by s.id order by a.day desc) - 1)::int as back
		from public.students s join public.attendance a on a.student_id = s.id and a.status in ('hadir', 'lewat')
		where s.reached ~ '[1-6]$' and not (s.name = 'Encik Zainal' and a.day > private.today() - 18)) x) r;

-- Short surahs from memory, and practice at home.
insert into public.progress (client_key, student_id, day, kind, surah, first, last, grade, slips, seconds, heard, place, recorded_by, created_at)
select gen_random_uuid(), s.id, private.today() - v.ago, v.kind, v.surah, 1, v.last, v.grade, v.slips, v.seconds, v.heard, v.place,
	case when v.place = 'kelas' then '00000000-0000-4000-8000-0000000000a2'::uuid when s.name like 'Aisyah%' then '00000000-0000-4000-8000-0000000000a3' else '00000000-0000-4000-8000-0000000000a4' end,
	now() - make_interval(days => v.ago, hours => 1)
from (values
	('Aisyah%', 24, 'hafazan', 1, 7, 'lancar', 0, 40, false, 'kelas'),
	('Aisyah%', 12, 'hafazan', 114, 6, 'lancar', 1, 30, true, 'kelas'),
	('Aisyah%', 5, 'hafazan', 112, 4, 'lancar', 0, 20, true, 'kelas'),
	('Aisyah%', 2, 'hafazan', 112, 4, null, 0, 25, true, 'rumah'),
	('Aisyah%', 1, 'hafazan', 113, 5, null, 2, 60, true, 'rumah'),
	('Hassan%', 30, 'hafazan', 1, 7, 'lancar', 0, 45, true, 'kelas'),
	('Hassan%', 26, 'hafazan', 114, 6, 'lancar', 0, 30, true, 'kelas'),
	('Hassan%', 21, 'hafazan', 113, 5, 'lancar', 1, 30, true, 'kelas'),
	('Hassan%', 16, 'hafazan', 112, 4, 'lancar', 0, 20, true, 'kelas'),
	('Hassan%', 9, 'hafazan', 110, 3, 'lancar', 0, 25, true, 'kelas'),
	('Hassan%', 6, 'hafazan', 103, 3, 'lancar', 0, 20, true, 'kelas'),
	('Hassan%', 3, 'quran', 36, 12, null, 1, 240, true, 'rumah'),
	('Hassan%', 1, 'quran', 67, 10, null, 0, 300, true, 'rumah')
) v (who, ago, kind, surah, last, grade, slips, seconds, heard, place) join public.students s on s.name like v.who;
update public.students s set reached = x.label from (
	select distinct on (student_id) student_id, label from public.progress
	where place = 'kelas' and kind <> 'hafazan' order by student_id, created_at desc) x
where x.student_id = s.id;

-- Three finished months of money, then this month.
insert into public.transactions (client_key, unit_id, direction, amount_sen, category, method, occurred_on, party, note, created_by, reviewed_by, reviewed_at)
select gen_random_uuid(), x.unit, x.dir::public.money_direction, x.sen + m.i * x.step, x.cat, x.method,
	(date_trunc('month', private.today()) - make_interval(months => m.i))::date + x.day - 1, x.party, x.note,
	'00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a1', now()
from generate_series(1, 3) m (i)
cross join (values
	('aqrj', 'masuk', 142000, -6000, 'yuran', 'duitnow', 5, 'Yuran kelas', 'Kutipan sebulan'),
	('aqrj', 'masuk', 36000, 2000, 'sewa', 'pindahan', 14, 'Sewa kelas', ''),
	('cuci', 'masuk', 62500, 5000, 'servis', 'duitnow', 18, 'Cuci rumah', ''),
	('aqrj', 'keluar', 80000, 0, 'premis', 'pindahan', 3, 'Sewa premis', ''),
	('aqrj', 'keluar', 21450, 700, 'bil', 'fpx', 12, 'TNB dan internet', ''),
	('aqrj', 'keluar', 15000, 0, 'iklan', 'kad', 9, 'Iklan TikTok', ''),
	('cuci', 'keluar', 18200, 900, 'barang', 'tunai', 16, 'Bahan cucian', '')
) x (unit, dir, sen, step, cat, method, day, party, note);

insert into public.fees (student_id, class_id, month, amount_sen, paid_sen)
select e.student_id, e.class_id, m::date, c.fee_sen, c.fee_sen
from public.enrolments e join public.classes c on c.id = e.class_id
cross join generate_series(date_trunc('month', private.today()) - interval '2 months', date_trunc('month', private.today()) - interval '1 month', interval '1 month') m
where e.started_on < (m + interval '1 month')::date;
select public.make_fees(date_trunc('month', private.today())::date);
do $$
declare v record;
begin
	for v in select f.id, f.amount_sen, s.name, right(s.join_code, 4)::int - 2220 as n
		from public.fees f join public.students s on s.id = f.student_id
		where f.month = date_trunc('month', private.today())::date
	loop
		if v.n in (4, 5, 7, 8, 10, 12, 13, 14, 16, 17, 18) then
			perform public.pay_fee(v.id, v.amount_sen, case when v.n % 3 = 0 then 'tunai' else 'duitnow' end,
				greatest(private.today() - (v.n % 6), date_trunc('month', private.today())::date), gen_random_uuid());
		elsif v.n = 11 then
			perform public.pay_fee(v.id, 5000, 'tunai', private.today(), gen_random_uuid());
		end if;
	end loop;
end $$;

select public.record_transaction(jsonb_build_object('client_key', gen_random_uuid(), 'unit_id', x.unit,
	'direction', x.dir, 'amount_sen', x.sen, 'category', x.cat, 'method', x.method, 'party', x.party,
	'occurred_on', greatest(private.today() - x.ago, date_trunc('month', private.today())::date)))
from (values
	('cuci', 'masuk', 13500, 'servis', 'duitnow', 'Puan Salmah', 0),
	('aqrj', 'keluar', 4280, 'barang', 'tunai', 'Kedai Alat Tulis', 0),
	('cuci', 'keluar', 3000, 'minyak', 'tunai', 'Stesen minyak', 0),
	('aqrj', 'masuk', 20000, 'sewa', 'pindahan', 'Kumpulan Usrah Damai', 2),
	('aqrj', 'keluar', 80000, 'premis', 'pindahan', 'Sewa premis', 9),
	('aqrj', 'keluar', 19860, 'bil', 'fpx', 'TNB dan internet', 6),
	('aqrj', 'keluar', 12000, 'iklan', 'kad', 'Iklan TikTok', 4)
) x (unit, dir, sen, cat, method, party, ago);

select public.save_document(null, jsonb_build_object('client_key', gen_random_uuid(), 'unit_id', x.unit,
	'kind', x.kind, 'category', x.cat, 'customer_name', x.name, 'customer_phone', '012-000 0099',
	'issued_on', private.today() - x.ago, 'due_on', private.today() + x.due, 'service_on', private.today() + x.svc,
	'service_from', x.f, 'service_to', x.t, 'service_place', x.place, 'items', jsonb_build_array(jsonb_build_object('d', x.d, 'q', 1, 'u', x.sen))))
from (values
	('aqrj', 'invois', 'sewa', 'Persatuan Contoh Sitiawan', 24, -10, -20, '09:00', '13:00', 'Dewan AQRJ', 'Sewa kelas, 4 jam', 16000),
	('cuci', 'invois', 'servis', 'Encik Kamal', 1, 13, 2, '09:00', '12:00', 'Taman Contoh, Sitiawan', 'Cuci rumah, 3 jam', 7500),
	('aqrj', 'sebut_harga', 'sewa', 'Kolej Contoh', 2, 28, 9, '08:00', '17:00', 'Dewan AQRJ', 'Sewa kelas, sehari', 20000)
) x (unit, kind, cat, name, ago, due, svc, f, t, place, d, sen);

insert into public.bank_balances (day, amount_sen, entered_by)
values (private.today() - 3, 384000, '00000000-0000-4000-8000-0000000000a1');

insert into public.enquiries (name, phone, who, age, interest, source, status, follow_on, note, created_at)
select x.name, '012-000 ' || lpad((7000 + n)::text, 4, '0'), x.who, x.age, x.interest, x.source, x.status, private.today() + x.fol, x.note, now() - make_interval(days => x.ago)
from (values
	(1, 'Puan Farah', 'anak', 7, 'Iqra’, kelas petang', 'tiktok', 'baharu', 0, '', 0),
	(2, 'Encik Halim', 'diri', 58, 'Mula semula dari Iqra’', 'poster', 'baharu', 0, '', 1),
	(3, 'Puan Diana', 'anak', 9, 'Tajwid', 'facebook', 'dihubungi', 0, 'Minta jadual hujung minggu.', 3),
	(4, 'Encik Rahman', 'keluarga', 62, 'Kelas pagi untuk ibu', 'kawan', 'cubaan', 2, 'Datang cuba hari Rabu.', 5),
	(5, 'Puan Wani', 'anak', 6, 'Iqra’', 'tiktok', 'daftar', 0, '', 20),
	(6, 'Puan Syifa', 'anak', 8, 'Iqra’', 'tiktok', 'daftar', 0, '', 30),
	(7, 'Encik Johan', 'diri', 40, 'Tarannum', 'whatsapp', 'tutup', 0, 'Pindah ke Ipoh.', 35),
	(8, 'Puan Aida', 'diri', 49, 'Kelas malam', 'whatsapp', 'daftar', 0, '', 33)
) x (n, name, who, age, interest, source, status, fol, note, ago);

insert into public.programs (id, title, kind, about, speaker, place, starts_on, ends_on, starts, ends, capacity, fee_sen, published) values
	('00000000-0000-4000-8000-0000000000d1', 'Kuliah Dhuha: Adab dengan Al-Quran', 'kuliah', 'Kuliah santai dan sarapan ringan. Percuma untuk semua.', 'Ustazah Noorhayati', 'Dewan AQRJ, Taman Sejati', private.today() + 9, private.today() + 9, '09:00', '10:30', 40, 0, true),
	('00000000-0000-4000-8000-0000000000d2', 'Kem Cuti Sekolah: Seronok Mengaji', 'cuti_sekolah', 'Tiga hari mengaji, permainan huruf dan kisah nabi untuk umur 5 hingga 12 tahun. Makan tengah hari disediakan.', 'Guru AQRJ', 'AQRJ, Taman Sejati', private.today() + 23, private.today() + 25, '08:30', '13:00', 25, 12000, true),
	('00000000-0000-4000-8000-0000000000d3', 'Kuliah Dhuha: Sirah untuk Keluarga', 'kuliah', '', 'Ustazah Noorhayati', 'Dewan AQRJ', private.today() - 21, private.today() - 21, '09:00', '10:30', 40, 0, true);
insert into public.program_signups (program_id, name, phone, people, came)
select ('00000000-0000-4000-8000-0000000000d' || p)::uuid, name, '012-000 ' || lpad((8000 + n)::text, 4, '0'), k, p = 3 and n % 4 <> 0
from (values (1, 1, 'Puan Lina', 2), (2, 1, 'Pak Ismail', 1), (3, 1, 'Puan Kalsom', 3), (4, 1, 'Encik Azman', 4),
	(5, 2, 'Puan Mira', 1), (6, 2, 'Puan Ani', 2), (7, 3, 'Puan Rohani', 2), (8, 3, 'Encik Zainal', 1), (9, 3, 'Puan Hawa', 3)) x (n, p, name, k);

insert into public.posts (title, topic, platforms, caption, planned_on, status, remark, views) values
	('Apa itu qalqalah? 60 saat', 'tajwid', '{tiktok,instagram}', 'Pantulan bunyi yang ramai orang terlupa. Simpan video ini!' || chr(10) || '#tajwid #belajarmengaji', private.today() + 1, 'semak', '', 0),
	('Jemputan Kuliah Dhuha', 'kuliah', '{facebook,whatsapp}', 'Jom ke Kuliah Dhuha di AQRJ. Percuma, sarapan disediakan.', private.today() + 3, 'lulus', '', 0),
	('Kisah Bilal bin Rabah', 'sirah', '{tiktok,youtube}', '', private.today() + 5, 'semak', '', 0),
	('Cara wuduk yang tenang', 'feqah', '{tiktok}', '', private.today() + 12, 'idea', 'Perlu semakan ustazah untuk setiap langkah.', 0),
	('Warga emas belajar mengaji', 'promosi', '{facebook,tiktok}', 'Tiada istilah terlambat.', private.today() - 6, 'siar', '', 4820);

insert into public.ebooks (id, title, about, price_sen, file_url, published) values
	('00000000-0000-4000-8000-0000000000e1', 'Panduan Tajwid Bergambar', 'Hukum asas tajwid dengan gambar besar dan contoh ringkas. 48 muka surat.', 1500, 'https://example.com/', true),
	('00000000-0000-4000-8000-0000000000e2', 'Buku Aktiviti Huruf Hijaiyah', 'Mewarna dan menyambung titik untuk umur 5 hingga 8 tahun.', 1000, 'https://example.com/', true);
insert into public.ebook_orders (ebook_id, account_id, phone) values
	('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a4', '012-000 0033');
insert into public.passes (account_id, plan, price_sen, reference) values
	('00000000-0000-4000-8000-0000000000a4', 'asas', 2900, 'Hassan Ahmad');

-- Lessons: short descriptions and quizzes. No Quran text is shown anywhere.
update public.lessons l set summary = v.summary
from public.levels lv, (values
	(1, 1, 'Dengar, sebut dan kenal bentuk tujuh huruf pertama. Ulang tiga kali bersama ustazah.'),
	(1, 2, 'Tujuh huruf seterusnya. Perhatikan titik di atas huruf.'),
	(2, 1, 'Baris atas berbunyi pendek. Baca satu harakat sahaja.')
) v (lvl, pos, summary)
where lv.id = l.level_id and lv.number = v.lvl and l.position = v.pos;
insert into public.quiz_questions (lesson_id, position, prompt, options, correct_index)
select l.id, v.n, v.prompt, v.options::jsonb, v.good
from public.lessons l join public.levels lv on lv.id = l.level_id
join (values
	(1, 1, 1, 'Kita membaca tulisan Arab dari arah mana?', '["Kanan ke kiri", "Kiri ke kanan", "Atas ke bawah"]', 0),
	(1, 1, 2, 'Apakah maksud makhraj?', '["Panjang bacaan", "Tempat keluar huruf", "Tanda berhenti"]', 1),
	(1, 2, 1, 'Apa yang membezakan huruf yang sama bentuk?', '["Warna", "Saiz", "Titik"]', 2),
	(2, 1, 1, 'Fathah juga dipanggil apa?', '["Baris atas", "Baris bawah", "Baris depan"]', 0)
) v (lvl, pos, n, prompt, options, good) on lv.number = v.lvl and l.position = v.pos;
insert into public.lesson_progress (learner_id, lesson_id)
select '00000000-0000-4000-8000-0000000000b3'::uuid, l.id from public.lessons l join public.levels lv on lv.id = l.level_id
where lv.number = 1 and l.position <= 3
union all
select '00000000-0000-4000-8000-0000000000b2'::uuid, l.id from public.lessons l join public.levels lv on lv.id = l.level_id
where lv.number = 1 or (lv.number = 2 and l.position = 1);

-- A bell stands in for a recitation, so nobody's voice is in the demo.
insert into storage.objects (bucket_id, name, type, data)
select 'tasmik', '00000000-0000-4000-8000-0000000000' || a || '/00000000-0000-4000-8000-0000000000f' || n || '.m4a', 'audio/mp4', decode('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', 'base64')
from (values ('a3', 1), ('a4', 2), ('a3', 3)) x (a, n);
insert into public.tasmik (learner_id, title, audio_path, seconds, created_at, makhraj, tajwid, lancar, feedback, reviewed_by, reviewed_at) values
	('00000000-0000-4000-8000-0000000000b1', 'Contoh rakaman (bunyi loceng sahaja)', '00000000-0000-4000-8000-0000000000a3/00000000-0000-4000-8000-0000000000f1.m4a', 3, now() - interval '2 hours', null, null, null, '', null, null),
	('00000000-0000-4000-8000-0000000000b3', 'Contoh rakaman (bunyi loceng sahaja)', '00000000-0000-4000-8000-0000000000a4/00000000-0000-4000-8000-0000000000f2.m4a', 3, now() - interval '1 day', null, null, null, '', null, null),
	('00000000-0000-4000-8000-0000000000b1', 'Contoh rakaman minggu lepas (bunyi loceng sahaja)', '00000000-0000-4000-8000-0000000000a3/00000000-0000-4000-8000-0000000000f3.m4a', 3, now() - interval '9 days', 3, 2, 3, 'Bacaan yang baik, teruskan. Baca perlahan sedikit.', '00000000-0000-4000-8000-0000000000a2', now() - interval '8 days');

-- Only a few notifications, as on an ordinary day.
delete from public.notifications;
insert into public.notifications (account_id, kind, title, body, url, created_at) 
select ('00000000-0000-4000-8000-0000000000' || a)::uuid, kind, title, body, url, now() - make_interval(mins => ago)
from (values
	('a1', 'pertanyaan', 'Pertanyaan baharu: Puan Farah', 'Balas melalui WhatsApp secepat mungkin.', '/urus/pertanyaan', 25),
	('a1', 'transaksi', 'Duit masuk RM135.00', 'Cuci Rumah, Puan Salmah', '/urus/transaksi', 70),
	('a2', 'pertanyaan', 'Pertanyaan baharu: Puan Farah', 'Balas melalui WhatsApp secepat mungkin.', '/urus/pertanyaan', 25),
	('a2', 'tasmik', 'Bacaan baharu: Aisyah', 'Contoh rakaman', '/urus/tasmik', 120),
	('a3', 'tasmik', 'Ustazah sudah mendengar bacaan Aisyah', 'Lihat bintang dan nasihatnya.', '/belajar/tasmik', 600),
	('a4', 'yuran', 'Peringatan mesra: yuran kelas', 'Baki RM100.00. Abaikan jika sudah dibayar.', '/belajar/yuran', 300)
) x (a, kind, title, body, url, ago);
