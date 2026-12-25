<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Download from '@lucide/svelte/icons/download';
	import Plus from '@lucide/svelte/icons/plus';
	import Wallet from '@lucide/svelte/icons/wallet';
	import type { CategoryTotal, DayTotal, TransactionRow } from '#lib/supabase/database.types.js';
	import {
		categoryTotals,
		dayTotals,
		listDay,
		listPeriod,
		listUnchecked,
		reviewTransactions,
		staffNames
	} from '#lib/office/api.js';
	import { categoryLabel, unitLabel, UNITS } from '#lib/office/catalog.js';
	import {
		addDays,
		addMonths,
		formatDay,
		formatMonth,
		isDay,
		monthOf,
		today
	} from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import MonthChart from '#lib/ui/office/MonthChart.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import TransactionRows from '#lib/ui/office/TransactionRows.svelte';
	import UnitSwitch from '#lib/ui/office/UnitSwitch.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	type View = 'hari' | 'bulan' | 'semak';

	const here = resolve('/(app)/(dilindungi)/urus/transaksi');
	const params = $derived(page.url.searchParams);
	const view = $derived<View>(
		params.has('bulan') ? 'bulan' : params.has('semak') && office.isSuper ? 'semak' : 'hari'
	);
	// The address holds the day, so the back button and shared links work.
	const day = $derived.by(() => {
		const value = params.get(view === 'bulan' ? 'bulan' : 'hari');
		return isDay(value) && value <= today() ? value : today();
	});
	const month = $derived(monthOf(day));

	let rows = $state<TransactionRow[] | null>(null);
	let names = $state(new Map<string, string>());
	let days = $state<DayTotal[]>([]);
	let categories = $state<CategoryTotal[]>([]);
	let picked = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let busy = $state(false);

	async function load() {
		try {
			if (view === 'bulan') {
				[days, categories] = await Promise.all([
					dayTotals(month.from, month.to),
					categoryTotals(month.from, month.to)
				]);
			} else {
				const list = view === 'semak' ? await listUnchecked() : await listDay(day);
				names = await staffNames(list.map((row) => row.created_by)).catch(() => names);
				rows = list;
			}
			failure = null;
		} catch (error) {
			failure = problemText(error);
		}
	}

	$effect(() => {
		// Load again when the view, the day or the month changes, then every half minute.
		void [view, day];
		rows = null;
		picked = null;
		void load();
		const refresh = () => {
			if (document.visibilityState === 'visible') void load();
		};
		const timer = setInterval(refresh, 30_000);
		return () => clearInterval(timer);
	});

	const shown = $derived(rows?.filter((row) => office.matches(row.unit_id)) ?? []);
	const valid = $derived(shown.filter((row) => !row.voided_at));
	const waiting = $derived(valid.filter((row) => !row.reviewed_at));
	const monthDays = $derived(days.filter((row) => office.matches(row.unit_id)));
	const total = (direction: 'masuk' | 'keluar') =>
		view === 'bulan'
			? monthDays.reduce((sum, row) => sum + row[`${direction}_sen`], 0)
			: valid.reduce((sum, row) => sum + (row.direction === direction ? row.amount_sen : 0), 0);
	const income = $derived(total('masuk'));
	const spent = $derived(total('keluar'));

	const byCategory = $derived.by(() => {
		const groups = (['masuk', 'keluar'] as const).map((direction) => {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local, never changed later
			const sums = new Map<string, number>();
			for (const row of categories)
				if (row.direction === direction && office.matches(row.unit_id))
					sums.set(row.category, (sums.get(row.category) ?? 0) + row.total_sen);
			const list = [...sums].sort((a, b) => b[1] - a[1]);
			return { direction, list, most: list[0]?.[1] ?? 1 };
		});
		return groups.filter((group) => group.list.length > 0);
	});
	const byUnit = $derived(
		UNITS.map((unit) => ({
			unit,
			net: days
				.filter((row) => row.unit_id === unit)
				.reduce((sum, row) => sum + row.masuk_sen - row.keluar_sen, 0)
		}))
	);
	const activeDays = $derived(
		[...new Set(monthDays.map((row) => row.day))]
			.sort()
			.reverse()
			.map((value) => {
				const list = monthDays.filter((row) => row.day === value);
				return {
					day: value,
					in: list.reduce((sum, row) => sum + row.masuk_sen, 0),
					out: list.reduce((sum, row) => sum + row.keluar_sen, 0),
					unchecked: list.reduce((sum, row) => sum + row.unchecked, 0)
				};
			})
	);

	// eslint-disable-next-line svelte/no-navigation-without-resolve -- `here` is resolved
	const move = (query: string) => goto(`${here}${query}`, { replace: true, reset: false });
	const step = (by: number) =>
		view === 'bulan' ? move(`?bulan=${addMonths(day, by)}`) : move(`?hari=${addDays(day, by)}`);
	const atEnd = $derived(view === 'bulan' ? month.to >= today() : day >= today());

	async function checkAll() {
		busy = true;
		try {
			await reviewTransactions(
				waiting.map((row) => row.id),
				true
			);
			await load();
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}

	async function exportMonth() {
		busy = true;
		try {
			const [{ toCsv }, { download }] = await Promise.all([
				import('#lib/office/csv.js'),
				import('#lib/office/files.js')
			]);
			const list = (await listPeriod(month.from, month.to)).filter((row) =>
				office.matches(row.unit_id)
			);
			const people = await staffNames(list.map((row) => row.created_by));
			download(
				new Blob([toCsv(list, people)], { type: 'text/csv;charset=utf-8' }),
				`Transaksi AQRJ ${month.from.slice(0, 7)}.csv`
			);
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}

	const tabs: { id: View; label: string; query: string }[] = $derived([
		{ id: 'hari', label: m.urus_view_day(), query: `?hari=${view === 'bulan' ? today() : day}` },
		{ id: 'bulan', label: m.urus_view_month(), query: `?bulan=${day}` },
		...(office.isSuper
			? [{ id: 'semak' as const, label: m.urus_view_check(), query: '?semak=1' }]
			: [])
	]);
</script>

<svelte:head><title>{m.urus_money_title()} · AQRJ</title></svelte:head>

<PageHead title={m.urus_money_title()} />

<div class="space-y-5">
	<div class="grid gap-3 lg:grid-cols-2">
		<UnitSwitch />
		<div role="group" aria-label={m.urus_view()} class="flex rounded-2xl bg-sand-200 p-1">
			{#each tabs as tab (tab.id)}
				<button
					type="button"
					aria-pressed={view === tab.id}
					onclick={() => move(tab.query)}
					class={[
						'min-h-12 flex-1 rounded-xl px-2 text-base font-semibold',
						view === tab.id ? 'bg-white text-brand-800 shadow-sm' : 'text-ink-soft'
					]}>{tab.label}</button
				>
			{/each}
		</div>
	</div>

	{#if view !== 'semak'}
		<div class="flex items-center gap-2">
			<button
				type="button"
				class="btn btn-secondary px-3"
				aria-label={view === 'bulan' ? m.urus_prev_month() : m.urus_prev_day()}
				onclick={() => step(-1)}
			>
				<ChevronLeft size={26} aria-hidden="true" />
			</button>
			<p class="flex-1 text-center text-lg leading-tight font-bold" aria-live="polite">
				{view === 'bulan' ? formatMonth(day, getLocale()) : formatDay(day, getLocale(), 'full')}
				{#if view === 'hari' && day === today()}
					<span class="block text-base font-medium text-brand-700">{m.urus_today()}</span>
				{/if}
			</p>
			<button
				type="button"
				class="btn btn-secondary px-3"
				aria-label={view === 'bulan' ? m.urus_next_month() : m.urus_next_day()}
				disabled={atEnd}
				onclick={() => step(1)}
			>
				<ChevronRight size={26} aria-hidden="true" />
			</button>
		</div>
	{/if}

	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	<!-- Columns are measured in letters, so large text gets fewer of them. -->
	<dl class="grid grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))] gap-3">
		<div class="card p-4">
			<dt class="text-ink-soft">{m.urus_in()}</dt>
			<dd class="text-xl font-bold text-masuk tabular-nums sm:text-2xl">{formatRM(income)}</dd>
		</div>
		<div class="card p-4">
			<dt class="text-ink-soft">{m.urus_out()}</dt>
			<dd class="text-xl font-bold text-keluar-ink tabular-nums sm:text-2xl">{formatRM(spent)}</dd>
		</div>
		<div class="card p-4 max-sm:col-span-full">
			<dt class="text-ink-soft">{m.urus_net()}</dt>
			<dd class="text-xl font-bold tabular-nums sm:text-2xl">{formatRM(income - spent)}</dd>
		</div>
	</dl>

	{#if view === 'bulan'}
		<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
			<div class="space-y-5">
				<section class="card" aria-labelledby="chart-title">
					<h2 id="chart-title" class="mb-3 text-lg font-bold">{m.urus_chart_title()}</h2>
					<MonthChart from={month.from} to={month.to} totals={monthDays} bind:selected={picked} />
				</section>

				<section class="card" aria-labelledby="cat-title">
					<h2 id="cat-title" class="text-lg font-bold">{m.urus_by_category()}</h2>
					{#each byCategory as group (group.direction)}
						<h3 class="mt-4 mb-2 font-semibold text-ink-soft">
							{group.direction === 'masuk' ? m.urus_in() : m.urus_out()}
						</h3>
						<ul class="space-y-2">
							{#each group.list as [category, sen] (category)}
								<li>
									<span class="flex justify-between gap-3">
										<span>{categoryLabel(category)}</span>
										<span class="font-semibold tabular-nums">{formatRM(sen)}</span>
									</span>
									<span
										class={[
											'mt-1 block h-2.5 rounded-full',
											group.direction === 'masuk' ? 'bg-masuk' : 'bg-keluar'
										]}
										style="width: {Math.max(2, (sen / group.most) * 100)}%"
									></span>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="mt-2 text-ink-soft">{m.urus_month_empty()}</p>
					{/each}
				</section>

				{#if office.filter === 'semua'}
					<section class="card" aria-labelledby="unit-title">
						<h2 id="unit-title" class="text-lg font-bold">{m.urus_by_unit()}</h2>
						<ul class="mt-3 space-y-3">
							{#each byUnit as row (row.unit)}
								<li class="flex justify-between gap-3">
									<span>{unitLabel(row.unit)}</span>
									<span class="text-lg font-bold tabular-nums">{formatRM(row.net)}</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</div>

			<section class="card" aria-labelledby="days-title">
				<h2 id="days-title" class="text-lg font-bold">{m.urus_by_day()}</h2>
				<ul class="mt-2 divide-y divide-sand-200">
					{#each activeDays as row (row.day)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
							<a href="{here}?hari={row.day}" class="flex min-h-14 items-center gap-3 py-2">
								<span class="flex-1">
									{formatDay(row.day, getLocale(), 'short')}
									{#if office.isSuper && row.unchecked > 0}
										<span class="block text-sm text-ink-soft">
											{m.urus_n_unchecked({ count: row.unchecked })}
										</span>
									{/if}
								</span>
								<span class="text-right tabular-nums">
									<span class="block font-semibold text-masuk">+{formatRM(row.in)}</span>
									<span class="block font-semibold text-keluar-ink">−{formatRM(row.out)}</span>
								</span>
								<ChevronRight size={20} class="text-ink-soft" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		</div>

		<button
			type="button"
			class="btn btn-secondary btn-lg w-full sm:w-auto"
			onclick={exportMonth}
			disabled={busy || monthDays.length === 0}
		>
			<Download size={22} aria-hidden="true" />{m.urus_export()}
		</button>
	{:else}
		{#if office.isSuper && waiting.length > 0}
			<button
				type="button"
				class="btn btn-secondary btn-lg w-full"
				onclick={checkAll}
				disabled={busy}
			>
				<CircleCheck size={22} aria-hidden="true" />
				{m.urus_check_all({ count: waiting.length })}
			</button>
		{/if}
		{#if rows === null && !failure}
			<Spinner />
		{:else if shown.length === 0}
			<EmptyState
				icon={Wallet}
				text={view === 'semak' ? m.urus_check_empty() : m.urus_day_empty()}
			/>
		{:else}
			<TransactionRows rows={shown} {names} showDay={view === 'semak'} />
		{/if}
		<a
			href="{resolve('/(app)/(dilindungi)/urus/transaksi/baru')}?arah=masuk"
			class="btn btn-primary btn-lg w-full"
		>
			<Plus size={24} aria-hidden="true" />{m.urus_add()}
		</a>
	{/if}
</div>
