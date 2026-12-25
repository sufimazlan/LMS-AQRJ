<script lang="ts">
	import { openRecording } from '#lib/academy/audio.js';
	import { formatDay, today } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { TasmikRow } from '#lib/supabase/database.types.js';
	import Stars from './Stars.svelte';

	// Earlier recordings, with what the teacher said.
	let { past, onfail }: { past: TasmikRow[]; onfail: () => void } = $props();
	let heard = $state<{ id: string; url: string } | null>(null);
</script>

<section>
	<h2 class="mb-3 text-2xl font-bold">{m.rec_past()}</h2>
	<ul class="space-y-3">
		{#each past as row (row.id)}
			<li class="card space-y-3">
				<div>
					<h3 class="text-xl leading-snug font-bold">{row.title}</h3>
					<p class="text-ink-soft">
						{formatDay(today(new Date(row.created_at)), getLocale(), 'short')}
					</p>
				</div>
				{#if row.reviewed_at}
					<div class="space-y-1 text-lg">
						<Stars label={m.tas_makhraj()} value={row.makhraj} />
						<Stars label={m.tas_tajwid()} value={row.tajwid} />
						<Stars label={m.tas_fluency()} value={row.lancar} />
					</div>
					{#if row.feedback}<p class="rounded-2xl bg-leaf-50 px-4 py-3 text-lg">
							<strong>{m.rec_teacher_says()}</strong>
							{row.feedback}
						</p>{/if}
				{:else}
					<p><span class="tag tag-new text-base">{m.rec_waiting()}</span></p>
				{/if}
				{#if heard?.id === row.id}
					<audio class="w-full" src={heard.url} controls autoplay></audio>
				{:else}
					<button
						type="button"
						class="btn btn-quiet"
						onclick={async () => {
							try {
								heard = { id: row.id, url: await openRecording(row.audio_path) };
							} catch {
								onfail();
							}
						}}>{m.tas_listen()}</button
					>
				{/if}
			</li>
		{/each}
	</ul>
</section>
