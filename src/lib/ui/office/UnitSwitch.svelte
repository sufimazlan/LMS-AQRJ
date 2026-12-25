<script lang="ts">
	import { UNITS, unitLabel } from '#lib/office/catalog.js';
	import { office, type UnitFilter } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';

	const options: { id: UnitFilter; label: string }[] = [
		{ id: 'semua', label: m.urus_all() },
		...UNITS.map((id) => ({ id, label: unitLabel(id) }))
	];
</script>

<div role="group" aria-label={m.urus_business()} class="flex rounded-2xl bg-sand-200 p-1">
	{#each options as option (option.id)}
		<button
			type="button"
			aria-pressed={office.filter === option.id}
			onclick={() => office.choose(option.id)}
			class={[
				'min-h-12 flex-1 rounded-xl px-2 text-base leading-tight font-semibold',
				office.filter === option.id ? 'bg-white text-brand-800 shadow-sm' : 'text-ink-soft'
			]}
		>
			{option.label}
		</button>
	{/each}
</div>
