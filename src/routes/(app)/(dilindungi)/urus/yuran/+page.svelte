<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import type { ClassRow, FeeRow, PassRequest, StudentRow } from '#lib/supabase/database.types.js';
	import {
		listClasses,
		listFees,
		listPasses,
		listStudents,
		makeFees,
		payFee,
		remindFee,
		settlePass,
		waiveFee
	} from '#lib/academy/staff.js';
	import { addMonths, formatMonth, monthOf, today } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import PaySheet from '#lib/ui/office/PaySheet.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import WhatsApp from '#lib/ui/WhatsApp.svelte';

	const act = new Act();
	// Follows the address, for example from a notification, until the person picks another view.
	let view = $derived<'belum' | 'sudah' | 'pelan'>(
		page.url.searchParams.get('lihat') === 'pelan' ? 'pelan' : 'belum'
	);
	let month = $state(monthOf(today()).from);
	let fees = $state<FeeRow[] | null>(null);
	let students = $state<StudentRow[]>([]);
	let classes = $state<ClassRow[]>([]);
	let passes = $state<PassRequest[]>([]);
	let paying = $state<FeeRow | null>(null);
	let settling = $state<PassRequest | null>(null);
	let waiving = $state<FeeRow | null>(null);
	let reason = $state('');
	// Made once for each opening, so a second tap or a retry never records twice.
	let key = $state('');

	const student = (id: string) => students.find((row) => row.id === id);
	const settled = (row: FeeRow) => row.waived_reason !== null || row.paid_sen >= row.amount_sen;
	const byName = (a: FeeRow, b: FeeRow) =>
		(student(a.student_id)?.name ?? '').localeCompare(student(b.student_id)?.name ?? '');
	const open = $derived((fees ?? []).filter((row) => !settled(row)).sort(byName));
	const closed = $derived((fees ?? []).filter(settled).sort(byName));
	const counted = $derived((fees ?? []).filter((row) => row.waived_reason === null));
	const billed = $derived(counted.reduce((sum, row) => sum + row.amount_sen, 0));
	const paid = $derived(counted.reduce((sum, row) => sum + row.paid_sen, 0));

	const load = () =>
		act.run(async () => {
			const wanted = month;
			const rows = await listFees(wanted);
			if (wanted === month) fees = rows;
		});
	$effect(() => void load());
	$effect(() => {
		void act.run(async () => {
			[students, classes, passes] = await Promise.all([
				listStudents(),
				listClasses(),
				listPasses()
			]);
		});
	});

	const reminder = (row: FeeRow) => {
		const bank = office.unit('aqrj');
		const pay = bank?.bank_account_no
			? `\n\n${bank.bank_name} ${bank.bank_account_no}\n${bank.bank_account_name}`
			: '';
		return (
			m.wa_fee(
				{
					name: student(row.student_id)?.name ?? '',
					month: formatMonth(row.month, 'ms'),
					amount: formatRM(row.amount_sen - row.paid_sen)
				},
				{ locale: 'ms' }
			) + pay
		);
	};

	const move = (step: number) => {
		month = addMonths(month, step);
		fees = null;
	};
</script>

<svelte:head><title>{m.menu_fees()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead title={m.menu_fees()} />

	<section class="rounded-3xl bg-brand-900 p-5 text-white">
		<div class="flex items-center">
			<button
				type="button"
				class="btn -ml-3 px-3 hover:bg-white/10"
				aria-label={m.urus_prev_month()}
				onclick={() => move(-1)}
			>
				<ChevronLeft size={28} aria-hidden="true" />
			</button>
			<h2 class="flex-1 text-center text-xl font-bold">{formatMonth(month, getLocale())}</h2>
			<button
				type="button"
				class="btn -mr-3 px-3 hover:bg-white/10 disabled:opacity-30"
				aria-label={m.urus_next_month()}
				disabled={month > today()}
				onclick={() => move(1)}
			>
				<ChevronRight size={28} aria-hidden="true" />
			</button>
		</div>
		<p class="mt-2 text-brand-100">{m.fee_received()}</p>
		<p class="text-4xl font-bold tabular-nums">{formatRM(paid)}</p>
		<div class="mt-3 h-4 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
			<div
				class="h-full rounded-full bg-leaf-300"
				style:width="{billed ? (paid / billed) * 100 : 0}%"
			></div>
		</div>
		<p class="mt-2 text-brand-100">
			{m.fee_of_total({ total: formatRM(billed), left: formatRM(billed - paid) })}
		</p>
	</section>

	<Segments
		label={m.urus_view()}
		options={[
			{ id: 'belum', label: m.fee_tab_open(), count: open.length },
			{ id: 'sudah', label: m.fee_tab_done() },
			{ id: 'pelan', label: m.fee_tab_plans(), count: passes.length }
		]}
		bind:value={view}
	/>
	<Told {act} />

	{#if view === 'pelan'}
		<p class="text-ink-soft">{m.plan_check_hint()}</p>
		<ul class="space-y-3">
			{#each passes as pass (pass.id)}
				<li class="card space-y-3">
					<p class="text-lg font-bold">{pass.buyer}</p>
					<p>
						{m.plan_wants({
							plan: pass.plan === 'asas' ? 'Asas' : 'Penuh',
							amount: formatRM(pass.price_sen)
						})}
					</p>
					{#if pass.reference}<p class="text-ink-soft">{m.urus_ref()}: {pass.reference}</p>{/if}
					<div class="grid gap-2 sm:grid-cols-2">
						<button type="button" class="btn btn-primary btn-lg" onclick={() => (settling = pass)}
							>{m.plan_money_in()}</button
						>
						<button
							type="button"
							class="btn btn-quiet btn-lg"
							onclick={() =>
								act.run(async () => {
									await settlePass(pass.id, null);
									passes = await listPasses();
								}, m.plan_told())}>{m.plan_no_money()}</button
						>
					</div>
				</li>
			{:else}
				<li><Notice>{m.plan_none()}</Notice></li>
			{/each}
		</ul>
	{:else if fees === null}
		{#if !act.failure}<Spinner />{/if}
	{:else}
		{#if fees.length === 0}
			<Notice title={m.fee_not_made_title()}>{m.fee_not_made_body()}</Notice>
		{/if}
		<ul class="space-y-3">
			{#each view === 'belum' ? open : closed as fee (fee.id)}
				{@const person = student(fee.student_id)}
				<li class="card space-y-4">
					<div class="flex flex-wrap items-start gap-x-3 gap-y-1">
						<a
							href="{resolve('/(app)/(dilindungi)/urus/pelajar')}?id={fee.student_id}"
							class="min-w-40 flex-1"
						>
							<span class="block text-lg leading-snug font-bold">{person?.name}</span>
							<span class="text-ink-soft"
								>{classes.find((row) => row.id === fee.class_id)?.name}</span
							>
						</a>
						<span class="text-right">
							<span class="block text-xl font-bold tabular-nums"
								>{formatRM(settled(fee) ? fee.amount_sen : fee.amount_sen - fee.paid_sen)}</span
							>
							{#if fee.waived_reason}<span class="tag">{m.fee_waived()}: {fee.waived_reason}</span>
							{:else if fee.paid_sen >= fee.amount_sen}<span class="tag tag-good"
									>{m.urus_doc_paid()}</span
								>
							{:else if fee.paid_sen > 0}<span class="tag">{m.urus_doc_partly()}</span>{/if}
						</span>
					</div>
					{#if !settled(fee)}
						<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
							<button
								type="button"
								class="btn btn-primary btn-lg"
								onclick={() => {
									key = crypto.randomUUID();
									paying = fee;
								}}><HandCoins size={24} aria-hidden="true" />{m.fee_paid_button()}</button
							>
							<WhatsApp
								quiet
								phone={person?.phone ?? ''}
								text={reminder(fee)}
								label={m.fee_remind()}
								onopen={() => void remindFee(fee.id).then(load)}
							/>
						</div>
						<div class="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
							<span
								>{fee.reminded_at
									? m.fee_reminded({
											day: new Intl.DateTimeFormat('ms-MY', {
												day: 'numeric',
												month: 'short'
											}).format(new Date(fee.reminded_at))
										})
									: ''}</span
							>
							{#if fee.paid_sen === 0}
								<button
									type="button"
									class="min-h-11 underline underline-offset-4"
									onclick={() => ((reason = ''), (waiving = fee))}>{m.fee_waive()}</button
								>
							{/if}
						</div>
					{/if}
				</li>
			{:else}
				{#if fees.length}<li>
						<Notice tone="success">{view === 'belum' ? m.fee_all_paid() : m.fee_none_paid()}</Notice
						>
					</li>{/if}
			{/each}
		</ul>
		<button
			type="button"
			class={['btn btn-lg w-full', fees.length ? 'btn-quiet' : 'btn-primary']}
			disabled={act.busy}
			onclick={async () => {
				let count = 0;
				if (await act.run(async () => (count = await makeFees(month)))) {
					await load();
					act.message = m.fee_made({ count });
				}
			}}
			>{fees.length
				? m.fee_make_more()
				: m.fee_make({ month: formatMonth(month, getLocale()) })}</button
		>
	{/if}
</div>

<PaySheet
	title={m.urus_pay_title()}
	partly
	bind:open={() => paying !== null, (value) => !value && (paying = null)}
	detail={paying
		? `${student(paying.student_id)?.name}, ${formatMonth(paying.month, getLocale())}`
		: ''}
	amount={paying ? paying.amount_sen - paying.paid_sen : 0}
	onpay={async (method, amount) => {
		if (!paying) return;
		await payFee(paying.id, amount, method, today(), key);
		await load();
		act.message = m.fee_thanks({ amount: formatRM(amount) });
	}}
/>
<PaySheet
	title={m.plan_money_in()}
	bind:open={() => settling !== null, (value) => !value && (settling = null)}
	detail={settling?.buyer ?? ''}
	amount={settling?.price_sen ?? 0}
	onpay={async (method) => {
		if (!settling) return;
		await settlePass(settling.id, method);
		passes = await listPasses();
		act.message = m.plan_opened();
	}}
/>
<Sheet
	title={m.fee_waive()}
	bind:open={() => waiving !== null, (value) => !value && (waiving = null)}
>
	<form
		class="space-y-4"
		onsubmit={async (event) => {
			event.preventDefault();
			const fee = waiving;
			if (fee && (await act.run(() => waiveFee(fee.id, reason), m.urus_saved()))) {
				waiving = null;
				await load();
			}
		}}
	>
		<Field
			label={m.urus_reason()}
			placeholder={m.fee_waive_eg()}
			required
			minlength={3}
			maxlength={200}
			bind:value={reason}
		/>
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
	</form>
</Sheet>
