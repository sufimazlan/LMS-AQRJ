<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import FileText from '@lucide/svelte/icons/file-text';
	import Plus from '@lucide/svelte/icons/plus';
	import type { DocKind, DocumentRow } from '#lib/supabase/database.types.js';
	import { listDocuments } from '#lib/office/api.js';
	import { today } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import DocumentRows from '#lib/ui/office/DocumentRows.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import UnitSwitch from '#lib/ui/office/UnitSwitch.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const here = resolve('/(app)/(dilindungi)/urus/dokumen');
	const create = resolve('/(app)/(dilindungi)/urus/dokumen/baru');
	const kind = $derived<DocKind>(
		page.url.searchParams.get('jenis') === 'sebut_harga' ? 'sebut_harga' : 'invois'
	);
	const lateOnly = $derived(page.url.searchParams.get('tapis') === 'lewat');

	let docs = $state<DocumentRow[] | null>(null);
	let search = $state('');
	let failure = $state<string | null>(null);

	$effect(() => {
		docs = null;
		listDocuments(kind).then(
			(value) => {
				docs = value;
				failure = null;
			},
			(error) => (failure = problemText(error))
		);
	});

	const show = (next: DocKind) =>
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query
		goto(`${here}?jenis=${next}`, { replace: true, reset: false });

	const needle = $derived(search.trim().toLowerCase());
	const shown = $derived(
		(docs ?? []).filter(
			(doc) =>
				office.matches(doc.unit_id) &&
				(!lateOnly || (doc.status === 'baharu' && doc.due_on < today())) &&
				(needle === '' ||
					`${doc.customer_name} ${doc.customer_org} ${doc.number} ${doc.customer_phone}`
						.toLowerCase()
						.includes(needle))
		)
	);
	const owed = $derived(
		shown
			.filter((doc) => doc.kind === 'invois' && doc.status === 'baharu')
			.reduce((sum, doc) => sum + doc.total_sen - doc.paid_sen, 0)
	);

	const tabs: { id: DocKind; label: string }[] = [
		{ id: 'invois', label: m.urus_invoices() },
		{ id: 'sebut_harga', label: m.urus_quotes() }
	];
</script>

<svelte:head><title>{m.urus_docs_title()} · AQRJ</title></svelte:head>

<PageHead title={m.urus_docs_title()} />

<div class="space-y-5">
	<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
		<a
			href="{create}?jenis=invois"
			class="btn btn-primary min-h-16 px-3 text-center text-lg leading-tight"
		>
			<Plus size={24} class="shrink-0" aria-hidden="true" />{m.urus_new_invoice()}
		</a>
		<a
			href="{create}?jenis=sebut_harga"
			class="btn btn-secondary min-h-16 px-3 text-center text-lg leading-tight"
		>
			<Plus size={24} class="shrink-0" aria-hidden="true" />{m.urus_new_quote()}
		</a>
	</div>

	<div class="grid gap-3 lg:grid-cols-2">
		<div role="group" aria-label={m.urus_view()} class="flex rounded-2xl bg-sand-200 p-1">
			{#each tabs as tab (tab.id)}
				<button
					type="button"
					aria-pressed={kind === tab.id}
					onclick={() => show(tab.id)}
					class={[
						'min-h-12 flex-1 rounded-xl px-2 text-base font-semibold',
						kind === tab.id ? 'bg-white text-brand-800 shadow-sm' : 'text-ink-soft'
					]}>{tab.label}</button
				>
			{/each}
		</div>
		<UnitSwitch />
	</div>

	<div>
		<label for="search" class="sr-only">{m.urus_search()}</label>
		<input
			id="search"
			type="search"
			class="field min-h-14 text-lg"
			placeholder={m.urus_search()}
			bind:value={search}
		/>
	</div>

	{#if lateOnly}
		<Notice>
			{m.urus_late_only()}
			<a href="{here}?jenis=invois" class="font-semibold underline">{m.urus_show_all()}</a>
		</Notice>
	{/if}

	{#if kind === 'invois' && owed > 0}
		<p class="flex items-baseline justify-between rounded-2xl bg-sand-100 px-4 py-3">
			<span>{m.urus_owed()}</span>
			<strong class="text-xl tabular-nums">{formatRM(owed)}</strong>
		</p>
	{/if}

	{#if failure}
		<Notice tone="error">{failure}</Notice>
	{:else if docs === null}
		<Spinner />
	{:else if shown.length === 0}
		<EmptyState icon={FileText} text={m.urus_docs_empty()} />
	{:else}
		<DocumentRows docs={shown} />
	{/if}
</div>
