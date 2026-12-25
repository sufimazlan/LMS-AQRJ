<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import type { MyProgress } from '#lib/supabase/database.types.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { MineError, myProgress, savePractice } from '#lib/academy/mine.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Heard } from '#lib/recite/listener.js';
	import Head from '#lib/ui/Head.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	let data = $state<MyProgress | null | undefined>();
	let failure = $state<string | null>(null);
	let practising = $state(false);
	let fromMemory = $state(false);
	let saved = $state(false);

	const learnerId = $derived(learners.active?.id);
	const attendance = $derived(mine.data?.attendance ?? []);
	const came = $derived(
		attendance.filter((row) => row.status === 'hadir' || row.status === 'lewat').length
	);

	async function load(id: string) {
		try {
			const found = await myProgress(id);
			if (id === learnerId) data = found;
		} catch {
			failure = m.urus_err_offline();
		}
	}
	$effect(() => {
		// Read here too, so that entering the code on this screen shows the progress at once.
		void mine.data;
		if (learnerId) void load(learnerId);
	});

	async function keep(heard: Heard) {
		if (!learnerId) return;
		failure = null;
		try {
			await savePractice(learnerId, {
				key: crypto.randomUUID(),
				kind: fromMemory ? 'hafazan' : 'quran',
				parts: heard.parts,
				slips: Math.min(999, heard.slips.length),
				seconds: heard.seconds,
				heard: true
			});
			saved = true;
			await load(learnerId);
		} catch (error) {
			failure =
				error instanceof MineError && error.code === '54000'
					? m.mine_practise_full()
					: m.common_error_generic();
		}
		practising = false;
	}
</script>

<svelte:head><title>{m.mine_progress()} · AQRJ</title></svelte:head>

<Head title={m.mine_progress()} say={m.mine_progress_say()} />

<div class="space-y-5">
	{#if saved}<Notice tone="success">{m.mine_practise_saved()}</Notice>{/if}
	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	{#if data === undefined}
		{#if !failure}<Spinner />{/if}
	{:else if data === null}
		<Notice>{m.mine_not_linked()}</Notice>
		{#await import('#lib/ui/JoinCode.svelte') then { default: JoinCode }}<JoinCode />{:catch}<Notice
				tone="error">{m.urus_err_offline()}</Notice
			>{/await}
	{:else}
		{#await import('#lib/ui/Progress.svelte') then { default: Progress }}<Progress
				rows={data.rows}
			/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}

		<section class="card space-y-4">
			<h2 class="text-xl font-bold">{m.mine_practise()}</h2>
			<p class="text-lg text-ink-soft">{m.mine_practise_hint()}</p>
			<button
				type="button"
				class="btn btn-primary min-h-16 w-full text-xl"
				onclick={() => {
					saved = false;
					practising = true;
				}}
			>
				<Mic size={28} aria-hidden="true" />{m.mine_practise_go()}
			</button>
		</section>

		{#if attendance.length}
			<section class="card">
				<h2 class="text-xl font-bold">{m.class_attendance()}</h2>
				<p class="mt-1 text-lg">{m.people_came({ count: came, total: attendance.length })}</p>
				<progress class="bar mt-3" value={came} max={attendance.length}></progress>
			</section>
		{/if}

		<section class="card text-center">
			<h2 class="text-xl font-bold">{m.card_title()}</h2>
			<p class="mt-1 mb-4 text-lg text-ink-soft">{m.card_hint()}</p>
			{#await import('#lib/ui/QrCode.svelte') then { default: QrCode }}<QrCode
					code={data.card_code}
					name={data.name}
				/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
			<p class="mt-3 text-xl font-bold">{data.name}</p>
		</section>
	{/if}
</div>

<Sheet title={m.mine_practise()} bind:open={practising}>
	<label class="mb-4 flex items-center gap-3 rounded-2xl bg-sand-100 p-4 text-lg">
		<input type="checkbox" class="size-7 shrink-0 accent-brand-700" bind:checked={fromMemory} />
		{m.mine_practise_mem()}
	</label>
	{#await import('#lib/ui/Listen.svelte') then { default: Listen }}<Listen
			use={keep}
			useLabel={m.mine_practise_save()}
		/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
</Sheet>
