<script lang="ts">
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { whatsappNumber } from '#lib/office/files.js';
	import { m } from '#lib/paraglide/messages.js';

	// Opens WhatsApp with the message already typed. A person still presses send.
	let {
		phone,
		text = '',
		label = m.wa_open(),
		quiet = false,
		onopen
	}: {
		phone: string;
		text?: string;
		label?: string;
		quiet?: boolean;
		onopen?: () => void;
	} = $props();

	const number = $derived(whatsappNumber(phone));
</script>

{#if number}
	<a
		href="https://wa.me/{number}{text ? `?text=${encodeURIComponent(text)}` : ''}"
		target="_blank"
		rel="noopener"
		onclick={onopen}
		class={quiet
			? 'btn bg-leaf-50 text-leaf-800 hover:bg-leaf-100'
			: 'btn btn-lg w-full bg-leaf-700 text-white hover:bg-leaf-800'}
	>
		<MessageCircle size={24} aria-hidden="true" />{label}
	</a>
{:else}
	<p class="hint">{m.wa_no_number()}</p>
{/if}
