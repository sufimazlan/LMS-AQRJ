<script lang="ts" generics="T extends string">
	import Check from '@lucide/svelte/icons/check';

	// One choice out of a few, as big buttons. Works with the keyboard and with
	// screen readers because it is a real group of radio buttons.
	let {
		legend,
		options,
		value = $bindable(),
		columns = 2,
		onchange
	}: {
		legend: string;
		options: { id: T; label: string }[];
		value: T | null;
		columns?: 2 | 3;
		onchange?: (value: T) => void;
	} = $props();

	const name = $props.id();
</script>

<fieldset>
	<legend class="label">{legend}</legend>
	<div
		class={[
			'grid gap-2',
			columns === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]'
		]}
	>
		{#each options as option (option.id)}
			<label class="choice">
				<input
					type="radio"
					{name}
					value={option.id}
					class="sr-only"
					bind:group={value}
					onchange={() => onchange?.(option.id)}
				/>
				{#if value === option.id}
					<Check size={20} class="shrink-0" aria-hidden="true" />
				{/if}
				{option.label}
			</label>
		{/each}
	</div>
</fieldset>
