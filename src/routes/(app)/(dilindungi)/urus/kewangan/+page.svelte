<script lang="ts">
	import { resolve } from '$app/paths';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { FinanceFacts } from '#lib/supabase/database.types.js';
	import { financeFacts, saveBalance } from '#lib/academy/staff.js';
	import { formatDay, formatMonth, today } from '#lib/office/dates.js';
	import { financeChecks, LIMITS, overall, type Check, type Light } from '#lib/office/health.js';
	import { formatRM, parseRinggit } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const act = new Act();
	const base = '/(app)/(dilindungi)/urus';
	let facts = $state<FinanceFacts | null>(null);
	let saving = $state(false);
	let typed = $state('');

	const checks = $derived(facts ? financeChecks(facts) : []);
	const light = $derived(overall(checks));
	const top = $derived(
		Math.max(1, ...(facts?.months ?? []).flatMap((row) => [row.masuk_sen, row.keluar_sen]))
	);

	const load = () => act.run(async () => (facts = await financeFacts()));
	$effect(() => void load());

	const LOOK: Record<
		Light,
		{ icon: typeof CircleCheck; box: string; ink: string; word: () => string }
	> = {
		baik: { icon: CircleCheck, box: 'bg-leaf-50', ink: 'text-leaf-700', word: m.fin_good },
		jaga: { icon: TriangleAlert, box: 'bg-gold-100', ink: 'text-gold-800', word: m.fin_watch },
		tindakan: { icon: CircleAlert, box: 'bg-red-50', ink: 'text-red-700', word: m.fin_act },
		tiada: { icon: CircleDashed, box: 'bg-sand-100', ink: 'text-ink-soft', word: m.fin_unknown }
	};
	const HEAD: Record<Light, () => string> = {
		baik: m.fin_head_good,
		jaga: m.fin_head_watch,
		tindakan: m.fin_head_act,
		tiada: m.fin_head_unknown
	};

	/** What it means and what to do next, in one or two sentences. */
	function words(check: Check): {
		title: string;
		now: string;
		next: string;
		href?: string;
		go?: string;
	} {
		const good = check.light === 'baik';
		switch (check.id) {
			case 'yuran':
				return {
					title: m.menu_fees(),
					now:
						check.light === 'tiada'
							? m.fin_fees_none()
							: m.fin_fees_now({ percent: check.value, owed: formatRM(check.extra) }),
					next: good ? '' : check.light === 'tiada' ? m.fin_fees_make() : m.fin_fees_next(),
					href: good ? undefined : resolve(`${base}/yuran`),
					go: m.fin_fees_go()
				};
			case 'baki':
				return {
					title: m.fin_cash(),
					now:
						check.light === 'tiada'
							? m.fin_cash_none()
							: m.fin_cash_now({ amount: formatRM(check.extra), months: check.value }),
					next:
						good || check.light === 'tiada' ? '' : m.fin_cash_next({ months: LIMITS.monthsSafe })
				};
			case 'untung':
				return {
					title: m.fin_profit(),
					now:
						check.light === 'tiada'
							? m.fin_profit_none()
							: check.value >= 0
								? m.fin_profit_now({ amount: formatRM(check.value) })
								: m.fin_loss_now({ amount: formatRM(-check.value) }),
					next: good || check.light === 'tiada' ? '' : m.fin_profit_next(),
					href: good ? undefined : resolve(`${base}/transaksi`),
					go: m.menu_transactions()
				};
			case 'invois':
				return {
					title: m.menu_invoices(),
					now: good
						? m.fin_inv_good()
						: m.fin_inv_now({ count: check.value, amount: formatRM(check.extra) }),
					next: good ? '' : m.fin_inv_next(),
					href: good ? undefined : `${resolve(`${base}/dokumen`)}?tapis=lewat`,
					go: m.fin_inv_go()
				};
			case 'kelas':
				return {
					title: m.menu_classes(),
					now:
						check.light === 'tiada'
							? m.fin_class_none()
							: good
								? m.fin_class_good()
								: m.fin_class_now({ names: (check.names ?? []).join(', ') }),
					next: good || check.light === 'tiada' ? '' : m.fin_class_next(),
					href: good ? undefined : resolve(`${base}/pertanyaan`),
					go: m.menu_enquiries()
				};
			case 'iklan':
				return {
					title: m.fin_ads(),
					now:
						check.light === 'tiada'
							? m.fin_ads_none()
							: check.extra
								? m.fin_ads_now({ amount: formatRM(check.value), count: check.extra })
								: m.fin_ads_nobody({ amount: formatRM(check.value) }),
					next: check.light === 'tindakan' ? m.fin_ads_next() : ''
				};
		}
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const sen = /^\s*0([.,]0+)?\s*$/.test(typed) ? 0 : parseRinggit(typed);
		if (sen === null) return void (act.failure = m.urus_amount_error());
		if (
			await act.run(async () => {
				await saveBalance(today(), sen);
				facts = await financeFacts();
			}, m.urus_saved())
		)
			saving = false;
	}
</script>

<svelte:head><title>{m.menu_health()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead title={m.menu_health()} />
	<Told {act} />
	{#if facts === null}
		{#if !act.failure}<Spinner />{/if}
	{:else}
		{@const Big = LOOK[light].icon}
		<section class="rounded-3xl bg-brand-900 p-6 text-white">
			<div class="flex items-center gap-4">
				<span
					class={[
						'flex size-16 shrink-0 items-center justify-center rounded-full bg-white',
						LOOK[light].ink
					]}><Big size={40} aria-hidden="true" /></span
				>
				<h2 class="text-2xl leading-tight font-bold">{HEAD[light]()}</h2>
			</div>
			<p class="mt-4 border-t border-white/20 pt-4 text-brand-100">
				{facts.balance
					? m.fin_balance_on({ day: formatDay(facts.balance.day, getLocale(), 'short') })
					: m.fin_balance_none()}
			</p>
			{#if facts.balance}<p class="text-3xl font-bold tabular-nums">
					{formatRM(facts.balance.amount_sen)}
				</p>{/if}
			{#if office.isSuper}
				<button
					type="button"
					class="btn mt-3 bg-white text-brand-800"
					onclick={() => ((typed = ''), (saving = true))}>{m.fin_balance_set()}</button
				>
			{/if}
		</section>

		<ul class="space-y-3">
			{#each checks as check (check.id)}
				{@const look = LOOK[check.light]}
				{@const text = words(check)}
				{@const Icon = look.icon}
				<li class="card">
					<div class="flex items-center gap-3">
						<Icon size={30} class={look.ink} aria-hidden="true" />
						<h3 class="flex-1 text-xl font-bold">{text.title}</h3>
						<span class={['rounded-full px-3 py-1 text-sm font-bold', look.box, look.ink]}
							>{look.word()}</span
						>
					</div>
					<p class="mt-2 text-lg">{text.now}</p>
					{#if text.next}<p class={['mt-3 rounded-2xl px-4 py-3', look.box]}>
							<strong>{m.fin_next()}</strong>
							{text.next}
						</p>{/if}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- an outside address, or resolved above -->
					{#if text.href && text.go && check.light !== 'baik'}<a
							href={text.href}
							class="btn btn-secondary mt-3 w-full">{text.go}</a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->{/if}
				</li>
			{/each}
		</ul>

		{#if facts.months.length}
			<section class="card">
				<h2 class="text-xl font-bold">{m.fin_months()}</h2>
				<p class="mt-1 flex flex-wrap gap-x-5 text-ink-soft">
					<span class="flex items-center gap-2"
						><span class="size-3.5 rounded-full bg-leaf-700"></span>{m.urus_in()}</span
					>
					<span class="flex items-center gap-2"
						><span class="size-3.5 rounded-full bg-keluar-ink"></span>{m.urus_out()}</span
					>
				</p>
				<ul class="mt-4 space-y-5">
					{#each facts.months as row (row.month)}
						<li>
							<p class="font-semibold">{formatMonth(row.month, getLocale())}</p>
							{#each [{ sen: row.masuk_sen, tone: 'bg-leaf-700' }, { sen: row.keluar_sen, tone: 'bg-keluar-ink' }] as bar (bar.tone)}
								<div class="mt-1.5 flex items-center gap-3">
									<div class="h-5 min-w-0 flex-1">
										<div
											class={['h-full rounded-r-lg', bar.tone]}
											style:width="{(bar.sen / top) * 100}%"
										></div>
									</div>
									<span class="w-28 text-right tabular-nums">{formatRM(bar.sen)}</span>
								</div>
							{/each}
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>

<Sheet title={m.fin_balance_set()} bind:open={saving}>
	<form class="space-y-5" onsubmit={save}>
		<Field
			label={m.fin_balance_label()}
			hint={m.fin_balance_hint()}
			inputmode="decimal"
			required
			placeholder="8500.00"
			bind:value={typed}
		/>
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
	</form>
</Sheet>
