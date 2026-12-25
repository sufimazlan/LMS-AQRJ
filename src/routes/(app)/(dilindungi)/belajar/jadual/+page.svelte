<script lang="ts">
	import { page } from '$app/state';
	import Clock from '@lucide/svelte/icons/clock';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Video from '@lucide/svelte/icons/video';
	import { clockText, daysText } from '#lib/academy/times.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Head from '#lib/ui/Head.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	// Follows the address, for example from a notification, until the person picks another view.
	let view = $derived<'kelas' | 'program'>(
		page.url.searchParams.get('lihat') === 'program' ? 'program' : 'kelas'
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
			{#await import('#lib/ui/JoinCode.svelte') then { default: JoinCode }}<JoinCode
				/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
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
			{#if mine.data.attendance.length}{#await import('#lib/ui/Attendance.svelte') then { default: Attendance }}<Attendance
						rows={mine.data.attendance}
					/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}{/if}
		{/if}
	{:else}
		{#await import('#lib/ui/Programs.svelte') then { default: Programs }}<Programs />{:catch}<Notice
				tone="error">{m.urus_err_offline()}</Notice
			>{/await}
	{/if}
</div>
