<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import type { MyPlan, PayInfo } from '#lib/supabase/database.types.js';
	import { MineError, myPlan, payInfo, requestPass } from '#lib/academy/mine.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { PLANS, planIncludes, type PlanId } from '#lib/content/site.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { formatDay, formatMonth } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Head from '#lib/ui/Head.svelte';
	import JoinCode from '#lib/ui/JoinCode.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Field from '#lib/ui/office/Field.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import WhatsApp from '#lib/ui/WhatsApp.svelte';

	let bank = $state<PayInfo | null>(null);
	let plan = $state<MyPlan | null>(null);
	let wanted = $state<PlanId | null>(null);
	let reference = $state('');
	let copied = $state(false);
	let busy = $state(false);
	let failure = $state<string | null>(null);

	$effect(() => {
		void Promise.all([payInfo(), myPlan()]).then(
			([info, now]) => ([bank, plan] = [info, now]),
			() => (failure = m.urus_err_offline())
		);
	});

	const fees = $derived(mine.data?.fees ?? []);
	const owing = $derived(fees.filter((fee) => !fee.waived && fee.paid_sen < fee.amount_sen));
	const owed = $derived(owing.reduce((sum, fee) => sum + fee.amount_sen - fee.paid_sen, 0));

	async function ask(event: SubmitEvent) {
		event.preventDefault();
		if (!wanted) return;
		busy = true;
		failure = null;
		try {
			await requestPass(wanted, reference.trim());
			plan = await myPlan();
			wanted = null;
		} catch (error) {
			failure =
				error instanceof MineError && error.code === '54000'
					? m.plan_waiting()
					: m.common_error_generic();
		}
		busy = false;
	}
</script>

<svelte:head><title>{m.menu_fees()} · AQRJ</title></svelte:head>

{#snippet bankBox()}
	{#if bank?.bank_account_no}
		<div class="rounded-2xl bg-sand-100 p-4">
			<p class="text-lg font-semibold">{bank.bank_name}</p>
			<p class="text-2xl font-bold tracking-wide tabular-nums select-all">{bank.bank_account_no}</p>
			<p class="text-ink-soft">{bank.bank_account_name}</p>
			<button
				type="button"
				class="btn btn-secondary mt-3 w-full"
				onclick={async () => {
					try {
						await navigator.clipboard.writeText(bank!.bank_account_no);
						copied = true;
					} catch {
						copied = false;
					}
				}}><Copy size={22} aria-hidden="true" />{copied ? m.common_copied() : m.pay_copy()}</button
			>
		</div>
	{/if}
{/snippet}

<Head
	title={m.menu_fees()}
	say={owed ? m.say_owed({ amount: formatRM(owed) }) : m.fee_you_are_clear()}
/>
<div class="space-y-5">
	{#if failure && !wanted}<Notice tone="error">{failure}</Notice>{/if}
	{#if mine.data === undefined && !mine.failed}
		<Spinner />
	{:else if mine.data === null}
		<JoinCode />
	{:else if mine.data}
		{#if owed > 0}
			<section class="card space-y-4">
				<div>
					<h2 class="text-lg text-ink-soft">{m.home_owed()}</h2>
					<p class="text-4xl font-bold tabular-nums">{formatRM(owed)}</p>
				</div>
				{@render bankBox()}
				{#if bank?.phone}
					<p class="text-lg">{m.pay_then_send()}</p>
					<WhatsApp
						phone={bank.phone}
						label={m.pay_send_receipt()}
						text={m.wa_receipt(
							{
								name: mine.data.name,
								month: owing.map((fee) => formatMonth(fee.month, 'ms')).join(', '),
								amount: formatRM(owed)
							},
							{ locale: 'ms' }
						)}
					/>
				{/if}
			</section>
		{:else}
			<Notice tone="success">{m.fee_you_are_clear()}</Notice>
		{/if}
		{#if fees.length}
			<ul class="rows">
				{#each fees as fee (fee.id)}
					<li class="row">
						<span class="min-w-0 flex-1"
							><span class="block text-lg font-semibold">{formatMonth(fee.month, getLocale())}</span
							><span class="text-ink-soft">{fee.class}</span></span
						>
						<span class="text-right"
							><span class="block text-lg font-semibold tabular-nums"
								>{formatRM(fee.amount_sen)}</span
							>
							<span
								class={[
									'tag',
									fee.waived ? '' : fee.paid_sen >= fee.amount_sen ? 'tag-good' : 'tag-bad'
								]}
								>{fee.waived
									? m.fee_waived()
									: fee.paid_sen >= fee.amount_sen
										? m.urus_doc_paid()
										: m.urus_doc_unpaid()}</span
							></span
						>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}

	{#if plan}
		<section class="space-y-3">
			<h2 class="text-2xl font-bold">{m.plan_title()}</h2>
			<p class="text-lg text-ink-soft">{m.plan_lead()}</p>
			{#each PLANS as item (item.id)}
				<div class={['card', plan.plan === item.id && 'ring-3 ring-leaf-700']}>
					<div class="flex items-baseline justify-between gap-3">
						<h3 class="text-xl font-bold">{item.name}</h3>
						<p class="text-xl font-bold">
							{item.priceRm ? m.plan_month({ price: item.priceRm }) : m.common_free()}
						</p>
					</div>
					<p class="mt-1">{item.summary}</p>
					{#if plan.plan === item.id}
						<p class="mt-3">
							<span class="tag tag-good text-base"
								>{plan.ends_on
									? m.plan_until({ day: formatDay(plan.ends_on, getLocale(), 'short') })
									: m.plan_yours()}</span
							>
						</p>
					{:else if plan.waiting === item.id}
						<p class="mt-3"><span class="tag tag-new text-base">{m.plan_checking()}</span></p>
					{:else if !planIncludes(plan.plan, item.id) && !plan.waiting}
						<button
							type="button"
							class="btn btn-secondary btn-lg mt-3 w-full"
							onclick={() => (
								(failure = null),
								(reference = learners.active?.display_name ?? ''),
								(wanted = item.id)
							)}>{m.plan_choose({ plan: item.name })}</button
						>
					{/if}
				</div>
			{/each}
		</section>
	{/if}
</div>

<Sheet
	title={m.plan_choose({ plan: PLANS.find((item) => item.id === wanted)?.name ?? '' })}
	bind:open={() => wanted !== null, (value) => !value && (wanted = null)}
>
	<form class="space-y-5" onsubmit={ask}>
		<ol class="list-decimal space-y-1 pl-6 text-lg">
			<li>
				{m.plan_step_pay({
					amount: formatRM((PLANS.find((item) => item.id === wanted)?.priceRm ?? 0) * 100)
				})}
			</li>
			<li>{m.plan_step_ref()}</li>
			<li>{m.plan_step_wait()}</li>
		</ol>
		{@render bankBox()}
		<Field
			label={m.plan_reference()}
			hint={m.plan_reference_hint()}
			required
			maxlength={60}
			bind:value={reference}
		/>
		{#if failure}<Notice tone="error">{failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}
			>{m.plan_i_paid()}</button
		>
	</form>
</Sheet>
