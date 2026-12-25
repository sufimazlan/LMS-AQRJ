<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { m } from '#lib/paraglide/messages.js';

	// A number that mostly moves by one. Two big buttons, and it can be typed too.
	let {
		label,
		value = $bindable(),
		min = 1,
		max
	}: { label: string; value: number; min?: number; max: number } = $props();

	const id = $props.id();
	const fit = (next: number) => (value = Math.min(max, Math.max(min, Math.round(next) || min)));
</script>

<div>
	<label for={id} class="label">{label}</label>
	<div class="flex items-stretch overflow-hidden rounded-xl border-2 border-sand-300 bg-white">
		<button
			type="button"
			class="flex min-h-15 w-15 shrink-0 items-center justify-center bg-sand-100 text-brand-800 disabled:opacity-35"
			aria-label={m.prog_less({ what: label })}
			disabled={value <= min}
			onclick={() => fit(value - 1)}
		>
			<Minus size={26} aria-hidden="true" />
		</button>
		<input
			{id}
			type="number"
			inputmode="numeric"
			class="w-full min-w-0 [appearance:textfield] text-center text-2xl font-bold tabular-nums"
			{min}
			{max}
			{value}
			onchange={(event) => {
				fit(event.currentTarget.valueAsNumber);
				event.currentTarget.value = String(value);
			}}
		/>
		<button
			type="button"
			class="flex min-h-15 w-15 shrink-0 items-center justify-center bg-sand-100 text-brand-800 disabled:opacity-35"
			aria-label={m.prog_more({ what: label })}
			disabled={value >= max}
			onclick={() => fit(value + 1)}
		>
			<Plus size={26} aria-hidden="true" />
		</button>
	</div>
</div>
