<script lang="ts">
	import { goto } from '$app/navigation';
	import { asset, resolve } from '$app/paths';
	import { page } from '$app/state';
	import BookOpenCheck from '@lucide/svelte/icons/book-open-check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Printer from '@lucide/svelte/icons/printer';
	import Search from '@lucide/svelte/icons/search';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import type {
		AttendanceRow,
		ClassRow,
		EnrolmentRow,
		FeeRow,
		StudentRow
	} from '#lib/supabase/database.types.js';
	import { ageOf, attendanceLabel, initials } from '#lib/academy/labels.js';
	import {
		enrol,
		listClasses,
		listEnrolments,
		listStudents,
		newCard,
		saveRow,
		studentAttendance,
		studentFees
	} from '#lib/academy/staff.js';
	import { formatDay, formatMonth, today } from '#lib/office/dates.js';
	import { download } from '#lib/office/files.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import Switch from '#lib/ui/office/Switch.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import QrCode from '#lib/ui/QrCode.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import WhatsApp from '#lib/ui/WhatsApp.svelte';

	const here = resolve('/(app)/(dilindungi)/urus/pelajar');
	const act = new Act();
	let students = $state<StudentRow[] | null>(null);
	let classes = $state<ClassRow[]>([]);
	let enrolments = $state<EnrolmentRow[]>([]);
	let attendance = $state<AttendanceRow[]>([]);
	let fees = $state<FeeRow[]>([]);
	let find = $state('');
	let editing = $state(false);
	let editId = $state<string | null>(null);

	const blank = {
		name: '',
		age: null as number | null,
		gender: null as 'L' | 'P' | null,
		guardian_name: '',
		phone: '',
		reached: '',
		note: '',
		active: true,
		class_id: null as string | null
	};
	let form = $state({ ...blank });

	const openId = $derived(page.url.searchParams.get('id'));
	const student = $derived(students?.find((row) => row.id === openId));
	const shown = $derived(
		(students ?? []).filter((row) =>
			`${row.name} ${row.guardian_name} ${row.phone}`
				.toLowerCase()
				.includes(find.trim().toLowerCase())
		)
	);
	const classesOf = (id: string) =>
		enrolments
			.filter((row) => row.student_id === id)
			.map((row) => classes.find((item) => item.id === row.class_id)?.name)
			.filter(Boolean);
	const came = $derived(
		attendance.filter((row) => row.status === 'hadir' || row.status === 'lewat').length
	);

	const load = () =>
		act.run(async () => {
			[students, classes, enrolments] = await Promise.all([
				listStudents(),
				listClasses(),
				listEnrolments()
			]);
		});

	$effect(() => {
		void load();
	});
	$effect(() => {
		if (page.url.searchParams.has('baru')) edit(null);
	});
	$effect(() => {
		if (!openId) return;
		attendance = [];
		fees = [];
		void act.run(async () => {
			[attendance, fees] = await Promise.all([studentAttendance(openId), studentFees(openId)]);
		});
	});

	function edit(row: StudentRow | null) {
		editId = row?.id ?? null;
		form = row
			? { ...row, age: ageOf(row.birth_year), class_id: null }
			: { ...blank, class_id: page.url.searchParams.get('kelas') };
		editing = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const values = {
			name: form.name.trim(),
			birth_year: form.age ? Number(today().slice(0, 4)) - Number(form.age) : null,
			gender: form.gender,
			guardian_name: form.guardian_name.trim(),
			phone: form.phone.trim(),
			reached: form.reached.trim(),
			note: form.note.trim(),
			...(editId ? { active: form.active } : {})
		};
		const worked = await act.run(async () => {
			const id = await saveRow('students', editId, values);
			if (!editId && form.class_id) await enrol(form.class_id, id);
			editId = id;
			await load();
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
			await goto(`${here}?id=${id}`, { replace: true });
		}, m.urus_saved());
		if (worked) editing = false;
	}

	let printing = $state(false);
	async function print(rows: StudentRow[]) {
		printing = true;
		await act.run(async () => {
			const [{ makeCards }, { pngFrom }] = await Promise.all([
				import('#lib/academy/cards-pdf.js'),
				import('#lib/office/image.js')
			]);
			const bytes = await makeCards(
				rows.map((row) => ({
					name: row.name,
					card_code: row.card_code,
					className: classesOf(row.id).join(', ')
				})),
				await pngFrom(asset('/icons/logo.webp')).catch(() => null)
			);
			download(new Blob([bytes], { type: 'application/pdf' }), 'kad-pelajar-aqrj.pdf');
		});
		printing = false;
	}

	const codeText = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;
</script>

<svelte:head><title>{student?.name ?? m.menu_people()} · AQRJ</title></svelte:head>

{#if student}
	{@const age = ageOf(student.birth_year)}
	<div class="mx-auto max-w-3xl space-y-5">
		<PageHead title={student.name} back={here} />
		<Told {act} />

		<section class="card space-y-4">
			<div class="flex items-start gap-4">
				<span
					class="arch flex h-20 w-16 shrink-0 items-end justify-center bg-brand-700 pb-3 text-3xl font-bold text-white"
					aria-hidden="true">{initials(student.name)}</span
				>
				<div class="min-w-0 flex-1">
					{#if age !== null}<p class="text-lg">{m.people_age({ age })}</p>{/if}
					{#if student.guardian_name}<p class="text-ink-soft">
							{m.people_guardian_is({ name: student.guardian_name })}
						</p>{/if}
					<p class="whitespace-nowrap text-ink-soft">{student.phone}</p>
					{#if student.reached}<p class="mt-2">
							<span class="tag tag-new">{student.reached}</span>
						</p>{/if}
					{#if !student.active}<p class="mt-2">
							<span class="tag tag-bad">{m.people_left()}</span>
						</p>{/if}
				</div>
				<button type="button" class="btn btn-quiet -mt-2 -mr-3 px-3" onclick={() => edit(student)}>
					<Pencil size={24} aria-hidden="true" /><span class="sr-only sm:not-sr-only"
						>{m.common_edit()}</span
					>
				</button>
			</div>
			{#if student.phone}<WhatsApp phone={student.phone} />{/if}
			{#if student.note}<p class="rounded-2xl bg-sand-100 px-4 py-3">{student.note}</p>{/if}
		</section>

		<a
			href="{resolve('/(app)/(dilindungi)/urus/kemajuan')}?id={student.id}"
			class="btn btn-primary min-h-16 w-full text-xl"
		>
			<BookOpenCheck size={26} aria-hidden="true" />{m.prog_record()}
		</a>

		<section class="card">
			<h2 class="text-xl font-bold">{m.menu_classes()}</h2>
			<ul class="mt-2 divide-y divide-sand-200">
				{#each enrolments.filter((row) => row.student_id === student.id) as row (row.id)}
					<li>
						<a
							href="{resolve('/(app)/(dilindungi)/urus/kelas')}?id={row.class_id}"
							class="flex min-h-14 items-center gap-3 text-lg"
						>
							<span class="flex-1">{classes.find((item) => item.id === row.class_id)?.name}</span>
							<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
						</a>
					</li>
				{:else}
					<li class="py-2 text-ink-soft">{m.people_no_class()}</li>
				{/each}
			</ul>
		</section>

		<section class="card">
			<h2 class="text-xl font-bold">{m.class_attendance()}</h2>
			{#if attendance.length}
				<p class="mt-1 text-lg">{m.people_came({ count: came, total: attendance.length })}</p>
				<ul class="mt-3 flex flex-wrap gap-2">
					{#each attendance.slice(0, 12) as row (row.day + row.class_id)}
						<li
							class={[
								'tag',
								row.status === 'tidak' ? 'tag-bad' : row.status === 'cuti' ? '' : 'tag-good'
							]}
						>
							{formatDay(row.day, getLocale(), 'short')}: {attendanceLabel(row.status)}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-1 text-ink-soft">{m.people_no_attendance()}</p>
			{/if}
		</section>

		<section class="card">
			<h2 class="text-xl font-bold">{m.menu_fees()}</h2>
			<ul class="mt-2 divide-y divide-sand-200">
				{#each fees as fee (fee.id)}
					<li class="flex min-h-14 items-center gap-3">
						<span class="flex-1">{formatMonth(fee.month, getLocale())}</span>
						<span class="font-semibold tabular-nums">{formatRM(fee.amount_sen)}</span>
						<span
							class={[
								'tag',
								fee.waived_reason ? '' : fee.paid_sen >= fee.amount_sen ? 'tag-good' : 'tag-bad'
							]}
						>
							{fee.waived_reason
								? m.fee_waived()
								: fee.paid_sen >= fee.amount_sen
									? m.urus_doc_paid()
									: m.urus_doc_unpaid()}
						</span>
					</li>
				{:else}
					<li class="py-2 text-ink-soft">{m.fee_none_yet()}</li>
				{/each}
			</ul>
		</section>

		<section class="card space-y-3">
			<h2 class="text-xl font-bold">{m.card_title()}</h2>
			<p class="text-ink-soft">{m.card_staff_hint()}</p>
			<QrCode code={student.card_code} name={student.name} />
			<button
				type="button"
				class="btn btn-secondary btn-lg w-full"
				disabled={printing}
				onclick={() => print([student])}
			>
				<Printer size={24} aria-hidden="true" />{printing ? m.card_print_busy() : m.card_print()}
			</button>
			<button
				type="button"
				class="btn btn-quiet w-full"
				disabled={act.busy}
				onclick={() =>
					act.run(async () => {
						student.card_code = await newCard(student.id);
					}, m.card_lost_done())}>{m.card_lost()}</button
			>
		</section>

		<section class="card">
			<h2 class="text-xl font-bold">{m.people_app()}</h2>
			{#if student.learner_id}
				<p class="mt-2"><span class="tag tag-good">{m.people_app_on()}</span></p>
			{:else}
				<p class="mt-1 text-ink-soft">{m.people_app_hint()}</p>
				<p
					class="my-3 rounded-2xl bg-brand-50 py-4 text-center text-3xl font-bold tracking-[0.15em] text-brand-800"
				>
					{codeText(student.join_code)}
				</p>
				<WhatsApp
					phone={student.phone}
					label={m.people_app_send()}
					text={m.wa_code(
						{ name: student.name, code: codeText(student.join_code) },
						{ locale: 'ms' }
					)}
				/>
			{/if}
		</section>
	</div>
{:else}
	<PageHead title={m.menu_people()} />
	<div class="space-y-4">
		<div class="grid gap-3 sm:grid-cols-[1fr_auto]">
			<label class="relative block">
				<span class="sr-only">{m.people_search()}</span>
				<Search size={22} class="absolute top-4 left-4 text-ink-soft" aria-hidden="true" />
				<input
					class="field min-h-14 pl-13 text-lg"
					type="search"
					placeholder={m.people_search()}
					bind:value={find}
				/>
			</label>
			<button type="button" class="btn btn-primary btn-lg" onclick={() => edit(null)}>
				<UserPlus size={24} aria-hidden="true" />{m.people_add()}
			</button>
		</div>
		<Told {act} />
		{#if students === null}
			{#if !act.failure}<Spinner />{/if}
		{:else if shown.length === 0}
			<Notice>{find ? m.people_not_found() : m.people_empty()}</Notice>
		{:else}
			<button
				type="button"
				class="btn btn-secondary btn-lg w-full"
				disabled={printing}
				onclick={() => print((students ?? []).filter((row) => row.active))}
			>
				<Printer size={24} aria-hidden="true" />{printing
					? m.card_print_busy()
					: m.card_print_all()}
			</button>
			<p class="text-ink-soft">
				{m.people_active({ count: students.filter((row) => row.active).length })}
			</p>
			<ul class="rows">
				{#each shown as row (row.id)}
					<li>
						<a href="{here}?id={row.id}" class={['row', !row.active && 'opacity-60']}>
							<span
								class="arch flex h-13 w-11 shrink-0 items-end justify-center bg-brand-100 pb-2 text-lg font-bold text-brand-800"
								aria-hidden="true">{initials(row.name)}</span
							>
							<span class="min-w-0 flex-1">
								<span class="block text-lg leading-snug font-semibold">{row.name}</span>
								<span class="block text-sm text-ink-soft">
									{row.active
										? classesOf(row.id).join(', ') || m.people_no_class()
										: m.people_left()}
								</span>
							</span>
							<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

<Sheet title={editId ? m.people_edit() : m.people_add()} bind:open={editing}>
	<form class="space-y-5" onsubmit={save}>
		<Field
			label={m.people_name()}
			required
			maxlength={80}
			autocomplete="off"
			bind:value={form.name}
		/>
		<div class="grid grid-cols-2 items-end gap-3">
			<Field label={m.people_age_label()} type="number" min={3} max={100} bind:value={form.age} />
			<Field
				label={m.people_reached()}
				placeholder="Iqra’ 3"
				maxlength={80}
				bind:value={form.reached}
			/>
		</div>
		<Choice
			legend={m.learner_gender_label()}
			options={[
				{ id: 'L', label: m.learner_gender_male() },
				{ id: 'P', label: m.learner_gender_female() }
			]}
			bind:value={form.gender}
		/>
		<Field
			label={m.people_phone()}
			type="tel"
			maxlength={30}
			placeholder="012-345 6789"
			bind:value={form.phone}
		/>
		<Field label={m.people_guardian()} maxlength={80} bind:value={form.guardian_name} />
		{#if !editId && classes.length}
			<Choice
				legend={m.people_which_class()}
				options={classes
					.filter((row) => row.active)
					.map((row) => ({ id: row.id, label: row.name }))}
				bind:value={form.class_id}
			/>
		{/if}
		<Field label={m.people_note()} rows={2} maxlength={500} bind:value={form.note} />
		{#if editId}<Switch
				label={m.people_still_here()}
				hint={m.people_still_hint()}
				bind:checked={form.active}
			/>{/if}
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
	</form>
</Sheet>
