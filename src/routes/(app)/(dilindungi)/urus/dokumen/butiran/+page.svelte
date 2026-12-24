<script lang="ts">
	import { goto } from '$app/navigation';
	import { asset, resolve } from '$app/paths';
	import { page } from '$app/state';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Download from '@lucide/svelte/icons/download';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Share2 from '@lucide/svelte/icons/share-2';
	import type { DocumentRow, TransactionRow } from '#lib/supabase/database.types.js';
	import {
		cancelDocument,
		findInvoiceOf,
		getDocument,
		listPayments,
		payInvoice,
		quoteToInvoice
	} from '#lib/office/api.js';
	import { kindLabel, METHODS, methodLabel, unitLabel } from '#lib/office/catalog.js';
	import { addDays, formatClock, formatDay, today } from '#lib/office/dates.js';
	import { canShareFile, download, shareFile, whatsappNumber } from '#lib/office/files.js';
	import { formatRM, parseRinggit, toField } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { lineTotal } from '#lib/office/pricing.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { docState } from '#lib/ui/office/DocumentRows.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import TransactionRows from '#lib/ui/office/TransactionRows.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const base = '/(app)/(dilindungi)/urus';
	const id = $derived(page.url.searchParams.get('id') ?? '');
	const fresh = $derived(page.url.searchParams.has('baru'));

	let doc = $state<DocumentRow | null>(null);
	let payments = $state<TransactionRow[]>([]);
	let invoice = $state<DocumentRow | null>(null);
	let file = $state<File | null>(null);
	let failure = $state<string | null>(null);
	let busy = $state(false);
	let panel = $state<'pay' | 'cancel' | null>(null);

	let amount = $state('');
	let method = $state<string | null>('tunai');
	let paidOn = $state(today());
	let payKey = crypto.randomUUID();
	let reason = $state('');

	async function load() {
		try {
			const next = await getDocument(id);
			payments = next.kind === 'invois' ? await listPayments(id) : [];
			invoice = next.kind === 'sebut_harga' ? await findInvoiceOf(id) : null;
			doc = next;
			failure = null;
		} catch (error) {
			failure = problemText(error);
		}
	}

	$effect(() => {
		void id;
		doc = null;
		panel = null;
		void load();
	});

	// Made ahead of time: phones only open the share sheet straight after a tap.
	$effect(() => {
		const unit = doc && office.unit(doc.unit_id);
		if (!doc || !unit) return;
		const current = doc;
		file = null;
		void (async () => {
			const { makePdf, pdfName } = await import('#lib/office/pdf.js');
			const { pngFrom } = await import('#lib/office/image.js');
			const logo =
				current.unit_id === 'aqrj'
					? await pngFrom(asset('/icons/logo.webp')).catch(() => null)
					: null;
			const bytes = await makePdf(
				$state.snapshot(current) as DocumentRow,
				$state.snapshot(unit),
				logo
			);
			if (doc === current) file = new File([bytes], pdfName(current), { type: 'application/pdf' });
		})().catch((error) => {
			console.error('PDF failed', error);
			failure = m.urus_pdf_failed();
		});
	});

	const balance = $derived(doc ? doc.total_sen - doc.paid_sen : 0);
	const label = $derived(doc ? docState(doc) : null);
	const missingBank = $derived(
		doc?.kind === 'invois' && doc.status === 'baharu' && !office.unit(doc.unit_id)?.bank_account_no
	);
	const chat = $derived.by(() => {
		if (!doc) return null;
		const number = whatsappNumber(doc.customer_phone);
		if (!number) return null;
		const words =
			doc.kind === 'invois'
				? `Assalamualaikum ${doc.customer_name}. Ini invois ${doc.number} berjumlah ${formatRM(doc.total_sen)}. Terima kasih.`
				: `Assalamualaikum ${doc.customer_name}. Ini sebut harga ${doc.number} berjumlah ${formatRM(doc.total_sen)}. Terima kasih.`;
		return `https://wa.me/${number}?text=${encodeURIComponent(words)}`;
	});

	async function act(work: () => Promise<unknown>) {
		busy = true;
		try {
			await work();
			panel = null;
			await load();
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}

	function openPay() {
		amount = toField(balance);
		paidOn = today();
		payKey = crypto.randomUUID();
		panel = 'pay';
	}

	const paySen = $derived(parseRinggit(amount));
	const payOk = $derived(paySen !== null && paySen <= balance && method !== null);

	async function makeInvoice() {
		busy = true;
		try {
			const made = await quoteToInvoice(id, addDays(today(), 14));
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query
			await goto(`${resolve(`${base}/dokumen/butiran`)}?id=${made.id}&baru=1`);
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}
</script>

<svelte:head><title>{doc?.number ?? m.urus_docs_title()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead
		title={doc ? `${kindLabel(doc.kind)} ${doc.number}` : m.urus_docs_title()}
		back="{resolve(`${base}/dokumen`)}?jenis={doc?.kind ?? 'invois'}"
	/>

	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	{#if doc && label}
		{#if fresh}
			<div
				class="flex items-center gap-3 rounded-2xl bg-brand-100 px-4 py-4 text-brand-900"
				role="status"
			>
				<CircleCheck size={36} class="shrink-0" aria-hidden="true" />
				<p class="text-xl font-bold">{m.urus_doc_saved({ number: doc.number })}</p>
			</div>
		{/if}

		{#if doc.status !== 'batal'}
			<div class="grid gap-3 sm:grid-cols-2">
				{#if file && canShareFile(file)}
					<button
						type="button"
						class="btn btn-primary min-h-16 text-xl"
						onclick={() => file && doc && shareFile(file, doc.number)}
					>
						<Share2 size={24} aria-hidden="true" />{m.urus_share_pdf()}
					</button>
				{/if}
				<button
					type="button"
					class={[
						'btn btn-lg',
						file && canShareFile(file) ? 'btn-secondary' : 'btn-primary min-h-16'
					]}
					disabled={!file}
					onclick={() => file && download(file, file.name)}
				>
					<Download size={24} aria-hidden="true" />{file
						? m.urus_download_pdf()
						: m.urus_pdf_making()}
				</button>
				{#if chat}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- WhatsApp -->
					<a href={chat} target="_blank" rel="noopener" class="btn btn-secondary btn-lg">
						<MessageCircle size={24} aria-hidden="true" />{m.urus_open_whatsapp()}
					</a>
				{/if}
			</div>
		{/if}

		{#if missingBank}
			<Notice>
				{m.urus_no_bank()}
				{#if office.isSuper}
					<a href={resolve(`${base}/perniagaan`)} class="font-semibold underline">
						{m.urus_business_settings()}
					</a>
				{/if}
			</Notice>
		{/if}

		<section class="card">
			<div class="flex items-start justify-between gap-3">
				<div>
					<p class="text-ink-soft">{unitLabel(doc.unit_id)}</p>
					<h2 class="text-xl font-bold">{doc.customer_name}</h2>
					{#each [doc.customer_org, doc.customer_phone, doc.customer_email, doc.customer_address].filter(Boolean) as line (line)}
						<p class="text-ink-soft">{line}</p>
					{/each}
				</div>
				<span class={['rounded-full px-3 py-1 text-base font-semibold', label.tone]}
					>{label.label}</span
				>
			</div>

			{#if doc.service_on}
				<p class="mt-4 rounded-xl bg-sand-100 px-4 py-3">
					<strong>{formatDay(doc.service_on, getLocale(), 'full')}</strong>
					{#if doc.service_from}
						<br />{formatClock(doc.service_from, getLocale())}{doc.service_to
							? ` - ${formatClock(doc.service_to, getLocale())}`
							: ''}
					{/if}
					{#if doc.service_place}<br />{doc.service_place}{/if}
				</p>
			{/if}

			<ul class="mt-4 divide-y divide-sand-200 border-y border-sand-200">
				{#each doc.items as item, index (index)}
					<li class="flex justify-between gap-4 py-3">
						<span>
							{item.d}
							{#if item.q !== 1}
								<span class="block text-ink-soft tabular-nums">{item.q} × {formatRM(item.u)}</span>
							{/if}
						</span>
						<span class="font-semibold tabular-nums">{formatRM(lineTotal(item))}</span>
					</li>
				{/each}
			</ul>

			<dl class="mt-3 space-y-1 text-right tabular-nums">
				{#if doc.discount_sen > 0}
					<div class="flex justify-between">
						<dt>{m.urus_discount()}</dt>
						<dd>−{formatRM(doc.discount_sen)}</dd>
					</div>
				{/if}
				<div class="flex items-baseline justify-between">
					<dt class="text-lg font-bold">{m.urus_total()}</dt>
					<dd class="text-3xl font-bold">{formatRM(doc.total_sen)}</dd>
				</div>
				{#if doc.kind === 'invois' && doc.paid_sen > 0 && balance > 0}
					<div class="flex justify-between">
						<dt>{m.urus_balance()}</dt>
						<dd class="font-bold">{formatRM(balance)}</dd>
					</div>
				{/if}
			</dl>
			<p class="mt-3 text-ink-soft">
				{doc.kind === 'invois' ? m.urus_due() : m.urus_valid_until()}: {formatDay(
					doc.due_on,
					getLocale()
				)}
			</p>
			{#if doc.note}<p class="mt-2 whitespace-pre-line">{doc.note}</p>{/if}
			{#if doc.cancel_reason}<p class="mt-2 text-red-800">{doc.cancel_reason}</p>{/if}
		</section>

		{#if panel === 'pay'}
			<section class="card space-y-5 border-brand-300">
				<h2 class="text-xl font-bold">{m.urus_pay_title()}</h2>
				<div>
					<label for="pay" class="label">{m.urus_amount()} (RM)</label>
					<input
						id="pay"
						class="field min-h-16 text-2xl font-bold"
						inputmode="decimal"
						bind:value={amount}
					/>
					{#if paySen !== null && paySen > balance}
						<p class="error-text">{m.urus_pay_too_much({ balance: formatRM(balance) })}</p>
					{/if}
				</div>
				<Choice
					legend={m.urus_method()}
					options={METHODS.map((value) => ({ id: value, label: methodLabel(value) }))}
					columns={3}
					bind:value={method}
				/>
				<div>
					<label for="paid-on" class="label">{m.urus_date()}</label>
					<input
						id="paid-on"
						type="date"
						class="field min-h-14 text-lg"
						max={today()}
						bind:value={paidOn}
					/>
				</div>
				<div class="grid gap-2 sm:grid-cols-2">
					<button
						type="button"
						class="btn btn-primary btn-lg"
						disabled={busy || !payOk}
						onclick={() => act(() => payInvoice(id, paySen!, method!, paidOn, payKey))}
					>
						{busy ? m.urus_saving() : m.urus_pay_save()}
					</button>
					<button type="button" class="btn btn-quiet btn-lg" onclick={() => (panel = null)}>
						{m.urus_void_no()}
					</button>
				</div>
			</section>
		{:else if panel === 'cancel'}
			<section class="card space-y-4 border-red-300">
				<h2 class="text-xl font-bold">{m.urus_cancel_ask()}</h2>
				<div>
					<label for="reason" class="label">{m.urus_reason()}</label>
					<input id="reason" class="field min-h-14 text-lg" maxlength="300" bind:value={reason} />
				</div>
				<div class="grid gap-2 sm:grid-cols-2">
					<button
						type="button"
						class="btn btn-danger btn-lg"
						disabled={busy || reason.trim().length < 3}
						onclick={() => act(() => cancelDocument(id, reason))}>{m.urus_cancel_yes()}</button
					>
					<button type="button" class="btn btn-quiet btn-lg" onclick={() => (panel = null)}>
						{m.urus_void_no()}
					</button>
				</div>
			</section>
		{:else}
			<div class="grid gap-3 sm:grid-cols-2">
				{#if doc.kind === 'invois' && doc.status === 'baharu'}
					<button type="button" class="btn btn-primary btn-lg" onclick={openPay}>
						<CircleCheck size={24} aria-hidden="true" />{m.urus_pay_title()}
					</button>
				{/if}
				{#if doc.kind === 'sebut_harga' && doc.status !== 'batal'}
					{#if invoice}
						<a
							href="{resolve(`${base}/dokumen/butiran`)}?id={invoice.id}"
							class="btn btn-primary btn-lg"
						>
							{m.urus_open_invoice()}
							{invoice.number}
						</a>
					{:else}
						<button
							type="button"
							class="btn btn-primary btn-lg"
							disabled={busy}
							onclick={makeInvoice}
						>
							{m.urus_make_invoice()}
						</button>
					{/if}
				{/if}
				{#if doc.status === 'baharu' && doc.paid_sen === 0}
					<a href="{resolve(`${base}/dokumen/baru`)}?id={id}" class="btn btn-secondary btn-lg">
						{m.urus_edit()}
					</a>
				{/if}
				{#if doc.status !== 'batal' && doc.paid_sen === 0}
					<button type="button" class="btn btn-danger btn-lg" onclick={() => (panel = 'cancel')}>
						{m.urus_cancel_doc()}
					</button>
				{/if}
			</div>
		{/if}

		{#if payments.length > 0}
			<section aria-labelledby="payments-title">
				<h2 id="payments-title" class="mb-2 text-xl font-bold">{m.urus_payments()}</h2>
				<TransactionRows rows={payments} showDay />
			</section>
		{/if}
	{:else if !failure}
		<Spinner />
	{/if}
</div>
