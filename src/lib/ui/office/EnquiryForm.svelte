<script lang="ts">
	import type { EnquiryRow, EnquiryStatus } from '#lib/supabase/database.types.js';
	import { enquiryLabel, ENQUIRY_STEPS, sourceLabel, SOURCES } from '#lib/academy/labels.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import type { Act } from './act.svelte.js';
	import Field from './Field.svelte';

	let {
		form = $bindable(),
		editing,
		act,
		onsubmit
	}: {
		form: {
			name: string;
			phone: string;
			who: EnquiryRow['who'];
			age: number | null;
			interest: string;
			source: string;
			status: EnquiryStatus;
			follow_on: string | null;
			note: string;
		};
		/** False when it is a new one. */
		editing: boolean;
		act: Act;
		onsubmit: (event: SubmitEvent) => void;
	} = $props();
</script>

<form class="space-y-5" {onsubmit}>
	<Field
		label={m.urus_customer_name()}
		required
		maxlength={80}
		autocomplete="off"
		bind:value={form.name}
	/>
	<Field
		label={m.people_phone()}
		type="tel"
		required
		pattern="[0-9+ \-]{'{8,20}'}"
		placeholder="012-345 6789"
		bind:value={form.phone}
	/>
	<Choice
		legend={m.enq_who()}
		options={[
			{ id: 'anak', label: m.enq_for_child() },
			{ id: 'diri', label: m.enq_for_self() },
			{ id: 'keluarga', label: m.enq_for_family() }
		]}
		columns={3}
		bind:value={form.who}
	/>
	<Field label={m.people_age_label()} type="number" min={3} max={100} bind:value={form.age} />
	<Field
		label={m.enq_interest()}
		placeholder={m.enq_interest_eg()}
		maxlength={200}
		bind:value={form.interest}
	/>
	<Choice
		legend={m.enq_source()}
		options={SOURCES.map((id) => ({ id, label: sourceLabel(id) }))}
		columns={3}
		bind:value={form.source}
	/>
	{#if editing}
		<Choice
			legend={m.enq_status()}
			options={ENQUIRY_STEPS.map((id) => ({ id, label: enquiryLabel(id) }))}
			columns={3}
			bind:value={form.status}
		/>
	{/if}
	<Field label={m.enq_follow_on()} type="date" bind:value={form.follow_on} />
	<Field label={m.urus_note()} rows={3} maxlength={1000} bind:value={form.note} />
	{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
	<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
		>{m.urus_save()}</button
	>
</form>
