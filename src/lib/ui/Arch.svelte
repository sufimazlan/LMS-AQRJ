<script lang="ts">
	import type { Component } from 'svelte';

	// An icon under the arch of the AQRJ emblem.
	let {
		icon: Icon,
		tone = 'brand',
		size = 'md'
	}: {
		icon: Component<{ size?: number; strokeWidth?: number }>;
		tone?: 'brand' | 'leaf' | 'soft' | 'gold' | 'clear';
		size?: 'md' | 'lg';
	} = $props();

	const tones = {
		brand: 'bg-brand-700 text-white',
		leaf: 'bg-leaf-700 text-white',
		soft: 'bg-brand-100 text-brand-800',
		gold: 'bg-gold-400 text-brand-900',
		clear: 'bg-white/15 text-white'
	};
</script>

<span
	aria-hidden="true"
	class={[
		'arch flex shrink-0 items-end justify-center',
		size === 'lg' ? 'h-17 w-14 pb-3.5' : 'h-13 w-11 pb-2.5',
		tones[tone]
	]}
>
	<Icon size={size === 'lg' ? 30 : 24} strokeWidth={2.1} />
</span>
