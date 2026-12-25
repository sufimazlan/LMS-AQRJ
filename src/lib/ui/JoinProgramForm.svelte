<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Notice from './Notice.svelte';
	import Field from './office/Field.svelte';

	let {
		form = $bindable(),
		busy,
		failure,
		onsubmit
	}: {
		form: { name: string; phone: string; people: number | null };
		busy: boolean;
		failure: string | null;
		onsubmit: (event: SubmitEvent) => void;
	} = $props();
</script>

<form class="space-y-5" {onsubmit}>
	<Field label={m.form_name()} required maxlength={80} autocomplete="name" bind:value={form.name} />
	<Field
		label={m.people_phone()}
		type="tel"
		required
		minlength={9}
		maxlength={20}
		placeholder="012-345 6789"
		autocomplete="tel"
		bind:value={form.phone}
	/>
	<Field
		label={m.prog_how_many()}
		type="number"
		required
		min={1}
		max={10}
		bind:value={form.people}
	/>
	{#if failure}<Notice tone="error">{failure}</Notice>{/if}
	<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}
		>{m.prog_join()}</button
	>
</form>
