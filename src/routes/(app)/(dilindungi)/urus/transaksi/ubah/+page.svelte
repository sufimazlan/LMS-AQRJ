<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { TransactionRow } from '#lib/supabase/database.types.js';
	import { getTransaction, updateTransaction, type EntryValues } from '#lib/office/api.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import TransactionForm from '#lib/ui/office/TransactionForm.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const id = page.url.searchParams.get('id') ?? '';
	const detail = `${resolve('/(app)/(dilindungi)/urus/transaksi/butiran')}?id=${id}`;
	let row = $state<TransactionRow | null>(null);
	let failure = $state<string | null>(null);

	$effect(() => {
		getTransaction(id).then(
			(value) => (row = value),
			(error) => (failure = problemText(error))
		);
	});

	async function save(values: EntryValues) {
		await updateTransaction(id, values);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
		await goto(detail, { replace: true });
	}
</script>

<svelte:head><title>{m.urus_edit()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl">
	<PageHead title={m.urus_edit()} back={detail} />
	{#if row}
		<TransactionForm
			start={{ ...row, source: row.source === 'imbas' ? 'imbas' : 'taip' }}
			editing
			locked={row.document_id !== null}
			onsave={save}
		/>
	{:else if failure}
		<Notice tone="error">{failure}</Notice>
	{:else}
		<Spinner />
	{/if}
</div>
