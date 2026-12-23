<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import type { AuditRow, TransactionRow } from '#lib/supabase/database.types.js';
	import {
		getTransaction,
		listChanges,
		openReceipt,
		reviewTransactions,
		staffNames,
		voidTransaction
	} from '#lib/office/api.js';
	import { categoryLabel, directionLabel, methodLabel, unitLabel } from '#lib/office/catalog.js';
	import { formatDay, formatTime, today } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Notice from '#lib/ui/Notice.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import Spinner from '#lib/ui/Spinner.svelte';

	const base = '/(app)/(dilindungi)/urus';
	const id = $derived(page.url.searchParams.get('id') ?? '');
	const fresh = $derived(page.url.searchParams.has('baru'));

	let row = $state<TransactionRow | null>(null);
	let names = $state(new Map<string, string>());
	let photo = $state<string | null>(null);
	let changes = $state<AuditRow[]>([]);
	let failure = $state<string | null>(null);
	let asking = $state(false);
	let reason = $state('');
	let busy = $state(false);

	async function load() {
		try {
			row = await getTransaction(id);
			names = await staffNames(
				[row.created_by, row.reviewed_by, row.voided_by].filter((value) => value !== null)
			).catch(() => names);
			if (office.isSuper) changes = await listChanges(id).catch(() => []);
			failure = null;
		} catch (error) {
			failure = problemText(error);
		}
	}

	$effect(() => {
		void id;
		void load();
	});

	$effect(() => {
		const path = row?.receipt_path;
		if (!path) return;
		let url: string | null = null;
		openReceipt(path).then(
			(value) => (photo = url = value),
			() => {}
		);
		return () => {
			if (url) URL.revokeObjectURL(url);
			photo = null;
		};
	});

	async function act(work: () => Promise<unknown>) {
		busy = true;
		try {
			await work();
			asking = false;
			await load();
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}

	const person = (who: string | null) => (who && names.get(who)) || m.urus_staff_fallback();
	const editable = $derived(
		row !== null && !row.voided_at && (row.reviewed_at === null || office.isSuper)
	);
	const facts = $derived<[string, string][]>(
		row
			? (
					[
						[m.urus_business(), unitLabel(row.unit_id)],
						[m.urus_category(), categoryLabel(row.category)],
						[m.urus_method(), methodLabel(row.method)],
						[m.urus_date(), formatDay(row.occurred_on, getLocale(), 'full')],
						[row.direction === 'masuk' ? m.urus_from() : m.urus_to(), row.party],
						[m.urus_ref(), row.ref_no],
						[m.urus_note(), row.note],
						[
							m.urus_recorded_by(),
							`${person(row.created_by)}, ${formatDay(today(new Date(row.created_at)), getLocale(), 'short')} ${formatTime(row.created_at, getLocale())}`
						],
						[m.urus_checked_by(), row.reviewed_at ? person(row.reviewed_by) : '']
					] as [string, string][]
				).filter(([, value]) => value !== '')
			: []
	);
</script>

<svelte:head><title>{m.urus_entry_title()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-5">
	<PageHead title={m.urus_entry_title()} back={resolve(`${base}/transaksi`)} />

	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	{#if row}
		{#if fresh && !row.voided_at}
			<div
				class="flex items-center gap-3 rounded-2xl bg-brand-100 px-4 py-4 text-brand-900"
				role="status"
			>
				<CircleCheck size={36} class="shrink-0" aria-hidden="true" />
				<p class="text-xl font-bold">{m.urus_saved()}</p>
			</div>
		{/if}
		{#if row.voided_at}
			<Notice tone="error" title={m.urus_voided()}>
				{row.void_reason} ({person(row.voided_by)})
			</Notice>
		{/if}

		<section class="card">
			<p class="text-lg text-ink-soft">{directionLabel(row.direction)}</p>
			<p
				class={[
					'text-4xl font-bold tabular-nums',
					row.voided_at
						? 'text-ink-soft line-through'
						: row.direction === 'masuk'
							? 'text-masuk'
							: 'text-keluar-ink'
				]}
			>
				{formatRM(row.amount_sen)}
			</p>
			<dl class="mt-4 divide-y divide-sand-200 border-t border-sand-200">
				{#each facts as [name, value] (name)}
					<div class="py-3 sm:flex sm:justify-between sm:gap-4">
						<dt class="text-ink-soft">{name}</dt>
						<dd class="font-semibold whitespace-pre-line sm:text-right">{value}</dd>
					</div>
				{/each}
			</dl>
			{#if row.document_id}
				<a
					href="{resolve(`${base}/dokumen/butiran`)}?id={row.document_id}"
					class="btn btn-secondary btn-lg mt-3 w-full">{m.urus_open_invoice()}</a
				>
			{/if}
		</section>

		{#if row.receipt_path}
			<section class="card" aria-labelledby="photo-title">
				<h2 id="photo-title" class="mb-3 text-lg font-bold">{m.urus_receipt_photo()}</h2>
				{#if photo}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a file in memory -->
					<a href={photo} target="_blank" rel="noopener">
						<img src={photo} alt={m.urus_receipt_photo()} class="mx-auto max-h-[70vh] rounded-xl" />
					</a>
				{:else}
					<Spinner />
				{/if}
			</section>
		{/if}

		{#if asking}
			<section class="card space-y-4 border-red-300">
				<h2 class="text-lg font-bold">{m.urus_void_ask()}</h2>
				<div>
					<label for="reason" class="label">{m.urus_reason()}</label>
					<input id="reason" class="field min-h-14 text-lg" maxlength="300" bind:value={reason} />
				</div>
				<div class="grid gap-2 sm:grid-cols-2">
					<button
						type="button"
						class="btn btn-danger btn-lg"
						disabled={busy || reason.trim().length < 3}
						onclick={() => act(() => voidTransaction(id, reason))}>{m.urus_void_yes()}</button
					>
					<button type="button" class="btn btn-quiet btn-lg" onclick={() => (asking = false)}>
						{m.urus_void_no()}
					</button>
				</div>
			</section>
		{:else}
			<div class="grid gap-3 sm:grid-cols-2">
				{#if fresh}
					<a
						href="{resolve(`${base}/transaksi/baru`)}?arah={row.direction}"
						class="btn btn-primary btn-lg">{m.urus_add_another()}</a
					>
					<a href={resolve(base)} class="btn btn-secondary btn-lg">{m.urus_done()}</a>
				{/if}
				{#if office.isSuper && !row.voided_at}
					<button
						type="button"
						class={['btn btn-lg', row.reviewed_at ? 'btn-quiet' : 'btn-primary']}
						disabled={busy}
						onclick={() => act(() => reviewTransactions([id], !row!.reviewed_at))}
					>
						<CircleCheck size={22} aria-hidden="true" />
						{row.reviewed_at ? m.urus_uncheck() : m.urus_check()}
					</button>
				{/if}
				{#if editable}
					<a href="{resolve(`${base}/transaksi/ubah`)}?id={id}" class="btn btn-secondary btn-lg">
						{m.urus_edit()}
					</a>
					<button type="button" class="btn btn-danger btn-lg" onclick={() => (asking = true)}>
						{m.urus_void()}
					</button>
				{/if}
			</div>
			{#if !editable && !row.voided_at}<p class="hint">{m.urus_locked()}</p>{/if}
		{/if}

		{#if changes.length > 1}
			<details class="card">
				<summary class="cursor-pointer text-lg font-semibold">{m.urus_history()}</summary>
				<ul class="mt-3 space-y-3 text-base">
					{#each changes as change (change.id)}
						<li>
							<span class="text-ink-soft">
								{formatDay(today(new Date(change.at)), getLocale(), 'short')}
								{formatTime(change.at, getLocale())}
							</span>
							{#if change.action === 'cipta'}
								{m.urus_history_made()}
							{:else}
								{#each Object.entries(change.changes) as [column, [before, after]] (column)}
									<span class="block break-words">{column}: {before ?? '-'} → {after ?? '-'}</span>
								{/each}
							{/if}
						</li>
					{/each}
				</ul>
			</details>
		{/if}
	{:else if !failure}
		<Spinner />
	{/if}
</div>
