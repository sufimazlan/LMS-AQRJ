<script lang="ts">
	import type { DayTotal } from '#lib/supabase/database.types.js';
	import { addDays, daysBetween, formatDay, type Day } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// Money in rises above the line and money out hangs below it, so the two
	// never depend on colour alone. Tap a day to read its exact amounts.
	let {
		from,
		to,
		totals,
		selected = $bindable(null)
	}: { from: Day; to: Day; totals: DayTotal[]; selected?: Day | null } = $props();

	const HEIGHT = 168;
	const LABELS = 22;
	let width = $state(320);

	const days = $derived.by(() => {
		const count = daysBetween(from, to) + 1;
		return Array.from({ length: count }, (_, index) => {
			const day = addDays(from, index);
			const rows = totals.filter((row) => row.day === day);
			return {
				day,
				in: rows.reduce((sum, row) => sum + row.masuk_sen, 0),
				out: rows.reduce((sum, row) => sum + row.keluar_sen, 0)
			};
		});
	});
	const maxIn = $derived(Math.max(...days.map((day) => day.in)));
	const maxOut = $derived(Math.max(...days.map((day) => day.out)));
	const scale = $derived((HEIGHT - 10) / Math.max(maxIn + maxOut, 1));
	const zero = $derived(5 + maxIn * scale);
	const step = $derived(width / days.length);
	const bar = $derived(Math.max(3, Math.min(18, step - 3)));
	const picked = $derived(days.find((day) => day.day === selected) ?? null);

	/** A bar with a round end away from the line. */
	function shape(x: number, height: number, up: boolean): string {
		const h = Math.max(height, 2);
		const r = Math.min(4, bar / 2, h);
		const s = up ? -1 : 1;
		return `M${x} ${zero}v${s * (h - r)}q0 ${s * r} ${r} ${s * r}h${bar - 2 * r}q${r} 0 ${r} ${-s * r}v${-s * (h - r)}z`;
	}
</script>

<figure>
	<div class="flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium">
		<span class="flex items-center gap-2">
			<span class="size-3 rounded-sm bg-masuk"></span>{m.urus_in()}
		</span>
		<span class="flex items-center gap-2">
			<span class="size-3 rounded-sm bg-keluar"></span>{m.urus_out()}
		</span>
	</div>

	<div bind:clientWidth={width} class="mt-3">
		<svg
			{width}
			height={HEIGHT + LABELS}
			class="block"
			role="img"
			aria-label={m.urus_chart_label()}
		>
			{#each days as day, index (day.day)}
				{@const x = index * step + (step - bar) / 2}
				{#if day.day === selected}
					<rect x={index * step} y="0" width={step} height={HEIGHT} rx="4" class="fill-sand-200" />
				{/if}
				{#if day.in > 0}<path d={shape(x, day.in * scale - 1, true)} class="fill-masuk" />{/if}
				{#if day.out > 0}<path d={shape(x, day.out * scale - 1, false)} class="fill-keluar" />{/if}
				{#if index === 0 || (index + 1) % 7 === 0}
					<text
						x={index * step + step / 2}
						y={HEIGHT + 16}
						text-anchor="middle"
						class="fill-ink-soft text-xs">{index + 1}</text
					>
				{/if}
				<!-- A bigger target than the bar itself. The day list below serves keyboards. -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<rect
					x={index * step}
					y="0"
					width={step}
					height={HEIGHT}
					fill="transparent"
					class="cursor-pointer"
					onclick={() => (selected = day.day)}
					onpointerenter={(event) => event.pointerType === 'mouse' && (selected = day.day)}
				/>
			{/each}
			<line x1="0" x2={width} y1={zero} y2={zero} class="stroke-ink-soft" stroke-width="1" />
		</svg>
	</div>

	<figcaption class="mt-2 min-h-14 rounded-xl bg-sand-100 px-4 py-3 text-base" aria-live="polite">
		{#if picked}
			<strong>{formatDay(picked.day, getLocale(), 'short')}</strong>:
			{m.urus_in().toLowerCase()}
			{formatRM(picked.in)}, {m.urus_out().toLowerCase()}
			{formatRM(picked.out)}
		{:else}
			{m.urus_chart_hint()}
		{/if}
	</figcaption>
</figure>
