<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	// A label, a big box and an optional hint. `rows` makes it a longer text box.
	let {
		label,
		hint,
		rows,
		value = $bindable(),
		...rest
	}: { label: string; hint?: string; rows?: number; value?: string | number | null } & Omit<
		HTMLInputAttributes,
		'value'
	> = $props();

	const id = $props.id();
</script>

<div>
	<label for={id} class="label">{label}</label>
	{#if rows}
		<textarea
			{id}
			class="field py-3 text-lg"
			{rows}
			maxlength={rest.maxlength}
			required={rest.required}
			placeholder={rest.placeholder}
			bind:value></textarea>
	{:else}
		<input {id} class="field min-h-14 text-lg" {...rest} bind:value />
	{/if}
	{#if hint}<p class="hint">{hint}</p>{/if}
</div>
