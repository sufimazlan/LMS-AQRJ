<script lang="ts">
	import Mic from '@lucide/svelte/icons/mic';
	import Square from '@lucide/svelte/icons/square';
	import type { TasmikRow } from '#lib/supabase/database.types.js';
	import { recordingType, uploadRecording } from '#lib/academy/audio.js';
	import { hasRecordingConsent, MineError, myTasmik, submitTasmik } from '#lib/academy/mine.js';
	import { auth } from '#lib/auth/session.svelte.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Head from '#lib/ui/Head.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Field from '#lib/ui/office/Field.svelte';

	const LONGEST = 180;
	const canRecord = 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia);

	let past = $state<TasmikRow[]>([]);
	let agreedBefore = $state(true);
	let agreed = $state(false);
	let recorder = $state<MediaRecorder | null>(null);
	let seconds = $state(0);
	let sound = $state<{ blob: Blob; url: string; seconds: number } | null>(null);
	let title = $state('');
	let busy = $state(false);
	let sent = $state(false);
	let failure = $state<string | null>(null);

	const learnerId = $derived(learners.active?.id);
	const thisWeek = $derived(
		past.filter((row) => Date.now() - Date.parse(row.created_at) < 7 * 86_400_000).length
	);
	const left = $derived(Math.max(0, 2 - thisWeek));

	async function load(id: string) {
		try {
			[past, agreedBefore] = await Promise.all([myTasmik(id), hasRecordingConsent(id)]);
		} catch {
			failure = m.urus_err_offline();
		}
	}
	$effect(() => {
		if (learnerId) void load(learnerId);
	});
	// Never leave the microphone on after the person walks away from this screen.
	$effect(() => () => {
		recorder?.stream.getTracks().forEach((track) => track.stop());
	});

	const clock = (count: number) =>
		`${Math.floor(count / 60)}:${String(count % 60).padStart(2, '0')}`;

	function keep(blob: Blob, length: number) {
		if (sound) URL.revokeObjectURL(sound.url);
		sound = {
			blob,
			url: URL.createObjectURL(blob),
			seconds: Math.min(300, Math.max(1, Math.round(length)))
		};
	}

	async function start() {
		failure = null;
		sent = false;
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			failure = m.rec_no_mic();
			return;
		}
		const parts: Blob[] = [];
		const machine = new MediaRecorder(stream, {
			mimeType: recordingType(),
			audioBitsPerSecond: 48_000
		});
		const began = Date.now();
		const timer = setInterval(() => {
			seconds = Math.round((Date.now() - began) / 1000);
			if (seconds >= LONGEST) stop();
		}, 250);
		machine.ondataavailable = (event) => event.data.size && parts.push(event.data);
		machine.onstop = () => {
			clearInterval(timer);
			stream.getTracks().forEach((track) => track.stop());
			recorder = null;
			keep(new Blob(parts, { type: machine.mimeType }), (Date.now() - began) / 1000);
		};
		seconds = 0;
		machine.start(1000);
		recorder = machine;
	}
	const stop = () => recorder?.state === 'recording' && recorder.stop();

	/** A voice memo from the phone, for anyone whose browser may not use the microphone. */
	function pickFile(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		failure = null;
		sent = false;
		if (!/mp4|m4a|aac|webm/.test(file.type + file.name) || file.size > 6_000_000) {
			failure = m.rec_wrong_file();
			return;
		}
		const player = new Audio(URL.createObjectURL(file));
		player.onloadedmetadata = () =>
			keep(file, Number.isFinite(player.duration) ? player.duration : 1);
		player.onerror = () => (failure = m.rec_wrong_file());
	}

	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (!sound || !learnerId || !auth.user) return;
		busy = true;
		failure = null;
		try {
			const path = await uploadRecording(auth.user.id, sound.blob);
			await submitTasmik(learnerId, title.trim(), path, sound.seconds, agreed);
			sent = true;
			sound = null;
			title = '';
			await load(learnerId);
		} catch (error) {
			failure =
				error instanceof MineError && error.code === '54000'
					? m.rec_week_full()
					: m.common_error_generic();
		}
		busy = false;
	}
</script>

<svelte:head>
	<title>{m.tasmik_page_title()}</title>
</svelte:head>

<Head title={m.rec_title()} say={m.rec_say()} />
<div class="space-y-5">
	{#if sent}<Notice tone="success" title={m.rec_sent_title()}>{m.rec_sent_body()}</Notice>{/if}
	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	{#if left === 0 && !sound}
		<Notice>{m.rec_week_full()}</Notice>
	{:else if sound}
		<form class="card space-y-5" onsubmit={send}>
			<div>
				<h2 class="text-xl font-bold">{m.rec_listen_first()}</h2>
				<audio class="mt-3 w-full" src={sound.url} controls></audio>
			</div>
			<Field
				label={m.rec_what()}
				placeholder={m.rec_what_eg()}
				required
				minlength={2}
				maxlength={120}
				bind:value={title}
			/>
			{#if !agreedBefore}
				<label class="flex gap-3 rounded-2xl bg-sand-100 p-4">
					<input
						type="checkbox"
						class="mt-1 size-7 shrink-0 accent-brand-700"
						required
						bind:checked={agreed}
					/>
					<span>{m.rec_agree()}</span>
				</label>
			{/if}
			<button type="submit" class="btn btn-primary min-h-16 w-full text-xl" disabled={busy}
				>{busy ? m.rec_sending() : m.rec_send()}</button
			>
			<button
				type="button"
				class="btn btn-quiet btn-lg w-full"
				disabled={busy}
				onclick={() => (sound = null)}>{m.rec_again()}</button
			>
		</form>
	{:else}
		<section
			class="flex flex-col items-center rounded-[2rem] bg-brand-900 px-6 py-8 text-center text-white"
		>
			{#if canRecord}
				<button
					type="button"
					class={[
						'flex size-40 items-center justify-center rounded-full shadow-xl ring-8',
						recorder ? 'bg-red-700 ring-red-300/40' : 'bg-leaf-700 ring-white/15'
					]}
					aria-label={recorder ? m.rec_stop() : m.rec_start()}
					onclick={() => (recorder ? stop() : start())}
				>
					{#if recorder}<Square size={64} class="fill-current" aria-hidden="true" />{:else}<Mic
							size={76}
							aria-hidden="true"
						/>{/if}
				</button>
				<p class="mt-6 text-2xl font-bold" aria-live="polite">
					{recorder ? m.rec_stop() : m.rec_start()}
				</p>
				{#if recorder}<p class="mt-1 text-4xl font-bold tabular-nums">{clock(seconds)}</p>{/if}
			{:else}
				<Mic size={64} aria-hidden="true" />
				<p class="mt-4 text-xl font-bold">{m.rec_no_recorder()}</p>
			{/if}
			<p class="mt-2 text-lg text-brand-100">{m.rec_left({ count: left })}</p>
		</section>
		{#if !recorder}
			<label class="btn btn-secondary btn-lg w-full cursor-pointer has-focus-visible:outline-2">
				{m.rec_file()}
				<input
					type="file"
					accept="audio/mp4,audio/x-m4a,audio/m4a,audio/webm,.m4a"
					class="sr-only"
					onchange={pickFile}
				/>
			</label>
		{/if}
	{/if}

	{#if past.length}
		{#await import('#lib/ui/PastTasmik.svelte') then { default: PastTasmik }}<PastTasmik
				{past}
				onfail={() => (failure = m.urus_err_offline())}
			/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
	{/if}
</div>
