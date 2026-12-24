<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { m } from '#lib/paraglide/messages.js';
	import Speak from './Speak.svelte';

	// The top of a learner's screen. `say` is read aloud when the person asks for it.
	let {
		title,
		say,
		back = resolve('/(app)/(dilindungi)/belajar')
	}: { title: string; say?: string; back?: string | null } = $props();
</script>

<header class="mb-5 flex flex-wrap items-center gap-2">
	{#if back}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller resolved it -->
		<a href={back} class="btn btn-quiet -ml-3 px-3" aria-label={m.common_back()}>
			<ArrowLeft size={28} aria-hidden="true" />
		</a>
	{/if}
	<h1 class="min-w-min flex-1 text-3xl leading-tight font-bold">{title}</h1>
	{#if say}<Speak text={say} />{/if}
</header>
