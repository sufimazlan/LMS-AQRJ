<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';

	// A panel that comes up from the bottom on a phone and sits in the middle on a computer.
	// It is a real <dialog>, so Esc, focus and screen readers work by themselves.
	let {
		title,
		open = $bindable(false),
		children
	}: { title: string; open?: boolean; children: Snippet } = $props();

	let box = $state<HTMLDialogElement>();
	const heading = $props.id();

	$effect(() => {
		if (!box) return;
		if (open && !box.open) box.showModal();
		else if (!open && box.open) box.close();
	});
</script>

<dialog
	bind:this={box}
	aria-labelledby={heading}
	onclose={() => (open = false)}
	class="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[2rem] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink backdrop:bg-brand-900/55 md:my-auto md:rounded-[2rem] md:p-7"
>
	{#if open}
		<div class="mb-4 flex items-start gap-3">
			<h2 id={heading} class="min-w-0 flex-1 pt-2 text-2xl leading-tight font-bold">{title}</h2>
			<button
				type="button"
				class="btn btn-quiet -mr-2 px-3"
				aria-label={m.common_close()}
				onclick={() => (open = false)}
			>
				<X size={28} aria-hidden="true" />
			</button>
		</div>
		{@render children()}
	{/if}
</dialog>
