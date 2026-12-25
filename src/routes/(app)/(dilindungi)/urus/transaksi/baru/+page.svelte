<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { recordTransaction, type EntryValues } from '#lib/office/api.js';
	import { m } from '#lib/paraglide/messages.js';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import TransactionForm from '#lib/ui/office/TransactionForm.svelte';

	const direction = page.url.searchParams.get('arah') === 'keluar' ? 'keluar' : 'masuk';
	const title = direction === 'masuk' ? m.urus_money_in() : m.urus_money_out();

	async function save(values: EntryValues) {
		const row = await recordTransaction(values);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query
		await goto(`${resolve('/(app)/(dilindungi)/urus/transaksi/butiran')}?id=${row.id}&baru=1`, {
			replace: true
		});
	}
</script>

<svelte:head><title>{title} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl">
	<PageHead {title} back={resolve('/(app)/(dilindungi)/urus')} />
	<TransactionForm start={{ direction }} onsave={save} />
</div>
