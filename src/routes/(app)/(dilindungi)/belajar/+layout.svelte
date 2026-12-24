<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ageOf } from '#lib/academy/labels.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { courses } from '#lib/courses/store.svelte.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { inbox } from '#lib/notify/inbox.svelte.js';
	import { textSize } from '#lib/office/textsize.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import TabBar from '#lib/ui/TabBar.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	$effect(() => {
		void learners.load();
		return inbox.start();
	});

	// Lessons and progress belong to whoever is learning right now.
	$effect(() => {
		if (!learners.active) return;
		void courses.load(learners.active.id);
		void mine.load(learners.active.id);
	});

	// Big letters by default for young children and from 45 up, or when the age is not known.
	$effect(() => {
		const age = ageOf(learners.active?.birth_year ?? null);
		textSize.start(age !== null && age > 8 && age < 45 ? 'biasa' : 'besar');
	});

	// The learning area always needs to know who is learning.
	$effect(() => {
		if (learners.list === null) return;

		if (learners.list.length === 0) {
			void goto(resolve('/(app)/(dilindungi)/pilih/baru'), { replace: true });
		} else if (learners.active === null) {
			void goto(resolve('/(app)/(dilindungi)/pilih'), { replace: true });
		}
	});
</script>

{#if learners.active}
	<div class="md:flex">
		<TabBar />
		<main
			class="mx-auto w-full max-w-2xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-36 md:px-8 md:pb-10"
		>
			{@render children()}
		</main>
	</div>
{:else if learners.loadFailed}
	<main class="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4">
		<Notice tone="error">{m.pick_load_error()}</Notice>
		<button type="button" class="btn btn-secondary" onclick={() => learners.load(true)}>
			{m.common_retry()}
		</button>
	</main>
{:else}
	<Spinner fullPage />
{/if}
