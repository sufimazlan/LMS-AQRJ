<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import { placeText, type Part } from '#lib/academy/progress.js';
	import { surahName } from '#lib/academy/quran.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Heard, Listening } from '#lib/recite/listener.js';
	import Notice from './Notice.svelte';

	// Recite, and the phone works out which verses it was. The person always sees the result
	// and decides, because the listener can be wrong.
	let {
		use,
		useLabel = m.hear_use()
	}: { use: (heard: Heard) => void | Promise<void>; useLabel?: string } = $props();

	type Step = 'loading' | 'ready' | 'listening' | 'checking' | 'done' | 'broken';
	let step = $state<Step>('loading');
	let share = $state(0);
	let level = $state(0);
	let seconds = $state(0);
	let parts = $state<Part[]>([]);
	let heard = $state<Heard | null>(null);
	let failure = $state<string | null>(null);
	let saving = $state(false);
	let listening: Listening | null = null;
	let tool: typeof import('#lib/recite/listener.js') | undefined;
	let gone = false;

	const canRecord = Boolean(navigator.mediaDevices?.getUserMedia);

	async function prepare() {
		step = 'loading';
		failure = null;
		try {
			tool = await import('#lib/recite/listener.js');
			await tool.prepareListener((value) => (share = value));
			step = 'ready';
		} catch (error) {
			console.error('The listener did not start', error);
			step = 'broken';
		}
	}
	$effect(() => void prepare());
	// Never leave the microphone on after the person walks away from this screen.
	$effect(() => () => {
		gone = true;
		listening?.cancel();
	});
	$effect(() => {
		if (step !== 'listening') return;
		const began = Date.now();
		const timer = setInterval(() => {
			seconds = Math.round((Date.now() - began) / 1000);
			if (tool && seconds >= tool.LONGEST_SECONDS) void finish();
		}, 250);
		return () => clearInterval(timer);
	});

	const clock = (count: number) =>
		`${Math.floor(count / 60)}:${String(count % 60).padStart(2, '0')}`;

	function start() {
		if (!tool) return;
		failure = null;
		parts = [];
		seconds = 0;
		// Straight from the tap, or an iPhone keeps the microphone shut.
		let opening: Promise<Listening>;
		try {
			opening = tool.listenLive({
				onHeard: (value) => (parts = value),
				onLevel: (value) => (level = Math.max(value, level * 0.85))
			});
		} catch {
			failure = m.hear_no_mic();
			return;
		}
		step = 'listening';
		opening.then(
			(value) => {
				if (gone) value.cancel();
				else listening = value;
			},
			(error) => {
				console.error('No microphone', error);
				failure = m.hear_no_mic();
				step = 'ready';
			}
		);
	}

	const finish = () => {
		const current = listening;
		listening = null;
		if (current) void show(current.finish(), m.hear_failed());
	};

	function pick(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!file || !tool) return;
		share = 0;
		void show(
			tool.listenToFile(file, (value) => (share = value)),
			m.hear_wrong_file()
		);
	}

	async function show(work: Promise<Heard>, problem: string) {
		step = 'checking';
		failure = null;
		try {
			const result = await work;
			if (result.parts.length === 0) {
				failure = m.hear_nothing();
				step = 'ready';
				return;
			}
			heard = result;
			step = 'done';
		} catch (error) {
			console.error('Listening failed', error);
			failure = problem;
			step = 'ready';
		}
	}

	const kinds = { wrong: m.hear_wrong, left_out: m.hear_left_out, added: m.hear_added };
</script>

<div class="space-y-4">
	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	{#if step === 'done' && heard}
		<div class="rounded-3xl bg-leaf-900 p-5 text-white" aria-live="polite">
			<p class="text-white/85">{m.hear_result()}</p>
			<p class="mt-1 text-2xl leading-snug font-bold">{placeText('quran', heard.parts)}</p>
		</div>
		{#if heard.slips.length}
			<div class="rounded-2xl bg-gold-100 px-4 py-3">
				<p class="font-bold">{m.hear_slips()}</p>
				<ul class="mt-1 list-disc pl-5">
					{#each heard.slips.slice(0, 8) as slip, index (index)}
						<li>
							{m.hear_slip({
								surah: surahName(slip.surah),
								ayah: slip.ayah,
								kind: kinds[slip.kind]()
							})}
						</li>
					{/each}
				</ul>
			</div>
		{:else}
			<p class="rounded-2xl bg-leaf-50 px-4 py-3 text-leaf-800">{m.hear_slips_none()}</p>
		{/if}
		<p class="text-ink-soft">{m.hear_limit()}</p>
		<button
			type="button"
			class="btn btn-primary min-h-16 w-full text-xl"
			disabled={saving}
			onclick={async () => {
				if (!heard) return;
				saving = true;
				await use($state.snapshot(heard) as Heard);
				saving = false;
			}}>{useLabel}</button
		>
		<button type="button" class="btn btn-quiet btn-lg w-full" onclick={() => (step = 'ready')}
			>{m.hear_retry()}</button
		>
	{:else if step === 'broken'}
		<Notice tone="error">{m.hear_failed()}</Notice>
		<button type="button" class="btn btn-secondary btn-lg w-full" onclick={prepare}
			>{m.common_retry()}</button
		>
	{:else}
		<div
			class="flex flex-col items-center rounded-[2rem] bg-brand-900 px-6 py-8 text-center text-white"
		>
			{#if step === 'loading' || step === 'checking'}
				<p class="text-xl font-bold" aria-live="polite">
					{step === 'loading'
						? m.hear_loading({ percent: Math.round(share * 100) })
						: m.hear_checking()}
				</p>
				<progress
					class="bar mt-4"
					value={step === 'checking' && share === 0 ? undefined : share}
					max="1"
					aria-label={step === 'loading' ? m.hear_title() : m.hear_checking()}
				></progress>
				{#if step === 'loading'}<p class="mt-4 text-brand-100">{m.hear_loading_hint()}</p>{/if}
			{:else}
				{#if canRecord}
					<button
						type="button"
						class={[
							'flex size-36 items-center justify-center rounded-full shadow-xl',
							step === 'listening' ? 'bg-red-700' : 'bg-leaf-700 ring-8 ring-white/15'
						]}
						style:box-shadow={step === 'listening'
							? `0 0 0 ${8 + level * 22}px rgb(255 255 255 / 0.2)`
							: undefined}
						aria-label={step === 'listening' ? m.hear_stop() : m.hear_start()}
						onclick={() => (step === 'listening' ? finish() : start())}
					>
						{#if step === 'listening'}<Square
								size={56}
								class="fill-current"
								aria-hidden="true"
							/>{:else}<Mic size={68} aria-hidden="true" />{/if}
					</button>
					<p class="mt-8 text-2xl font-bold">
						{step === 'listening' ? m.hear_stop() : m.hear_start()}
					</p>
				{/if}
				{#if step === 'listening'}
					<p class="mt-1 text-3xl font-bold tabular-nums">{clock(seconds)}</p>
					<p class="mt-3 min-h-14 text-lg text-brand-100" aria-live="polite">
						{parts.length ? placeText('quran', parts) : m.hear_place()}
					</p>
				{/if}
			{/if}
		</div>
		{#if step === 'ready'}
			<label class="btn btn-secondary btn-lg w-full cursor-pointer has-focus-visible:outline-2">
				{m.hear_file()}
				<input type="file" accept="audio/*,.opus,.ogg,.m4a" class="sr-only" onchange={pick} />
			</label>
		{/if}
		<p class="text-center text-ink-soft">{m.hear_private()}</p>
	{/if}
</div>
