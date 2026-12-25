<script lang="ts">
	import type { ClassRow } from '#lib/supabase/database.types.js';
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
		classes,
		onsubmit
	}: {
		form: {
			name: string;
			age: number | null;
			gender: 'L' | 'P' | null;
			guardian_name: string;
			phone: string;
			reached: string;
			note: string;
			active: boolean;
			class_id: string | null;
		};
		/** False when it is a new one. */
		editing: boolean;
		act: Act;
		classes: ClassRow[];
		onsubmit: (event: SubmitEvent) => void;
	} = $props();
</script>

<form class="space-y-5" {onsubmit}>
	<Field
		label={m.people_name()}
		required
		maxlength={80}
		autocomplete="off"
		bind:value={form.name}
	/>
	<div class="grid grid-cols-2 items-end gap-3">
		<Field label={m.people_age_label()} type="number" min={3} max={100} bind:value={form.age} />
		<Field
			label={m.people_reached()}
			placeholder="Iqra’ 3"
			maxlength={80}
			bind:value={form.reached}
		/>
	</div>
	<Choice
		legend={m.learner_gender_label()}
		options={[
			{ id: 'L', label: m.learner_gender_male() },
			{ id: 'P', label: m.learner_gender_female() }
		]}
		bind:value={form.gender}
	/>
	<Field
		label={m.people_phone()}
		type="tel"
		maxlength={30}
		placeholder="012-345 6789"
		bind:value={form.phone}
	/>
	<Field label={m.people_guardian()} maxlength={80} bind:value={form.guardian_name} />
	{#if !editing && classes.length}
		<Choice
			legend={m.people_which_class()}
			options={classes.filter((row) => row.active).map((row) => ({ id: row.id, label: row.name }))}
			bind:value={form.class_id}
		/>
	{/if}
	<Field label={m.people_note()} rows={2} maxlength={500} bind:value={form.note} />
	{#if editing}<Switch
			label={m.people_still_here()}
			hint={m.people_still_hint()}
			bind:checked={form.active}
		/>{/if}
	{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
	<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
		>{m.urus_save()}</button
	>
</form>
