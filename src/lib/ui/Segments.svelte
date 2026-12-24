<script lang="ts" generics="T extends string">
	// A few views of the same page, side by side. Wraps to a second line rather than hiding a view off the side.
	let {
		label,
		options,
		value = $bindable()
	}: { label: string; options: { id: T; label: string; count?: number }[]; value: T } = $props();
</script>

<div
	role="group"
	aria-label={label}
	class="flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-2xl bg-sand-200 p-1"
>
	{#each options as option (option.id)}
		<button
			type="button"
			aria-pressed={value === option.id}
			onclick={() => (value = option.id)}
			class={[
				'min-h-12 flex-1 rounded-xl px-3 text-base leading-tight font-semibold whitespace-nowrap',
				value === option.id ? 'bg-white text-brand-800 shadow-sm' : 'text-ink-soft'
			]}
		>
			{option.label}{#if option.count}<span
					class="ml-1.5 rounded-full bg-brand-700 px-2 py-0.5 text-sm text-white"
					>{option.count}</span
				>{/if}
		</button>
	{/each}
</div>
