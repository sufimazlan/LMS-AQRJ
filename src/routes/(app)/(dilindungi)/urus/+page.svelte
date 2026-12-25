<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowDownLeft from '@lucide/svelte/icons/arrow-down-left';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FileText from '@lucide/svelte/icons/file-text';
	import ScanLine from '@lucide/svelte/icons/scan-line';
	import type { DocumentRow, TransactionRow } from '#lib/supabase/database.types.js';
	import { auth } from '#lib/auth/session.svelte.js';
	import { getMyName, listDay, listUnchecked, listUnpaid, listUpcoming } from '#lib/office/api.js';
	import { addDays, formatDay, today } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import InstallPrompt from '#lib/ui/InstallPrompt.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import DocumentRows from '#lib/ui/office/DocumentRows.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import TransactionRows from '#lib/ui/office/TransactionRows.svelte';
	import UnitSwitch from '#lib/ui/office/UnitSwitch.svelte';
	import PushCard from '#lib/ui/PushCard.svelte';

	const base = '/(app)/(dilindungi)/urus';
	let day = $state(today());
	let name = $state('');
	let entries = $state<TransactionRow[] | null>(null);
	let unpaid = $state<DocumentRow[]>([]);
	let upcoming = $state<DocumentRow[]>([]);
	let unchecked = $state<TransactionRow[]>([]);
	let failure = $state<string | null>(null);

	async function load() {
		day = today();
		try {
			[entries, unpaid, upcoming, unchecked] = await Promise.all([
				listDay(day),
				listUnpaid(),
				listUpcoming(day, addDays(day, 14)),
				office.isSuper ? listUnchecked() : []
			]);
			failure = null;
		} catch (error) {
			failure = problemText(error);
		}
	}

	// Kept fresh while it is on the screen, so the day can be watched as it happens.
	$effect(() => {
		void load();
		if (auth.user)
			void getMyName(auth.user.id).then(
				(value) => (name = value),
				() => {}
			);
		const refresh = () => {
			if (document.visibilityState === 'visible') void load();
		};
		const timer = setInterval(refresh, 30_000);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
		};
	});

	const mine = $derived(entries?.filter((row) => office.matches(row.unit_id)) ?? []);
	const valid = $derived(mine.filter((row) => !row.voided_at));
	const sum = (direction: string) =>
		valid.reduce((total, row) => total + (row.direction === direction ? row.amount_sen : 0), 0);
	const income = $derived(sum('masuk'));
	const spent = $derived(sum('keluar'));
	const late = $derived(unpaid.filter((doc) => doc.due_on < day && office.matches(doc.unit_id)));
	const lateSum = $derived(late.reduce((total, doc) => total + doc.total_sen - doc.paid_sen, 0));
	const toCheck = $derived(unchecked.filter((row) => office.matches(row.unit_id)).length);
	const jobs = $derived(upcoming.filter((doc) => office.matches(doc.unit_id)).slice(0, 5));
	const firstName = $derived(name.trim().split(/\s+/)[0] ?? '');

	const tile =
		'flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-center text-lg leading-tight font-bold shadow-sm';
</script>

<svelte:head><title>{m.urus_page_title()}</title></svelte:head>

<PageHead title={firstName ? m.urus_hello({ name: firstName }) : m.urus_hello_plain()} />

<div class="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-8">
	<div class="space-y-5">
		<UnitSwitch />

		{#if failure}<Notice tone="error">{failure}</Notice>{/if}

		<a
			href={resolve(`${base}/transaksi`)}
			class="block rounded-3xl bg-brand-900 px-5 py-5 text-white shadow-sm"
		>
			<span class="flex items-center justify-between gap-2 text-brand-100">
				{formatDay(day, getLocale(), 'full')}
				<ChevronRight size={22} aria-hidden="true" />
			</span>
			<span class="mt-2 block text-base text-brand-100">{m.urus_net_today()}</span>
			<span class="block text-4xl font-bold tabular-nums">
				{entries === null ? '…' : formatRM(income - spent)}
			</span>
			<span
				class="mt-4 grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-3 border-t border-white/20 pt-4"
			>
				<span>
					<span class="flex items-center gap-1.5 text-brand-100">
						<ArrowDownLeft size={18} aria-hidden="true" />{m.urus_in()}
					</span>
					<span class="text-xl font-bold tabular-nums">{formatRM(income)}</span>
				</span>
				<span>
					<span class="flex items-center gap-1.5 text-brand-100">
						<ArrowUpRight size={18} aria-hidden="true" />{m.urus_out()}
					</span>
					<span class="text-xl font-bold tabular-nums">{formatRM(spent)}</span>
				</span>
			</span>
		</a>

		<nav
			aria-label={m.urus_quick()}
			class="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3"
		>
			<a
				href="{resolve(`${base}/transaksi/baru`)}?arah=masuk"
				class={[tile, 'bg-brand-700 text-white hover:bg-brand-800']}
			>
				<ArrowDownLeft size={32} aria-hidden="true" />{m.urus_money_in()}
			</a>
			<a
				href="{resolve(`${base}/transaksi/baru`)}?arah=keluar"
				class={[tile, 'bg-keluar-ink text-white hover:brightness-90']}
			>
				<ArrowUpRight size={32} aria-hidden="true" />{m.urus_money_out()}
			</a>
			<a
				href={resolve(`${base}/imbas`)}
				class={[tile, 'border-2 border-brand-700 bg-white text-brand-800 hover:bg-brand-50']}
			>
				<ScanLine size={32} aria-hidden="true" />{m.urus_scan_title()}
			</a>
			<a
				href={resolve(`${base}/dokumen`)}
				class={[tile, 'border-2 border-brand-700 bg-white text-brand-800 hover:bg-brand-50']}
			>
				<FileText size={32} aria-hidden="true" />{m.urus_docs_title()}
			</a>
		</nav>

		<section aria-labelledby="today-title">
			<h2 id="today-title" class="mb-2 text-xl font-bold">{m.urus_today_list()}</h2>
			{#if entries !== null && valid.length === 0}
				<p class="card text-ink-soft">{m.urus_today_empty()}</p>
			{:else}
				<TransactionRows rows={valid.slice(0, 8)} />
				{#if valid.length > 8}
					<a href={resolve(`${base}/transaksi`)} class="btn btn-quiet mt-2 w-full">
						{m.urus_see_all({ count: valid.length })}
					</a>
				{/if}
			{/if}
		</section>
	</div>

	<div class="space-y-5">
		{#if late.length > 0 || toCheck > 0}
			<section aria-labelledby="todo-title">
				<h2 id="todo-title" class="mb-2 text-xl font-bold">{m.urus_todo()}</h2>
				<div class="space-y-2">
					{#if late.length > 0}
						<a
							href="{resolve(`${base}/dokumen`)}?tapis=lewat"
							class="flex min-h-16 items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-900"
						>
							<span class="flex-1 font-semibold">
								{m.urus_todo_late({ count: late.length })}
								<span class="block font-normal">{formatRM(lateSum)}</span>
							</span>
							<ChevronRight size={22} aria-hidden="true" />
						</a>
					{/if}
					{#if toCheck > 0}
						<a
							href="{resolve(`${base}/transaksi`)}?semak=1"
							class="flex min-h-16 items-center gap-3 rounded-2xl border border-sand-300 bg-sand-100 px-4 py-3"
						>
							<span class="flex-1 font-semibold">{m.urus_todo_check({ count: toCheck })}</span>
							<ChevronRight size={22} aria-hidden="true" />
						</a>
					{/if}
				</div>
			</section>
		{/if}

		<section aria-labelledby="next-title">
			<h2 id="next-title" class="mb-2 text-xl font-bold">{m.urus_upcoming()}</h2>
			{#if jobs.length > 0}
				<DocumentRows docs={jobs} by="service" />
			{:else}
				<p class="card text-ink-soft">{m.urus_upcoming_empty()}</p>
			{/if}
		</section>

		<InstallPrompt />
		<PushCard quiet />
	</div>
</div>
