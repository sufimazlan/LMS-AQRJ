<script lang="ts">
	import Star from '@lucide/svelte/icons/star';
	import { m } from '#lib/paraglide/messages.js';

	// One to three stars. With `pick` they are buttons, otherwise only a picture with a label.
	let {
		label,
		value = $bindable(0),
		pick = false
	}: { label: string; value?: number | null; pick?: boolean } = $props();
</script>

<div class="flex flex-wrap items-center gap-x-3">
	<span class="min-w-24 flex-1 font-semibold">{label}</span>
	{#if pick}
		<span class="flex" role="group" aria-label={label}>
			{#each [1, 2, 3] as star (star)}
				<button
					type="button"
					class="flex size-13 items-center justify-center rounded-xl hover:bg-brand-50"
					aria-label={m.stars_of_three({ count: star })}
					aria-pressed={value === star}
					onclick={() => (value = star)}
				>
					<Star
						size={34}
						class={star <= (value ?? 0) ? 'fill-gold-400 text-gold-600' : 'text-sand-300'}
					/>
				</button>
			{/each}
		</span>
	{:else}
		<span class="flex gap-1" role="img" aria-label={m.stars_of_three({ count: value ?? 0 })}>
			{#each [1, 2, 3] as star (star)}
				<Star
					size={24}
					class={star <= (value ?? 0) ? 'fill-gold-400 text-gold-600' : 'text-sand-300'}
				/>
			{/each}
		</span>
	{/if}
</div>
