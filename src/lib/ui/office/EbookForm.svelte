<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import type { Act } from './act.svelte.js';
	import Field from './Field.svelte';
	import Switch from './Switch.svelte';

	let {
		form = $bindable(),
		act,
		onsubmit
	}: {
		form: { title: string; about: string; price: string; file_url: string; published: boolean };
		act: Act;
		onsubmit: (event: SubmitEvent) => void;
	} = $props();
</script>

<form class="space-y-5" {onsubmit}>
	<Field label={m.ebook_title()} required maxlength={120} bind:value={form.title} />
	<Field label={m.ebook_about()} rows={4} maxlength={600} bind:value={form.about} />
	<Field
		label={m.ebook_price()}
		required
		inputmode="decimal"
		placeholder="15.00"
		bind:value={form.price}
	/>
	<Field
		label={m.ebook_link()}
		hint={m.ebook_link_hint()}
		type="url"
		required
		pattern="https://.*"
		placeholder="https://drive.google.com/…"
		bind:value={form.file_url}
	/>
	<Switch label={m.ebook_publish()} bind:checked={form.published} />
	{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
	<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
		>{m.urus_save()}</button
	>
</form>
