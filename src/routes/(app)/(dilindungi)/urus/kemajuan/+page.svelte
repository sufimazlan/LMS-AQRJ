<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Search from '@lucide/svelte/icons/search';
	import type { ProgressOverview, ProgressRow } from '#lib/supabase/database.types.js';
	import { concernOf } from '#lib/academy/progress.js';
	import { progressOverview, studentProgress } from '#lib/academy/staff.js';
	import { formatDay, today } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const here = resolve('/(app)/(dilindungi)/urus/kemajuan');
	const act = new Act();
	let students = $state<ProgressOverview[] | null>(null);
	let rows = $state<ProgressRow[] | null>(null);
	let view = $state<'all' | 'look'>('all');
	let find = $state('');

	const openId = $derived(page.url.searchParams.get('id'));
	const student = $derived(students?.find((row) => row.id === openId));
	const listed = $derived(
		(students ?? []).map((row) => ({ ...row, concern: concernOf(row, today()) }))
	);
	const look = $derived(listed.filter((row) => row.concern));
	const shown = $derived(
		(view === 'look' ? look : listed).filter((row) =>
			row.name.toLowerCase().includes(find.trim().toLowerCase())
		)
	);

	$effect(() => {
		// Again after coming back from a student, so the list is up to date.
		if (openId && students) return;
		void act.run(async () => (students = await progressOverview()));
	});
	$effect(() => {
		const id = openId;
		rows = null;
		if (id) void act.run(() => loadRows(id));
	});

	async function loadRows(id: string) {
		const found = await studentProgress(id);
		if (id === openId) rows = found;
	}

	const words = {
		attendance: () => m.prog_attendance(),
		stuck: (row: ProgressOverview) => m.prog_stuck({ count: row.repeats }),
		quiet: () => m.prog_quiet()
	};
</script>

<svelte:head><title>{student?.name ?? m.prog_title()} · AQRJ</title></svelte:head>

{#if openId && student}
	<PageHead title={student.name} back={here} />
	<Told {act} />
	{#if rows}
		<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
			{#key student.id}
				{#await import('#lib/ui/office/LessonForm.svelte') then { default: LessonForm }}<LessonForm
						studentId={student.id}
						{rows}
						onsaved={() => loadRows(student.id)}
					/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
			{/key}
			<div class="space-y-5">
				{#await import('#lib/ui/Progress.svelte') then { default: Progress }}<Progress
						{rows}
					/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
				<a
					href="{resolve('/(app)/(dilindungi)/urus/pelajar')}?id={student.id}"
					class="btn btn-quiet btn-lg w-full">{m.menu_people()}: {student.name}</a
				>
			</div>
		</div>
	{:else if !act.failure}<Spinner />{/if}
{:else}
	<PageHead title={m.prog_title()} />
	<div class="space-y-4">
		<Told {act} />
		<Segments
			label={m.prog_filter()}
			options={[
				{ id: 'all', label: m.common_all() },
				{ id: 'look', label: m.prog_look(), count: look.length }
			]}
			bind:value={view}
		/>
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
		{#if students === null}
			{#if !act.failure}<Spinner />{/if}
		{:else if shown.length === 0}
			<Notice
				>{find
					? m.people_not_found()
					: students.length === 0
						? m.prog_none()
						: m.prog_all_well()}</Notice
			>
		{:else}
			<ul class="rows">
				{#each shown as row (row.id)}
					<li>
						<a href="{here}?id={row.id}" class="row">
							<span class="min-w-0 flex-1">
								<span class="block text-lg leading-snug font-semibold">{row.name}</span>
								{#if row.reached}<span class="block font-semibold text-brand-700"
										>{row.reached}</span
									>{/if}
								<span class="block text-ink-soft">
									{row.last_day
										? m.prog_last({ day: formatDay(row.last_day, getLocale(), 'short') })
										: m.prog_never()}
								</span>
								{#if row.home_days}<span class="block text-ink-soft"
										>{m.prog_home({ count: row.home_days })}</span
									>{/if}
								{#if row.concern}<span class="tag mt-1 bg-gold-100">{words[row.concern](row)}</span
									>{/if}
							</span>
							<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}
