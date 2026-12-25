<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowDownLeft from '@lucide/svelte/icons/arrow-down-left';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ChartNoAxesColumnIncreasing from '@lucide/svelte/icons/chart-no-axes-column-increasing';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FileText from '@lucide/svelte/icons/file-text';
	import QrCode from '@lucide/svelte/icons/qr-code';
	import ScanLine from '@lucide/svelte/icons/scan-line';
	import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import MessageCircleQuestion from '@lucide/svelte/icons/message-circle-question-mark';
	import Mic from '@lucide/svelte/icons/mic';
	import type { DocumentRow, OfficeToday, TransactionRow } from '#lib/supabase/database.types.js';
	import { clockText } from '#lib/academy/times.js';
	import { officeToday } from '#lib/academy/staff.js';
	import { auth } from '#lib/auth/session.svelte.js';
	import { getMyName, listDay, listUnchecked, listUnpaid, listUpcoming } from '#lib/office/api.js';
	import { addDays, formatDay, today } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Arch from '#lib/ui/Arch.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import DocumentRows from '#lib/ui/office/DocumentRows.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import TransactionRows from '#lib/ui/office/TransactionRows.svelte';
	import UnitSwitch from '#lib/ui/office/UnitSwitch.svelte';

	const base = '/(app)/(dilindungi)/urus';
	let day = $state(today());
	let name = $state('');
	let entries = $state<TransactionRow[] | null>(null);
	let unpaid = $state<DocumentRow[]>([]);
	let upcoming = $state<DocumentRow[]>([]);
	let unchecked = $state<TransactionRow[]>([]);
	let facts = $state<OfficeToday | null>(null);
	let failure = $state<string | null>(null);

	async function load() {
		day = today();
		try {
			[facts, entries, unpaid, upcoming, unchecked] = await Promise.all([
				officeToday(),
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

	// The small jobs that wait for a decision. A line disappears once nothing is left in it.
	const waiting = $derived(
		[
			{
				count: late.length,
				text: m.urus_todo_late({ count: late.length }),
				more: formatRM(lateSum),
				href: `${resolve(`${base}/dokumen`)}?tapis=lewat`
			},
			{
				count: toCheck,
				text: m.urus_todo_check({ count: toCheck }),
				href: `${resolve(`${base}/transaksi`)}?semak=1`
			},
			{
				count: facts?.passes ?? 0,
				text: m.home_passes({ count: facts?.passes ?? 0 }),
				href: `${resolve(`${base}/yuran`)}?lihat=pelan`
			},
			{
				count: facts?.orders ?? 0,
				text: m.home_orders({ count: facts?.orders ?? 0 }),
				href: resolve(`${base}/ebook`)
			},
			{
				count: facts?.posts ?? 0,
				text: m.home_posts({ count: facts?.posts ?? 0 }),
				href: resolve(`${base}/media`)
			}
		].filter((item) => item.count > 0)
	);
	const big = $derived([
		{
			label: m.home_classes(),
			count: facts?.classes.length,
			note: facts?.classes.length
				? m.home_marked({ count: facts.classes.filter((c) => c.marked).length })
				: m.home_no_class(),
			href: resolve(`${base}/kelas`),
			icon: GraduationCap,
			tone: 'bg-brand-700'
		},
		{
			label: m.fee_tab_open(),
			count: facts?.fees_open,
			note: facts ? formatRM(facts.fees_open_sen) : '',
			href: resolve(`${base}/yuran`),
			icon: HandCoins,
			tone: 'bg-leaf-700'
		},
		{
			label: m.menu_enquiries(),
			count: facts?.enquiries,
			note: m.home_enquiries(),
			href: resolve(`${base}/pertanyaan`),
			icon: MessageCircleQuestion,
			tone: 'bg-leaf-700'
		},
		{
			label: m.menu_tasmik(),
			count: facts?.tasmik,
			note: m.home_tasmik(),
			href: resolve(`${base}/tasmik`),
			icon: Mic,
			tone: 'bg-brand-700'
		}
	]);
	const quick =
		'flex min-h-16 items-center justify-center gap-2.5 rounded-2xl bg-white px-3 py-3 text-lg leading-tight font-semibold text-brand-800 shadow-sm';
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
			aria-label={m.home_big()}
			class="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3 lg:grid-cols-2"
		>
			{#each big as item (item.href)}
				<a
					href={item.href}
					class={[
						'flex min-h-40 flex-col justify-between rounded-3xl p-4 text-white shadow-sm',
						item.tone
					]}
				>
					<span class="flex items-start justify-between gap-2">
						<Arch icon={item.icon} tone="clear" size="lg" />
						<span class="text-4xl font-bold tabular-nums">{item.count ?? '…'}</span>
					</span>
					<span class="mt-3">
						<span class="block text-xl leading-tight font-bold">{item.label}</span>
						<span class="block text-white/85">{item.note}</span>
					</span>
				</a>
			{/each}
		</nav>

		<nav
			aria-label={m.urus_quick()}
			class="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3 lg:grid-cols-2"
		>
			<a href={resolve(`${base}/daftar-masuk`)} class={quick}>
				<QrCode size={26} aria-hidden="true" />{m.menu_checkin()}
			</a>
			<a href={resolve(`${base}/kemajuan`)} class={quick}>
				<ChartNoAxesColumnIncreasing size={26} aria-hidden="true" />{m.menu_progress()}
			</a>
			<a href="{resolve(`${base}/transaksi/baru`)}?arah=masuk" class={quick}>
				<ArrowDownLeft size={26} aria-hidden="true" />{m.urus_money_in()}
			</a>
			<a href="{resolve(`${base}/transaksi/baru`)}?arah=keluar" class={quick}>
				<ArrowUpRight size={26} aria-hidden="true" />{m.urus_money_out()}
			</a>
			<a href={resolve(`${base}/imbas`)} class={quick}>
				<ScanLine size={26} aria-hidden="true" />{m.urus_scan_title()}
			</a>
			<a href={resolve(`${base}/dokumen`)} class={quick}>
				<FileText size={26} aria-hidden="true" />{m.urus_docs_title()}
			</a>
		</nav>

		{#if facts?.classes.length}
			<section aria-labelledby="classes-title">
				<h2 id="classes-title" class="mb-2 text-xl font-bold">{m.home_classes()}</h2>
				<ul class="rows">
					{#each facts.classes as item (item.id)}
						<li>
							<a href="{resolve(`${base}/kelas`)}?id={item.id}" class="row">
								<span class="min-w-0 flex-1">
									<span class="block text-lg leading-snug font-semibold">{item.name}</span>
									<span class="block text-ink-soft"
										>{clockText(item)}, {m.home_students({ count: item.students })}</span
									>
								</span>
								{#if item.marked}
									<CircleCheck size={28} class="text-leaf-700" aria-label={m.home_done()} />
								{:else}<span class="tag tag-new">{m.home_mark()}</span>{/if}
								<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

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
		{#if waiting.length > 0}
			<section aria-labelledby="todo-title">
				<h2 id="todo-title" class="mb-2 text-xl font-bold">{m.urus_todo()}</h2>
				<ul class="rows">
					{#each waiting as item (item.href)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an outside address, or resolved above -->
							<a href={item.href} class="row">
								<span
									class="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-400 font-bold text-brand-900"
									aria-hidden="true">{item.count}</span
								>
								<span class="flex-1 font-semibold">
									{item.text}{#if item.more}<span class="block font-normal text-ink-soft"
											>{item.more}</span
										>{/if}
								</span>
								<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if facts?.program}
			<a
				href="{resolve(`${base}/program`)}?id={facts.program.id}"
				class="flex items-center gap-4 rounded-3xl bg-leaf-900 p-5 text-white"
			>
				<Arch icon={CalendarHeart} tone="clear" size="lg" />
				<span class="min-w-0 flex-1">
					<span class="block text-white/80"
						>{formatDay(facts.program.starts_on, getLocale(), 'full')}</span
					>
					<span class="block text-xl leading-snug font-bold">{facts.program.title}</span>
					<span
						>{m.home_seats({ taken: facts.program.taken, capacity: facts.program.capacity })}</span
					>
				</span>
				<ChevronRight size={24} aria-hidden="true" />
			</a>
		{/if}

		<section aria-labelledby="next-title">
			<h2 id="next-title" class="mb-2 text-xl font-bold">{m.urus_upcoming()}</h2>
			{#if jobs.length > 0}
				<DocumentRows docs={jobs} by="service" />
			{:else}
				<p class="card text-ink-soft">{m.urus_upcoming_empty()}</p>
			{/if}
		</section>

		{#await import('#lib/ui/InstallPrompt.svelte') then { default: InstallPrompt }}<InstallPrompt
			/>{:catch}<!-- The page works without it. -->{/await}
		{#await import('#lib/ui/PushCard.svelte') then { default: PushCard }}<PushCard
				quiet
			/>{:catch}<!-- The page works without it. -->{/await}
	</div>
</div>
