<script lang="ts">
	import type { PayInfo } from '#lib/supabase/database.types.js';
	import { payInfo } from '#lib/academy/mine.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { formatMonth } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import BankBox from '#lib/ui/BankBox.svelte';
	import Head from '#lib/ui/Head.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import WhatsApp from '#lib/ui/WhatsApp.svelte';

	let bank = $state<PayInfo | null>(null);
	let failure = $state<string | null>(null);

	$effect(() => {
		payInfo().then(
			(info) => (bank = info),
			() => (failure = m.urus_err_offline())
		);
	});

	const fees = $derived(mine.data?.fees ?? []);
	const owing = $derived(fees.filter((fee) => !fee.waived && fee.paid_sen < fee.amount_sen));
	const owed = $derived(owing.reduce((sum, fee) => sum + fee.amount_sen - fee.paid_sen, 0));
</script>

<svelte:head><title>{m.menu_fees()} · AQRJ</title></svelte:head>

<Head
	title={m.menu_fees()}
	say={owed ? m.say_owed({ amount: formatRM(owed) }) : m.fee_you_are_clear()}
/>
<div class="space-y-5">
	{#if failure}<Notice tone="error">{failure}</Notice>{/if}
	{#if mine.data === undefined && !mine.failed}
		<Spinner />
	{:else if mine.data === null}
		{#await import('#lib/ui/JoinCode.svelte') then { default: JoinCode }}<JoinCode />{:catch}<Notice
				tone="error">{m.urus_err_offline()}</Notice
			>{/await}
	{:else if mine.data}
		{#if owed > 0}
			<section class="card space-y-4">
				<div>
					<h2 class="text-lg text-ink-soft">{m.home_owed()}</h2>
					<p class="text-4xl font-bold tabular-nums">{formatRM(owed)}</p>
				</div>
				<BankBox {bank} />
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

	{#await import('#lib/ui/Plans.svelte') then { default: Plans }}<Plans {bank} />{:catch}<Notice
			tone="error">{m.urus_err_offline()}</Notice
		>{/await}
</div>
