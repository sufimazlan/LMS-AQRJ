<script lang="ts">
	import BookText from '@lucide/svelte/icons/book-text';
	import type { MyEbook, PayInfo } from '#lib/supabase/database.types.js';
	import { myEbooks, orderEbook, payInfo } from '#lib/academy/mine.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import Arch from '#lib/ui/Arch.svelte';
	import Head from '#lib/ui/Head.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Field from '#lib/ui/office/Field.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	let books = $state<MyEbook[] | null>(null);
	let bank = $state<PayInfo | null>(null);
	let buying = $state<MyEbook | null>(null);
	let phone = $state('');
	let busy = $state(false);
	let failure = $state<string | null>(null);

	async function load() {
		try {
			[books, bank] = await Promise.all([myEbooks(), payInfo()]);
		} catch {
			failure = m.urus_err_offline();
		}
	}
	$effect(() => void load());

	async function buy(event: SubmitEvent) {
		event.preventDefault();
		if (!buying) return;
		busy = true;
		failure = null;
		try {
			await orderEbook(buying.id, phone.trim());
			await load();
			buying = null;
		} catch {
			failure = m.common_error_generic();
		}
		busy = false;
	}
</script>

<svelte:head><title>{m.menu_ebooks()} · AQRJ</title></svelte:head>

<Head title={m.menu_ebooks()} />
<div class="space-y-3">
	{#if failure && !buying}<Notice tone="error">{failure}</Notice>{/if}
	{#if books === null}
		{#if !failure}<Spinner />{/if}
	{:else}
		{#each books as book (book.id)}
			<article class="card space-y-3">
				<div class="flex gap-4">
					<Arch icon={BookText} tone="leaf" size="lg" />
					<div class="min-w-0 flex-1">
						<h2 class="text-xl leading-snug font-bold">{book.title}</h2>
						<p class="text-xl font-bold text-leaf-700">{formatRM(book.price_sen)}</p>
					</div>
				</div>
				{#if book.about}<p class="text-lg">{book.about}</p>{/if}
				{#if book.state === 'buka' && /^https:/.test(book.file_url)}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- an outside address, or resolved above -->
					<a
						class="btn btn-primary btn-lg w-full"
						href={book.file_url}
						target="_blank"
						rel="noopener noreferrer">{m.ebook_read()}</a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{:else if book.state === 'menunggu'}
					<Notice>{m.ebook_waiting()}</Notice>
				{:else}
					<button
						type="button"
						class="btn btn-secondary btn-lg w-full"
						onclick={() => ((failure = null), (buying = book))}>{m.ebook_buy()}</button
					>
				{/if}
			</article>
		{:else}
			<Notice>{m.ebook_none_yet()}</Notice>
		{/each}
	{/if}
</div>

<Sheet
	title={buying?.title ?? ''}
	bind:open={() => buying !== null, (value) => !value && (buying = null)}
>
	<form class="space-y-5" onsubmit={buy}>
		<p class="text-lg">{m.ebook_pay_first({ amount: formatRM(buying?.price_sen ?? 0) })}</p>
		{#if bank?.bank_account_no}
			<p class="rounded-2xl bg-sand-100 p-4 text-lg">
				{bank.bank_name}<br /><strong class="text-2xl tabular-nums select-all"
					>{bank.bank_account_no}</strong
				><br />{bank.bank_account_name}
			</p>
		{/if}
		<Field
			label={m.people_phone()}
			type="tel"
			required
			minlength={9}
			maxlength={20}
			placeholder="012-345 6789"
			autocomplete="tel"
			bind:value={phone}
		/>
		{#if failure}<Notice tone="error">{failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}
			>{m.plan_i_paid()}</button
		>
	</form>
</Sheet>
