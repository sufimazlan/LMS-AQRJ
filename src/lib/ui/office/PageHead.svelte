<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Bell from '@lucide/svelte/icons/bell';
	import { inbox } from '#lib/notify/inbox.svelte.js';
	import { m } from '#lib/paraglide/messages.js';

	// `back` is an address inside the app. Without it the bell is shown instead.
	let { title, back }: { title: string; back?: string } = $props();
</script>

<header class="flex items-center gap-2 pb-4">
	{#if back}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller resolved it -->
		<a href={back} class="btn btn-quiet -ml-3 px-3" aria-label={m.common_back()}>
			<ArrowLeft size={28} aria-hidden="true" />
		</a>
	{/if}
	<h1 class="min-w-0 flex-1 text-2xl leading-tight font-bold">{title}</h1>
	{#if !back}
		<a
			href={resolve('/(app)/(dilindungi)/urus/notifikasi')}
			class="btn btn-quiet relative -mr-3 px-3"
			aria-label={inbox.unread > 0
				? m.notify_bell_unread({ count: inbox.unread })
				: m.notify_title()}
		>
			<Bell size={28} aria-hidden="true" />
			{#if inbox.unread > 0}
				<span
					class="absolute top-0.5 right-0.5 min-w-6 rounded-full bg-red-700 px-1.5 text-center text-sm font-bold text-white"
					aria-hidden="true">{inbox.unread > 99 ? '99+' : inbox.unread}</span
				>
			{/if}
		</a>
	{/if}
</header>
