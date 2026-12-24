<script lang="ts">
	// Yes or no, as one big line with a switch.
	let {
		label,
		hint,
		checked = $bindable(false)
	}: { label: string; hint?: string; checked?: boolean } = $props();
</script>

<label class="flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl bg-sand-100 px-4 py-3">
	<span class="min-w-0 flex-1">
		<span class="block font-semibold">{label}</span>
		{#if hint}<span class="block text-sm text-ink-soft">{hint}</span>{/if}
	</span>
	<input type="checkbox" role="switch" class="peer sr-only" bind:checked />
	<span
		aria-hidden="true"
		class="relative h-8 w-14 shrink-0 rounded-full bg-sand-300 transition-colors peer-checked:bg-leaf-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600 after:absolute after:top-1 after:left-1 after:size-6 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-6"
	></span>
</label>
