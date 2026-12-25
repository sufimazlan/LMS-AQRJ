<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Mic from '@lucide/svelte/icons/mic';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import type { ProgressGrade, ProgressKind, ProgressRow } from '#lib/supabase/database.types.js';
	import { lessonsOf, nextPart, placeText, type Part } from '#lib/academy/progress.js';
	import { pageOf, SURAHS, versesIn } from '#lib/academy/quran.js';
	import { saveProgress, voidProgress } from '#lib/academy/staff.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Heard } from '#lib/recite/listener.js';
	import Notice from '#lib/ui/Notice.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import { Act } from './act.svelte.js';
	import Field from './Field.svelte';
	import Stepper from './Stepper.svelte';
	import Told from './Told.svelte';

	// What a student just read. It opens at the next page, so on an ordinary day the
	// teacher only taps how it went.
	let {
		studentId,
		rows,
		onsaved
	}: { studentId: string; rows: ProgressRow[]; onsaved: () => Promise<void> } = $props();

	const act = new Act();
	const taught = $derived(lessonsOf(rows).filter((lesson) => lesson.row.place === 'kelas'));
	const usual = $derived(taught.find((lesson) => lesson.kind !== 'hafazan')?.kind ?? 'iqra');

	let picked = $state<ProgressKind | null>(null);
	const kind = $derived(picked ?? usual);
	/** What the teacher changed. Until then the next part is suggested. */
	let changed = $state<Part | null>(null);
	const suggested = $derived(
		nextPart(
			taught.find((lesson) => lesson.kind === kind),
			kind
		)
	);
	const part = $derived(changed ?? suggested);
	let heard = $state<Heard | null>(null);
	const parts = $derived(heard?.parts ?? [part]);
	let note = $state('');
	let hearing = $state(false);
	let lastKey = $state<string | null>(null);

	const limit = $derived(kind === 'iqra' ? 40 : versesIn(part.n));

	function change(next: Partial<Part>) {
		const now = { ...part, ...next };
		if (now.last < now.first) {
			if (next.last !== undefined) now.first = now.last;
			else now.last = now.first;
		}
		changed = now;
		heard = null;
	}

	function choose(next: ProgressKind) {
		picked = next;
		changed = heard = null;
	}

	async function save(grade: ProgressGrade) {
		const key = crypto.randomUUID();
		const place = placeText(kind, parts);
		const worked = await act.run(async () => {
			await saveProgress(
				studentId,
				{
					key,
					kind,
					parts: $state.snapshot(parts),
					grade,
					slips: heard ? Math.min(999, heard.slips.length) : null,
					seconds: heard?.seconds ?? null,
					heard: heard !== null,
					note: note.trim()
				},
				place
			);
			await onsaved();
		}, m.prog_saved({ place }));
		if (!worked) return;
		lastKey = key;
		changed = heard = null;
		note = '';
	}
</script>

<section class="card space-y-5" aria-labelledby="record-title">
	<h2 id="record-title" class="text-xl font-bold">{m.prog_record()}</h2>
	<Told {act} />
	{#if lastKey && act.message}
		<button
			type="button"
			class="btn btn-quiet w-full"
			disabled={act.busy}
			onclick={() =>
				act.run(async () => {
					if (lastKey) await voidProgress(lastKey);
					lastKey = null;
					await onsaved();
				}, m.prog_undone())}>{m.prog_undo()}</button
		>
	{/if}

	<Segments
		label={m.prog_kind()}
		options={[
			{ id: 'iqra', label: m.prog_iqra() },
			{ id: 'quran', label: m.prog_quran() },
			{ id: 'hafazan', label: m.prog_hafazan() }
		]}
		bind:value={() => kind, choose}
	/>

	{#if kind !== 'iqra'}
		<button type="button" class="btn btn-secondary btn-lg w-full" onclick={() => (hearing = true)}>
			<Mic size={24} aria-hidden="true" />{m.prog_listen()}
		</button>
	{/if}

	{#if heard}
		<div class="rounded-2xl bg-leaf-50 px-4 py-3 text-lg">
			<p class="font-bold">{m.prog_heard({ place: placeText(kind, heard.parts) })}</p>
			{#if heard.slips.length}<p>{m.prog_slips({ count: heard.slips.length })}</p>{/if}
			<button type="button" class="btn btn-quiet -ml-4" onclick={() => (heard = null)}
				>{m.common_edit()}</button
			>
		</div>
	{:else if kind === 'iqra'}
		<fieldset>
			<legend class="label">{m.prog_book()}</legend>
			<div class="grid grid-cols-6 gap-1.5">
				{#each [1, 2, 3, 4, 5, 6] as book (book)}
					<button
						type="button"
						aria-pressed={part.n === book}
						onclick={() => change({ n: book, first: 1, last: 1 })}
						class={[
							'min-h-14 rounded-xl text-xl font-bold',
							part.n === book ? 'bg-brand-700 text-white' : 'bg-sand-100 text-ink'
						]}>{book}</button
					>
				{/each}
			</div>
		</fieldset>
		<Stepper
			label={m.prog_page()}
			max={limit}
			bind:value={() => part.last, (value) => change({ first: value, last: value })}
		/>
	{:else}
		<div>
			<label for="surah" class="label">{m.prog_surah()}</label>
			<select
				id="surah"
				class="field min-h-14 text-lg font-semibold"
				value={part.n}
				onchange={(event) => {
					const n = Number(event.currentTarget.value);
					change({ n, first: 1, last: versesIn(n) });
				}}
			>
				{#each SURAHS as name, index (name)}<option value={index + 1}>{index + 1}. {name}</option
					>{/each}
			</select>
		</div>
		<div class="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
			<Stepper
				label={m.prog_from()}
				max={limit}
				bind:value={() => part.first, (value) => change({ first: value })}
			/>
			<Stepper
				label={m.prog_to()}
				max={limit}
				bind:value={() => part.last, (value) => change({ last: value })}
			/>
		</div>
		<p class="text-ink-soft">
			{m.prog_page()}
			{pageOf({ surah: part.n, ayah: part.last })}
		</p>
	{/if}

	<Field label="{m.prog_note()} ({m.common_optional()})" maxlength={300} bind:value={note} />

	<div>
		<p class="label" id="how">{m.prog_how()}</p>
		<div
			class="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3"
			role="group"
			aria-labelledby="how"
		>
			<button
				type="button"
				class="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-leaf-700 p-2 text-center text-white disabled:opacity-60"
				disabled={act.busy}
				onclick={() => save('lancar')}
			>
				<span class="flex items-center gap-2 text-xl font-bold"
					><Check size={26} aria-hidden="true" />{m.prog_good()}</span
				>
				<span class="text-sm">{m.prog_good_hint()}</span>
			</button>
			<button
				type="button"
				class="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-gold-400 p-2 text-center text-ink disabled:opacity-60"
				disabled={act.busy}
				onclick={() => save('ulang')}
			>
				<span class="flex items-center gap-2 text-xl font-bold"
					><RotateCcw size={24} aria-hidden="true" />{m.prog_again()}</span
				>
				<span class="text-sm">{m.prog_again_hint()}</span>
			</button>
		</div>
	</div>
</section>

<Sheet title={m.hear_title()} bind:open={hearing}>
	{#await import('#lib/ui/Listen.svelte') then { default: Listen }}<Listen
			use={(result) => {
				heard = result;
				hearing = false;
			}}
		/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
</Sheet>
