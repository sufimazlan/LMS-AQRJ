<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import { m } from '#lib/paraglide/messages.js';
	import type { PayInfo } from '#lib/supabase/database.types.js';

	// Where to send the money.
	let { bank }: { bank: PayInfo | null } = $props();
	let copied = $state(false);
</script>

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
