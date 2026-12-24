<script lang="ts">
	import { methodLabel } from '#lib/office/catalog.js';
	import { formatRM, parseRinggit, toField } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import { problemText } from './problem.js';

	// "Money received" for a fee, a programme, an e-book or a plan. `partly` allows less than all.
	let {
		open = $bindable(false),
		title,
		detail,
		amount,
		partly = false,
		onpay
	}: {
		open?: boolean;
		title: string;
		detail: string;
		amount: number;
		partly?: boolean;
		onpay: (method: string, amountSen: number) => Promise<void>;
	} = $props();

	let method = $state<string | null>('duitnow');
	let typed = $state('');
	let failure = $state<string | null>(null);
	let busy = $state(false);

	$effect(() => {
		if (open) {
			typed = toField(amount);
			failure = null;
		}
	});

	async function pay(event: SubmitEvent) {
		event.preventDefault();
		const sen = partly ? parseRinggit(typed) : amount;
		if (sen === null || sen > amount) {
			failure =
				sen === null ? m.urus_amount_error() : m.urus_pay_too_much({ balance: formatRM(amount) });
			return;
		}
		busy = true;
		failure = null;
		try {
			await onpay(method ?? 'tunai', sen);
			open = false;
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}
</script>

<Sheet {title} bind:open>
	<form class="space-y-5" onsubmit={pay}>
		<div class="rounded-2xl bg-leaf-50 px-5 py-4">
			<p class="text-ink-soft">{detail}</p>
			<p class="text-3xl font-bold text-leaf-800 tabular-nums">{formatRM(amount)}</p>
		</div>
		{#if partly}
			<div>
				<label for="pay-amount" class="label">{m.fee_amount_received()}</label>
				<input
					id="pay-amount"
					class="field min-h-14 text-xl font-semibold tabular-nums"
					inputmode="decimal"
					bind:value={typed}
				/>
			</div>
		{/if}
		<Choice
			legend={m.urus_method()}
			options={['duitnow', 'tunai', 'pindahan', 'fpx'].map((id) => ({
				id,
				label: methodLabel(id)
			}))}
			bind:value={method}
		/>
		{#if failure}<Notice tone="error">{failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}>
			{busy ? m.urus_saving() : m.urus_pay_save()}
		</button>
	</form>
</Sheet>
