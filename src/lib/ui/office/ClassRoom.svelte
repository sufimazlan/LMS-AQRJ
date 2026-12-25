<script lang="ts">
	import { resolve } from '$app/paths';
	import BookOpenCheck from '@lucide/svelte/icons/book-open-check';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import QrCode from '@lucide/svelte/icons/qr-code';
	import Search from '@lucide/svelte/icons/search';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import Video from '@lucide/svelte/icons/video';
	import type { AttendanceStatus, ClassRow, StudentRow } from '#lib/supabase/database.types.js';
	import { ATTENDANCE, attendanceLabel } from '#lib/academy/labels.js';
	import { clockText, daysText } from '#lib/academy/times.js';
	import {
		enrol,
		leaveClass,
		listAttendance,
		listEnrolments,
		listStudents,
		saveAttendance
	} from '#lib/academy/staff.js';
	import { addDays, formatDay, today, weekday, type Day } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Notice from '#lib/ui/Notice.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import WhatsApp from '#lib/ui/WhatsApp.svelte';
	import { Act } from './act.svelte.js';
	import PageHead from './PageHead.svelte';
	import Told from './Told.svelte';

	// One class: tick who came, and who belongs to it.
	let {
		room,
		back,
		onedit,
		onchange
	}: { room: ClassRow; back: string; onedit: () => void; onchange: () => void } = $props();

	const act = new Act();
	/** The latest day this class met, today included. */
	const latest = $derived.by(() => {
		let day = today();
		for (let i = 0; i < 7 && !room.days.includes(weekday(day)); i += 1) day = addDays(day, -1);
		return day;
	});
	let picked = $state<Day | null>(null);
	const day = $derived(picked ?? latest);

	let everyone = $state<StudentRow[]>([]);
	let inside = $state<string[]>([]);
	let marks = $state<Record<string, AttendanceStatus>>({});
	let saved = $state<Record<string, AttendanceStatus>>({});
	let adding = $state(false);
	let find = $state('');
	let removing = $state<StudentRow | null>(null);

	const members = $derived(everyone.filter((row) => inside.includes(row.id)));
	const others = $derived(
		everyone.filter(
			(row) =>
				row.active &&
				!inside.includes(row.id) &&
				row.name.toLowerCase().includes(find.toLowerCase())
		)
	);
	const dirty = $derived(members.some((row) => marks[row.id] && marks[row.id] !== saved[row.id]));
	const came = $derived(members.filter((row) => ['hadir', 'lewat'].includes(marks[row.id])).length);
	const missing = $derived(members.filter((row) => saved[row.id] === 'tidak'));

	const loadPeople = async () => {
		const [students, enrolments] = await Promise.all([listStudents(), listEnrolments()]);
		everyone = students;
		inside = enrolments.filter((row) => row.class_id === room.id).map((row) => row.student_id);
	};
	$effect(() => void act.run(loadPeople));

	$effect(() => {
		const wanted = day;
		void act.run(async () => {
			const rows = await listAttendance(room.id, wanted);
			if (wanted !== day) return;
			saved = Object.fromEntries(rows.map((row) => [row.student_id, row.status]));
			// Someone quick may have marked a name before this answer came.
			marks = { ...saved, ...marks };
		});
	});

	function move(step: number) {
		let next = addDays(day, step);
		while (!room.days.includes(weekday(next))) next = addDays(next, step);
		if (next > today()) return;
		marks = {};
		saved = {};
		picked = next;
	}

	const save = () =>
		act.run(
			async () => {
				const rows = Object.fromEntries(
					members.filter((row) => marks[row.id]).map((row) => [row.id, marks[row.id]])
				);
				await saveAttendance(room.id, day, rows);
				saved = { ...marks };
			},
			m.class_saved({ count: came, total: members.length })
		);

	const tones: Record<AttendanceStatus, string> = {
		hadir: 'bg-leaf-700 text-white',
		lewat: 'bg-gold-400 text-ink',
		cuti: 'bg-brand-600 text-white',
		tidak: 'bg-red-800 text-white'
	};
</script>

<PageHead title={room.name} {back} />

<div class="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
	<section class="space-y-4" aria-labelledby="att-title">
		<div class="rounded-3xl bg-brand-900 p-5 text-white">
			<h2 id="att-title" class="text-lg text-brand-100">{m.class_attendance()}</h2>
			<div class="mt-1 flex items-center gap-1">
				<button
					type="button"
					class="btn -ml-3 px-3 hover:bg-white/10"
					aria-label={m.urus_prev_day()}
					onclick={() => move(-1)}
				>
					<ChevronLeft size={28} aria-hidden="true" />
				</button>
				<p class="flex-1 text-center text-xl font-bold">
					{day === today() ? `${m.urus_today()}, ` : ''}{formatDay(day, getLocale(), 'short')}
				</p>
				<button
					type="button"
					class="btn -mr-3 px-3 hover:bg-white/10 disabled:opacity-30"
					aria-label={m.urus_next_day()}
					disabled={day >= latest}
					onclick={() => move(1)}
				>
					<ChevronRight size={28} aria-hidden="true" />
				</button>
			</div>
			<p class="mt-2 text-center text-3xl font-bold tabular-nums">{came} / {members.length}</p>
			<p class="text-center text-brand-100">{m.class_came()}</p>
		</div>

		<Told {act} />

		{#if members.length === 0}
			<Notice title={m.class_nobody_title()}>{m.class_nobody_body()}</Notice>
		{:else}
			<button
				type="button"
				class="btn btn-secondary btn-lg w-full"
				onclick={() =>
					(marks = Object.fromEntries(members.map((row) => [row.id, marks[row.id] ?? 'hadir'])))}
			>
				<Check size={24} aria-hidden="true" />{m.class_all_present()}
			</button>
			{#if day === today()}
				<a
					href={resolve('/(app)/(dilindungi)/urus/daftar-masuk')}
					class="btn btn-secondary btn-lg w-full"
				>
					<QrCode size={24} aria-hidden="true" />{m.in_title()}
				</a>
			{/if}
			<ul class="space-y-3">
				{#each members as student (student.id)}
					<li class="card p-4">
						<a
							href="{resolve('/(app)/(dilindungi)/urus/pelajar')}?id={student.id}"
							class="text-lg font-bold underline-offset-4 hover:underline"
						>
							{student.name}
						</a>
						{#if student.reached}<span class="block text-ink-soft">{student.reached}</span>{/if}
						<a
							href="{resolve('/(app)/(dilindungi)/urus/kemajuan')}?id={student.id}"
							class="btn btn-quiet mt-1 -ml-4"
						>
							<BookOpenCheck size={22} aria-hidden="true" />{m.prog_record()}
						</a>
						<div
							class="mt-3 grid grid-cols-4 gap-2"
							role="group"
							aria-label={m.class_attendance_of({ name: student.name })}
						>
							{#each ATTENDANCE as status (status)}
								<button
									type="button"
									aria-pressed={marks[student.id] === status}
									onclick={() => (marks[student.id] = status)}
									class={[
										'min-h-13 rounded-xl px-1 text-sm leading-tight font-semibold',
										marks[student.id] === status ? tones[status] : 'bg-sand-100 text-ink'
									]}>{attendanceLabel(status)}</button
								>
							{/each}
						</div>
					</li>
				{/each}
			</ul>
			{#if dirty}
				<div class="sticky bottom-24 z-10 lg:bottom-4">
					<button
						type="button"
						class="btn btn-primary min-h-16 w-full text-xl shadow-lg"
						disabled={act.busy}
						onclick={save}
					>
						{act.busy ? m.urus_saving() : m.class_save_attendance()}
					</button>
				</div>
			{/if}
		{/if}

		{#if missing.length && !dirty}
			<div class="card space-y-3">
				<h3 class="text-lg font-bold">{m.class_ask_after()}</h3>
				{#each missing as student (student.id)}
					<div class="flex flex-wrap items-center gap-3">
						<span class="min-w-32 flex-1 font-semibold">{student.name}</span>
						<WhatsApp
							quiet
							phone={student.phone}
							text={m.wa_missed(
								{ name: student.name, class: room.name, day: formatDay(day, 'ms', 'short') },
								{ locale: 'ms' }
							)}
						/>
					</div>
				{/each}
			</div>
		{/if}
	</section>

	<aside class="space-y-4">
		<div class="card">
			<div class="flex items-start gap-3">
				<dl class="min-w-0 flex-1 space-y-2 text-lg">
					<div>
						<dt class="sr-only">{m.class_days()}</dt>
						<dd class="font-bold">{daysText(room.days)}, {clockText(room)}</dd>
					</div>
					{#if room.teacher_name}<div>
							<dt class="text-base text-ink-soft">{m.class_teacher()}</dt>
							<dd>{room.teacher_name}</dd>
						</div>{/if}
					{#if room.place}<div>
							<dt class="text-base text-ink-soft">{m.class_place()}</dt>
							<dd>{room.place}</dd>
						</div>{/if}
				</dl>
				<button type="button" class="btn btn-quiet -mt-1 -mr-3" onclick={onedit}>
					<Pencil size={20} aria-hidden="true" />{m.common_edit()}
				</button>
			</div>
			{#if room.meet_url}
				<a
					href={room.meet_url}
					target="_blank"
					rel="noopener external"
					class="btn btn-secondary mt-4 w-full"
				>
					<Video size={22} aria-hidden="true" />{m.class_join_online()}
				</a>
			{/if}
		</div>

		<div class="card space-y-3">
			<h2 class="text-xl font-bold">
				{m.class_members({ count: members.length, total: room.capacity })}
			</h2>
			<button type="button" class="btn btn-primary btn-lg w-full" onclick={() => (adding = true)}>
				<UserPlus size={24} aria-hidden="true" />{m.class_add_student()}
			</button>
			<ul class="divide-y divide-sand-200">
				{#each members as student (student.id)}
					<li class="flex items-center gap-2 py-1">
						<span class="min-w-0 flex-1">{student.name}</span>
						<button
							type="button"
							class="btn btn-quiet -mr-3 px-3 text-sm"
							onclick={() => (removing = student)}
						>
							{m.class_remove()}
						</button>
					</li>
				{/each}
			</ul>
		</div>
	</aside>
</div>

<Sheet title={m.class_add_student()} bind:open={adding}>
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
	{#if act.failure}<div class="mt-3"><Notice tone="error">{act.failure}</Notice></div>{/if}
	<ul class="mt-3 divide-y divide-sand-200">
		{#each others as student (student.id)}
			<li class="flex items-center gap-3 py-2">
				<span class="min-w-0 flex-1 text-lg">{student.name}</span>
				<button
					type="button"
					class="btn btn-secondary"
					disabled={act.busy}
					onclick={() =>
						act.run(async () => {
							await enrol(room.id, student.id);
							await loadPeople();
							onchange();
						})}>{m.urus_more_one()}</button
				>
			</li>
		{:else}
			<li class="py-4 text-ink-soft">{m.class_no_more()}</li>
		{/each}
	</ul>
	<a
		href="{resolve('/(app)/(dilindungi)/urus/pelajar')}?baru=1&kelas={room.id}"
		class="btn btn-quiet mt-3 w-full">{m.people_add()}</a
	>
</Sheet>

<Sheet
	title={m.class_remove_ask({ name: removing?.name ?? '' })}
	bind:open={() => removing !== null, (value) => !value && (removing = null)}
>
	<p class="text-lg text-ink-soft">{m.class_remove_body()}</p>
	<div class="mt-5 grid gap-3">
		<button
			type="button"
			class="btn btn-danger btn-lg"
			onclick={() =>
				act.run(async () => {
					if (removing) await leaveClass(room.id, removing.id);
					removing = null;
					await loadPeople();
					onchange();
				})}>{m.class_remove_yes()}</button
		>
		<button type="button" class="btn btn-quiet btn-lg" onclick={() => (removing = null)}
			>{m.urus_void_no()}</button
		>
	</div>
</Sheet>
