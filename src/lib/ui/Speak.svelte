<script lang="ts">
	import Square from '@lucide/svelte/icons/square';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// Reads a screen aloud with the phone's own voice, for young children and tired eyes.
	// Only for our own instructions. It must never read the Quran: a teacher does that.
	let { text }: { text: string } = $props();

	const can = 'speechSynthesis' in window;
	let speaking = $state(false);

	function speak() {
		speechSynthesis.cancel();
		if (speaking) return void (speaking = false);
		const words = new SpeechSynthesisUtterance(text);
		words.lang = getLocale() === 'en' ? 'en-GB' : 'ms-MY';
		words.rate = 0.9;
		words.onend = words.onerror = () => (speaking = false);
		speaking = true;
		speechSynthesis.speak(words);
	}

	$effect(() => () => {
		if (can) speechSynthesis.cancel();
	});
</script>

{#if can}
	<button type="button" class="btn shrink-0 bg-brand-100 px-4 text-brand-800" onclick={speak}>
		{#if speaking}<Square size={22} aria-hidden="true" />{:else}<Volume2
				size={24}
				aria-hidden="true"
			/>{/if}
		{speaking ? m.speak_stop() : m.speak_listen()}
	</button>
{/if}
