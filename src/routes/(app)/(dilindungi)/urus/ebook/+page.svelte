<script lang="ts">
	import BookText from '@lucide/svelte/icons/book-text';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import type { EbookOrder, EbookRow } from '#lib/supabase/database.types.js';
	import { listEbookOrders, listEbooks, payEbookOrder, saveRow } from '#lib/academy/staff.js';
	import { formatRM, parseRinggit, toField } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import Arch from '#lib/ui/Arch.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import PaySheet from '#lib/ui/office/PaySheet.svelte';
	import Switch from '#lib/ui/office/Switch.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import WhatsApp from '#lib/ui/WhatsApp.svelte';

	const act = new Act();
	let books = $state<EbookRow[] | null>(null);
	let orders = $state<EbookOrder[]>([]);
	let view = $state<'pesanan' | 'buku'>('pesanan');
	let paying = $state<EbookOrder | null>(null);
	let editing = $state(false);
	let editId = $state<string | null>(null);
	const blank = { title: '', about: '', price: '', file_url: '', published: true };
	let form = $state({ ...blank });

	const waiting = $derived(orders.filter((row) => !row.paid));
	const sold = $derived(orders.filter((row) => row.paid));

	const load = () =>
		act.run(async () => {
			[books, orders] = await Promise.all([listEbooks(), listEbookOrders()]);
		});
	$effect(() => void load());

	function edit(row: EbookRow | null) {
		editId = row?.id ?? null;
		form = row ? { ...row, price: toField(row.price_sen) } : { ...blank };
		editing = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const price = parseRinggit(form.price);
		if (price === null) return void (act.failure = m.urus_amount_error());
		if (
			await act.run(async () => {
				await saveRow('ebooks', editId, {
					title: form.title.trim(),
					about: form.about.trim(),
					price_sen: price,
					file_url: form.file_url.trim(),
					published: form.published
				});
				books = await listEbooks();
				view = 'buku';
			}, m.urus_saved())
		)
			editing = false;
	}
</script>

<svelte:head><title>{m.menu_ebooks()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead title={m.menu_ebooks()} />
	<Segments
		label={m.urus_view()}
		options={[
			{ id: 'pesanan', label: m.ebook_orders(), count: waiting.length },
			{ id: 'buku', label: m.ebook_books() }
		]}
		bind:value={view}
	/>
	<Told {act} />
	{#if books === null}
		{#if !act.failure}<Spinner />{/if}
	{:else if view === 'pesanan'}
		<ul class="space-y-3">
			{#each waiting as row (row.id)}
				<li class="card space-y-3">
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="text-lg font-bold">{row.buyer}</p>
							<p class="text-ink-soft">{row.title}</p>
						</div>
						<p class="text-xl font-bold tabular-nums">{formatRM(row.price_sen)}</p>
					</div>
					<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
						<button type="button" class="btn btn-primary" onclick={() => (paying = row)}
							>{m.plan_money_in()}</button
						>
						<WhatsApp quiet phone={row.phone} />
					</div>
				</li>
			{:else}
				<li><Notice>{m.ebook_no_orders()}</Notice></li>
			{/each}
		</ul>
		{#if sold.length}
			<section>
				<h2 class="mb-2 text-xl font-bold">{m.ebook_sold({ count: sold.length })}</h2>
				<ul class="rows">
					{#each sold as row (row.id)}
						<li class="row">
							<span class="flex-1"
								><span class="block font-semibold">{row.buyer}</span><span
									class="text-sm text-ink-soft">{row.title}</span
								></span
							><span class="tabular-nums">{formatRM(row.price_sen)}</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{:else}
		<button
			type="button"
			class="btn btn-primary btn-lg w-full sm:w-auto"
			onclick={() => edit(null)}
		>
			<Plus size={24} aria-hidden="true" />{m.ebook_add()}
		</button>
		<ul class="rows">
			{#each books as row (row.id)}
				<li class="row">
					<Arch icon={BookText} tone={row.published ? 'leaf' : 'soft'} />
					<span class="min-w-0 flex-1">
						<span class="block text-lg leading-snug font-semibold">{row.title}</span>
						<span class="text-ink-soft"
							>{formatRM(row.price_sen)}{row.published ? '' : ` · ${m.prog_draft()}`}</span
						>
					</span>
					<button
						type="button"
						class="btn btn-quiet px-3"
						aria-label="{m.common_edit()}: {row.title}"
						onclick={() => edit(row)}
					>
						<Pencil size={22} aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ul>
		{#if books.length === 0}<Notice>{m.ebook_empty()}</Notice>{/if}
	{/if}
</div>

<PaySheet
	title={m.plan_money_in()}
	bind:open={() => paying !== null, (value) => !value && (paying = null)}
	detail={paying ? `${paying.buyer}, ${paying.title}` : ''}
	amount={paying?.price_sen ?? 0}
	onpay={async (method) => {
		if (!paying) return;
		await payEbookOrder(paying.id, method);
		orders = await listEbookOrders();
		act.message = m.ebook_opened();
	}}
/>

<Sheet title={editId ? m.ebook_edit() : m.ebook_add()} bind:open={editing}>
	<form class="space-y-5" onsubmit={save}>
		<Field label={m.ebook_title()} required maxlength={120} bind:value={form.title} />
		<Field label={m.ebook_about()} rows={4} maxlength={600} bind:value={form.about} />
		<Field
			label={m.ebook_price()}
			required
			inputmode="decimal"
			placeholder="15.00"
			bind:value={form.price}
		/>
		<Field
			label={m.ebook_link()}
			hint={m.ebook_link_hint()}
			type="url"
			required
			pattern="https://.*"
			placeholder="https://drive.google.com/…"
			bind:value={form.file_url}
		/>
		<Switch label={m.ebook_publish()} bind:checked={form.published} />
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
	</form>
</Sheet>
