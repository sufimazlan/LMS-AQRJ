<script lang="ts">
	import type { ProgramKind } from '#lib/supabase/database.types.js';
	import { programKind } from '#lib/academy/labels.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import type { Act } from './act.svelte.js';
	import Field from './Field.svelte';
	import Switch from './Switch.svelte';

	let {
		form = $bindable(),
		editing,
		act,
		onsubmit
	}: {
		form: {
			title: string;
			kind: ProgramKind;
			about: string;
			speaker: string;
			place: string;
			starts_on: string;
			ends_on: string;
			starts: string;
			ends: string;
			capacity: number | null;
			fee: string;
			published: boolean;
			cancelled: boolean;
		};
		/** False when it is a new one. */
		editing: boolean;
		act: Act;
		onsubmit: (event: SubmitEvent) => void;
	} = $props();

	const KINDS: ProgramKind[] = ['kuliah', 'cuti_sekolah', 'kem', 'lain'];
</script>

<form class="space-y-5" {onsubmit}>
	<Choice
		legend={m.prog_kind()}
		options={KINDS.map((id) => ({ id, label: programKind(id) }))}
		bind:value={form.kind}
	/>
	<Field
		label={m.prog_name()}
		placeholder={m.prog_name_eg()}
		required
		maxlength={120}
		bind:value={form.title}
	/>
	<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
		<Field label={m.prog_from()} type="date" required bind:value={form.starts_on} />
		<Field
			label={m.prog_to()}
			type="date"
			required
			min={form.starts_on}
			bind:value={form.ends_on}
		/>
		<Field label={m.prog_starts()} type="time" required bind:value={form.starts} />
		<Field label={m.prog_ends()} type="time" required bind:value={form.ends} />
	</div>
	<Field label={m.prog_speaker()} maxlength={80} bind:value={form.speaker} />
	<Field label={m.class_place()} maxlength={120} bind:value={form.place} />
	<div class="grid grid-cols-2 items-end gap-3">
		<Field
			label={m.prog_seats()}
			type="number"
			min={1}
			max={2000}
			required
			bind:value={form.capacity}
		/>
		<Field
			label={m.prog_fee()}
			inputmode="decimal"
			placeholder={m.common_free()}
			bind:value={form.fee}
		/>
	</div>
	<Field label={m.prog_about()} rows={4} maxlength={1000} bind:value={form.about} />
	<Switch label={m.prog_publish()} hint={m.prog_publish_hint()} bind:checked={form.published} />
	{#if editing}<Switch label={m.prog_cancel()} bind:checked={form.cancelled} />{/if}
	{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
	<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
		>{m.urus_save()}</button
	>
</form>
