<script lang="ts">
	import { attendanceLabel } from '#lib/academy/labels.js';
	import { formatDay } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { MyAcademy } from '#lib/supabase/database.types.js';

	// The learner's own attendance, newest first.
	let { rows }: { rows: MyAcademy['attendance'] } = $props();

	const came = $derived(
		rows.filter((row) => row.status === 'hadir' || row.status === 'lewat').length
	);
</script>

<section class="card">
	<h2 class="text-xl font-bold">{m.class_attendance()}</h2>
	<p class="mt-1 text-lg">
		{m.people_came({ count: came, total: rows.length })}
	</p>
	<ul class="mt-3 divide-y divide-sand-200">
		{#each rows.slice(0, 8) as row (row.day + row.class)}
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
