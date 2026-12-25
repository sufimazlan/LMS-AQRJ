<script lang="ts">
	import { resolve } from '$app/paths';
	import { inbox } from '#lib/notify/inbox.svelte.js';
	import { office } from '#lib/office/office.svelte.js';
	import { textSize } from '#lib/office/textsize.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import OfficeNav from '#lib/ui/office/OfficeNav.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	$effect(() => {
		void office.load();
		textSize.start('besar');
		return inbox.start();
	});
</script>

{#if office.isStaff}
	<div class="lg:flex">
		<OfficeNav />
		<main
			class="mx-auto w-full max-w-6xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-36 md:px-8 lg:pb-12"
		>
			{@render children()}
		</main>
	</div>
{:else if office.role === null}
	<main class="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-4">
		<Notice title={m.urus_no_access_title()}>{m.urus_no_access_body()}</Notice>
		<button type="button" class="btn btn-secondary btn-lg" onclick={() => office.load(true)}>
			{m.common_retry()}
		</button>
		<a href={resolve('/(app)/(dilindungi)/belajar')} class="btn btn-primary btn-lg">
			{m.urus_open_learning()}
		</a>
	</main>
{:else}
	<Spinner fullPage />
{/if}
