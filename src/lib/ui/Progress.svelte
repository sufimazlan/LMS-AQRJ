<script lang="ts">
	import type { ProgressRow } from '#lib/supabase/database.types.js';
	import { lessonsOf, placeText, summarise } from '#lib/academy/progress.js';
	import { surahName } from '#lib/academy/quran.js';
	import { formatDay, today } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// How far a student has come. Teachers and families look at the same picture.
	let { rows }: { rows: ProgressRow[] } = $props();

	const sum = $derived(summarise(rows, today()));
	const lessons = $derived(lessonsOf(rows));
	const most = $derived(Math.max(1, ...sum.weeks.map((week) => week.pages)));
	const number = (value: number) => value.toLocaleString(getLocale());
	let shown = $state(6);
</script>

{#if rows.length === 0}
	<p class="card text-lg text-ink-soft">{m.prog_empty()}</p>
{:else}
	{#if sum.reading}
		{@const reading = sum.reading}
		<section class="rounded-3xl bg-brand-900 p-5 text-white">
			<h2 class="text-lg text-brand-100">{m.prog_now()}</h2>
			<p class="mt-1 text-2xl leading-snug font-bold">
				{reading.kind === 'iqra'
					? m.prog_iqra_now({ book: reading.book, page: reading.page })
					: m.prog_quran_now({ page: reading.page, juz: reading.juz })}
			</p>
			{#if reading.kind === 'iqra'}
				<div class="mt-4 grid grid-cols-6 gap-1.5" aria-hidden="true">
					{#each [1, 2, 3, 4, 5, 6] as book (book)}
						<span
							class={[
								'arch flex h-14 items-end justify-center pb-1.5 text-lg font-bold',
								book < reading.book
									? 'bg-leaf-600'
									: book === reading.book
										? 'bg-gold-400 text-brand-900'
										: 'bg-white/15'
							]}>{book}</span
						>
					{/each}
				</div>
				<p class="mt-3 text-lg">{m.prog_of_iqra({ book: reading.book })}</p>
			{:else}
				<progress class="bar mt-4" value={reading.percent} max="100"></progress>
				<p class="mt-2 text-lg">{m.prog_of_quran({ percent: reading.percent })}</p>
			{/if}
		</section>
	{/if}

	{#if sum.weeks.some((week) => week.pages > 0)}
		<section class="card">
			<h2 class="text-xl font-bold">{m.prog_weeks()}</h2>
			<ul class="mt-4 grid grid-cols-8 items-end gap-1.5">
				{#each sum.weeks as week, index (week.from)}
					<li
						aria-label={m.prog_week_of({
							day: formatDay(week.from, getLocale(), 'short'),
							pages: number(week.pages)
						})}
					>
						<span class="block text-center text-sm font-semibold tabular-nums" aria-hidden="true"
							>{week.pages ? number(Math.round(week.pages) || 1) : ''}</span
						>
						<span class="mt-1 flex h-28 items-end" aria-hidden="true">
							<span
								class={[
									'w-full rounded-t-md',
									index === 7 ? 'bg-leaf-700' : week.pages ? 'bg-brand-500' : 'bg-sand-200'
								]}
								style:height="{week.pages ? Math.max(6, (week.pages / most) * 100) : 3}%"
							></span>
						</span>
						<span
							class="mt-1 block text-center text-sm whitespace-nowrap text-ink-soft"
							aria-hidden="true"
							>{index % 2 === 0
								? `${Number(week.from.slice(8))}/${Number(week.from.slice(5, 7))}`
								: '\u00a0'}</span
						>
					</li>
				{/each}
			</ul>
			{#if sum.pace > 0}
				<p class="mt-3 text-lg">
					{m.prog_pace({ pages: number(sum.pace) })}
					{#if sum.monthsLeft && sum.monthsLeft > 24}
						{m.prog_finish_years({ years: number(Math.round(sum.monthsLeft / 12)) })}
					{:else if sum.monthsLeft}{m.prog_finish({ months: number(sum.monthsLeft) })}{/if}
				</p>
			{/if}
		</section>
	{/if}

	{#if sum.memorised.verses > 0}
		<section class="card">
			<h2 class="text-xl font-bold">{m.prog_memorised()}</h2>
			<p class="mt-1 text-3xl font-bold tabular-nums">
				{m.prog_verses({ count: number(sum.memorised.verses) })}
			</p>
			<p class="text-ink-soft">{m.prog_mem_pages({ pages: number(sum.memorised.pages) })}</p>
			{#if sum.memorised.surahs.length}
				<h3 class="mt-3 font-semibold">{m.prog_full_surahs()}</h3>
				<ul class="mt-2 flex flex-wrap gap-2">
					{#each sum.memorised.surahs as surah (surah)}
						<li class="tag tag-good text-base">{surahName(surah)}</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}

	{#if sum.home.days > 0}
		<section class="card">
			<h2 class="text-ink-soft">{m.prog_home_week()}</h2>
			<p class="text-xl font-bold">
				{m.prog_home_amount({ days: sum.home.days, minutes: sum.home.minutes })}
			</p>
		</section>
	{/if}

	<section class="card">
		<h2 class="text-xl font-bold">{m.prog_history()}</h2>
		<ul class="mt-2 divide-y divide-sand-200">
			{#each lessons.slice(0, shown) as lesson (lesson.key)}
				<li class="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
					<span class="min-w-40 flex-1">
						<span class="block text-lg leading-snug font-semibold"
							>{lesson.kind === 'hafazan' ? `${m.prog_hafazan()}: ` : ''}{placeText(
								lesson.kind,
								lesson.parts
							)}</span
						>
						<span class="block text-ink-soft">
							{formatDay(lesson.day, getLocale(), 'short')}{lesson.row.slips
								? `, ${m.prog_slips({ count: lesson.row.slips })}`
								: ''}
						</span>
						{#if lesson.row.note}<span class="block">{lesson.row.note}</span>{/if}
					</span>
					{#if lesson.row.place === 'rumah'}
						<span class="tag tag-new">{m.prog_at_home()}</span>
					{:else}
						<span class={['tag', lesson.row.grade === 'lancar' ? 'tag-good' : 'bg-gold-100']}
							>{lesson.row.grade === 'lancar' ? m.prog_good() : m.prog_again()}</span
						>
					{/if}
				</li>
			{/each}
		</ul>
		{#if lessons.length > shown}
			<button type="button" class="btn btn-quiet mt-2 w-full" onclick={() => (shown += 20)}
				>{m.prog_more_rows()}</button
			>
		{/if}
		<p class="mt-3 text-sm text-ink-soft">{m.prog_page_guide()}</p>
	</section>
{/if}
