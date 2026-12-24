<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import type { TasmikQueueRow } from '#lib/supabase/database.types.js';
	import { openRecording } from '#lib/academy/audio.js';
	import { ageOf } from '#lib/academy/labels.js';
	import { reviewTasmik, tasmikQueue } from '#lib/academy/staff.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import Stars from '#lib/ui/Stars.svelte';

	const act = new Act();
	let view = $state<'baru' | 'siap'>('baru');
	let rows = $state<TasmikQueueRow[] | null>(null);
	let sound = $state<{ id: string; url: string } | null>(null);
	let marking = $state<string | null>(null);
	let stars = $state({ makhraj: 0, tajwid: 0, lancar: 0 });
	let feedback = $state('');

	const PRAISE = [m.tas_say_great, m.tas_say_long, m.tas_say_slow, m.tas_say_repeat];

	const load = () =>
		act.run(async () => {
			const wanted = view;
			const list = await tasmikQueue(wanted === 'siap');
			if (wanted === view) rows = list;
		});
	$effect(() => {
		rows = null;
		void load();
	});
	$effect(() => {
		const url = sound?.url;
		return () => void (url && URL.revokeObjectURL(url));
	});

	const play = (row: TasmikQueueRow) =>
		act.run(async () => {
			sound = { id: row.id, url: await openRecording(row.audio_path) };
			if (view === 'baru' && marking !== row.id) {
				marking = row.id;
				stars = { makhraj: 0, tajwid: 0, lancar: 0 };
				feedback = '';
			}
		});

	const send = (row: TasmikQueueRow) =>
		act.run(
			async () => {
				await reviewTasmik(row.id, stars, feedback.trim());
				marking = sound = null;
				rows = await tasmikQueue(false);
			},
			m.tas_sent({ name: row.learner_name })
		);

	const length = (seconds: number) =>
		`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
</script>

<svelte:head><title>{m.menu_tasmik()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead title={m.menu_tasmik()} />
	<p class="-mt-2 text-lg text-ink-soft">{m.tas_staff_hint()}</p>
	<Segments
		label={m.urus_view()}
		options={[
			{ id: 'baru', label: m.tas_new(), count: view === 'baru' ? rows?.length : undefined },
			{ id: 'siap', label: m.tas_done() }
		]}
		bind:value={view}
	/>
	<Told {act} />
	{#if rows === null}
		{#if !act.failure}<Spinner />{/if}
	{:else}
		<ul class="space-y-3">
			{#each rows as row (row.id)}
				{@const age = ageOf(row.birth_year)}
				<li class="card space-y-4">
					<div>
						<h2 class="text-xl leading-snug font-bold">{row.learner_name}</h2>
						<p class="text-ink-soft">
							{age === null ? '' : `${m.people_age({ age })}, `}{length(row.seconds)}
						</p>
						<p class="mt-1 text-lg">{row.title}</p>
					</div>
					{#if sound?.id === row.id}
						<audio class="w-full" src={sound.url} controls autoplay></audio>
					{:else}
						<button
							type="button"
							class="btn btn-secondary btn-lg w-full"
							disabled={act.busy}
							onclick={() => play(row)}
						>
							<Play size={24} aria-hidden="true" />{m.tas_listen()}
						</button>
					{/if}
					{#if view === 'siap'}
						<div class="space-y-1">
							<Stars label={m.tas_makhraj()} value={row.makhraj} />
							<Stars label={m.tas_tajwid()} value={row.tajwid} />
							<Stars label={m.tas_fluency()} value={row.lancar} />
						</div>
						{#if row.feedback}<p class="rounded-2xl bg-sand-100 px-4 py-3">{row.feedback}</p>{/if}
					{:else if marking === row.id}
						<div>
							<Stars pick label={m.tas_makhraj()} bind:value={stars.makhraj} />
							<Stars pick label={m.tas_tajwid()} bind:value={stars.tajwid} />
							<Stars pick label={m.tas_fluency()} bind:value={stars.lancar} />
						</div>
						<div class="flex flex-wrap gap-2">
							{#each PRAISE as say (say)}
								<button
									type="button"
									class="min-h-12 rounded-full border-2 border-sand-300 px-4 text-base font-medium hover:border-brand-700"
									onclick={() => (feedback = `${feedback} ${say({}, { locale: 'ms' })}`.trim())}
									>{say({}, { locale: 'ms' })}</button
								>
							{/each}
						</div>
						<Field label={m.tas_advice()} rows={3} maxlength={600} bind:value={feedback} />
						<button
							type="button"
							class="btn btn-primary btn-lg w-full"
							disabled={act.busy || !stars.makhraj || !stars.tajwid || !stars.lancar}
							onclick={() => send(row)}>{m.tas_send()}</button
						>
						{#if !stars.makhraj || !stars.tajwid || !stars.lancar}<p class="hint">
								{m.tas_need_stars()}
							</p>{/if}
					{/if}
				</li>
			{:else}
				<li>
					<Notice tone={view === 'baru' ? 'success' : 'info'}
						>{view === 'baru' ? m.tas_none_new() : m.tas_none_done()}</Notice
					>
				</li>
			{/each}
		</ul>
	{/if}
</div>
