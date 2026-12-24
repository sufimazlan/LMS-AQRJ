<script lang="ts">
	import { page } from '$app/state';
	import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clock from '@lucide/svelte/icons/clock';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Video from '@lucide/svelte/icons/video';
	import type { OpenProgram } from '#lib/supabase/database.types.js';
	import { attendanceLabel, clockText, daysText } from '#lib/academy/labels.js';
	import { joinProgram, MineError, openPrograms } from '#lib/academy/mine.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { formatDay } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Head from '#lib/ui/Head.svelte';
	import JoinCode from '#lib/ui/JoinCode.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Field from '#lib/ui/office/Field.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	// Follows the address, for example from a notification, until the person picks another view.
	let view = $derived<'kelas' | 'program'>(
		page.url.searchParams.get('lihat') === 'program' ? 'program' : 'kelas'
	);
	let programs = $state<OpenProgram[] | null>(null);
	let failed = $state(false);
	let joining = $state<OpenProgram | null>(null);
	let form = $state({ name: '', phone: '', people: 1 as number | null });
	let busy = $state(false);
	let failure = $state<string | null>(null);

	async function load() {
		failed = false;
		try {
			programs = await openPrograms();
		} catch {
			failed = true;
		}
	}
	$effect(() => void load());

	async function join(event: SubmitEvent) {
		event.preventDefault();
		if (!joining) return;
		busy = true;
		failure = null;
		try {
			await joinProgram(joining.id, form.name.trim(), form.phone.trim(), Number(form.people) || 1);
			joining = null;
			await load();
		} catch (error) {
			failure =
				error instanceof MineError && error.code === '54000'
					? m.prog_full()
					: m.common_error_generic();
		}
		busy = false;
	}

	const came = $derived(
		(mine.data?.attendance ?? []).filter((row) => row.status === 'hadir' || row.status === 'lewat')
			.length
	);
	const say = $derived(
		(mine.data?.classes ?? [])
			.map((item) =>
				m.say_class({ name: item.name, day: daysText(item.days), time: clockText(item) })
			)
			.join('. ')
	);
</script>

<svelte:head>
	<title>{m.schedule_page_title()}</title>
</svelte:head>

<Head title={m.schedule_title()} {say} />
<div class="space-y-5">
	<Segments
		label={m.schedule_title()}
		options={[
			{ id: 'kelas', label: m.sched_my_classes() },
			{ id: 'program', label: m.menu_programs() }
		]}
		bind:value={view}
	/>

	{#if view === 'kelas'}
		{#if mine.failed}
			<Notice tone="error">{m.urus_err_offline()}</Notice>
		{:else if mine.data === undefined}
			<Spinner />
		{:else if mine.data === null}
			<JoinCode />
		{:else}
			<ul class="space-y-3">
				{#each mine.data.classes as item (item.id)}
					<li class="card">
						<h2 class="text-2xl leading-snug font-bold">{item.name}</h2>
						<p class="mt-1 text-xl font-semibold text-leaf-700">{daysText(item.days)}</p>
						<p class="mt-2 flex items-center gap-2.5 text-lg">
							<Clock size={24} aria-hidden="true" />{clockText(item)}
						</p>
						{#if item.place}<p class="mt-1 flex items-center gap-2.5 text-lg">
								<MapPin size={24} aria-hidden="true" />{item.place}
							</p>{/if}
						{#if item.teacher_name}<p class="mt-1 text-ink-soft">{item.teacher_name}</p>{/if}
						{#if /^https:/.test(item.meet_url)}
							<!-- eslint-disable svelte/no-navigation-without-resolve -- an outside address, or resolved above -->
							<a
								class="btn btn-primary btn-lg mt-4 w-full"
								href={item.meet_url}
								target="_blank"
								rel="noopener noreferrer"
							>
								<Video size={24} aria-hidden="true" />{m.class_join_online()}
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}
					</li>
				{:else}
					<li><Notice>{m.people_no_class()}</Notice></li>
				{/each}
			</ul>
			{#if mine.data.attendance.length}
				<section class="card">
					<h2 class="text-xl font-bold">{m.class_attendance()}</h2>
					<p class="mt-1 text-lg">
						{m.people_came({ count: came, total: mine.data.attendance.length })}
					</p>
					<ul class="mt-3 divide-y divide-sand-200">
						{#each mine.data.attendance.slice(0, 8) as row (row.day + row.class)}
							<li class="flex min-h-13 items-center justify-between gap-3 text-lg">
								{formatDay(row.day, getLocale(), 'short')}
								<span
									class={[
										'tag text-base',
										row.status === 'tidak' ? 'tag-bad' : row.status === 'cuti' ? '' : 'tag-good'
									]}>{attendanceLabel(row.status)}</span
								>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		{/if}
	{:else if failed}
		<Notice tone="error">{m.urus_err_offline()}</Notice>
	{:else if programs === null}
		<Spinner />
	{:else}
		<ul class="space-y-3">
			{#each programs as item (item.id)}
				<li class="overflow-hidden rounded-3xl bg-white shadow-[0_1px_3px_rgb(42_13_69/0.10)]">
					<div class="flex items-center gap-4 bg-leaf-900 p-5 text-white">
						<CalendarHeart size={36} aria-hidden="true" />
						<div>
							<p class="text-lg font-semibold">
								{item.ends_on > item.starts_on
									? `${formatDay(item.starts_on, getLocale(), 'short')} – ${formatDay(item.ends_on, getLocale(), 'short')}`
									: formatDay(item.starts_on, getLocale(), 'full')}
							</p>
							<p>{clockText(item)}</p>
						</div>
					</div>
					<div class="space-y-3 p-5">
						<h2 class="text-2xl leading-snug font-bold">{item.title}</h2>
						{#if item.about}<p class="text-lg whitespace-pre-line">{item.about}</p>{/if}
						<p class="text-ink-soft">{item.place}{item.speaker ? `. ${item.speaker}` : ''}</p>
						<p class="flex flex-wrap gap-2">
							<span class="tag tag-good text-base"
								>{item.fee_sen
									? m.prog_each({ amount: formatRM(item.fee_sen) })
									: m.common_free()}</span
							>
							<span class="tag text-base">{m.prog_seats_left({ count: item.seats_left })}</span>
						</p>
						{#if item.joined}
							<p class="flex min-h-14 items-center gap-2 text-lg font-bold text-leaf-700">
								<CircleCheck size={28} aria-hidden="true" />{m.prog_you_joined()}
							</p>
						{:else}
							<button
								type="button"
								class="btn btn-primary btn-lg w-full"
								disabled={item.seats_left <= 0}
								onclick={() => {
									failure = null;
									form = {
										name: learners.active?.display_name ?? '',
										phone: form.phone,
										people: 1
									};
									joining = item;
								}}>{item.seats_left > 0 ? m.prog_join() : m.prog_full()}</button
							>
						{/if}
					</div>
				</li>
			{:else}
				<li><Notice>{m.prog_empty()}</Notice></li>
			{/each}
		</ul>
	{/if}
</div>

<Sheet
	title={joining?.title ?? ''}
	bind:open={() => joining !== null, (value) => !value && (joining = null)}
>
	<form class="space-y-5" onsubmit={join}>
		<Field
			label={m.form_name()}
			required
			maxlength={80}
			autocomplete="name"
			bind:value={form.name}
		/>
		<Field
			label={m.people_phone()}
			type="tel"
			required
			minlength={9}
			maxlength={20}
			placeholder="012-345 6789"
			autocomplete="tel"
			bind:value={form.phone}
		/>
		<Field
			label={m.prog_how_many()}
			type="number"
			required
			min={1}
			max={10}
			bind:value={form.people}
		/>
		{#if failure}<Notice tone="error">{failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}
			>{m.prog_join()}</button
		>
	</form>
</Sheet>
