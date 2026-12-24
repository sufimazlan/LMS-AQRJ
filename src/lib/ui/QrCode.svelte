<script lang="ts">
	import { encode } from 'uqr';
	import { cardText } from '#lib/academy/card.js';
	import { m } from '#lib/paraglide/messages.js';

	// The code on a student's card. Always dark on white, or cameras cannot read it.
	let { code, name }: { code: string; name: string } = $props();

	const qr = $derived(encode(cardText(code), { ecc: 'M', border: 2 }));
	const path = $derived(
		qr.data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('')
	);
</script>

<svg
	viewBox="0 0 {qr.size} {qr.size}"
	shape-rendering="crispEdges"
	class="mx-auto block w-full max-w-64 rounded-2xl bg-white"
	role="img"
	aria-label={m.card_alt({ name })}
>
	<path d={path} fill="#000" />
</svg>
