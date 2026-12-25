<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowDownLeft from '@lucide/svelte/icons/arrow-down-left';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import type { TransactionRow } from '#lib/supabase/database.types.js';
	import { categoryLabel, unitLabel } from '#lib/office/catalog.js';
	import { formatDay, formatTime } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	let {
		rows,
		showDay = false,
		names
	}: { rows: TransactionRow[]; showDay?: boolean; names?: Map<string, string> } = $props();

	const detail = resolve('/(app)/(dilindungi)/urus/transaksi/butiran');
</script>

<ul class="divide-y divide-sand-200 overflow-hidden rounded-2xl border border-sand-200 bg-white">
	{#each rows as row (row.id)}
		{@const income = row.direction === 'masuk'}
		<li>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
			<a
				href="{detail}?id={row.id}"
				class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-sand-50"
			>
				<span
					class={[
						'shrink-0 rounded-full p-2',
						income ? 'bg-brand-100 text-masuk' : 'bg-orange-100 text-keluar-ink'
					]}
				>
					{#if income}
						<ArrowDownLeft size={22} aria-hidden="true" />
					{:else}
						<ArrowUpRight size={22} aria-hidden="true" />
					{/if}
				</span>
				<span class="min-w-0 flex-[1_1_7rem]">
					<span class={['block truncate font-semibold', row.voided_at && 'line-through']}>
						{row.party || categoryLabel(row.category)}
					</span>
					<span class="block text-sm text-ink-soft">
						{unitLabel(row.unit_id)} · {categoryLabel(row.category)} ·
						{showDay
							? formatDay(row.occurred_on, getLocale(), 'short')
							: formatTime(row.created_at, getLocale())}
						{#if names?.get(row.created_by)}· {names.get(row.created_by)}{/if}
					</span>
				</span>
				<span class="ml-auto shrink-0 text-right">
					<span
						class={[
							'block text-lg font-bold tabular-nums',
							row.voided_at
								? 'text-ink-soft line-through'
								: income
									? 'text-masuk'
									: 'text-keluar-ink'
						]}
					>
						<span class="sr-only">{income ? m.urus_in() : m.urus_out()}</span>
						{income ? '+' : '−'}{formatRM(row.amount_sen)}
					</span>
					{#if row.voided_at}
						<span class="text-sm font-semibold text-red-800">{m.urus_voided()}</span>
					{:else if row.reviewed_at}
						<span class="inline-flex items-center gap-1 text-sm text-brand-700">
							<CircleCheck size={16} aria-hidden="true" />{m.urus_checked()}
						</span>
					{/if}
				</span>
			</a>
		</li>
	{/each}
</ul>
