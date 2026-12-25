<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import { learners } from '#lib/learners/store.svelte.js';
	import { textSize } from '#lib/office/textsize.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Logo from '#lib/ui/Logo.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	$effect(() => {
		textSize.start('besar');
		void learners.load();
	});

	// With no learners yet there is nothing to pick, so go straight to the form.
	$effect(() => {
		if (learners.list !== null && learners.list.length === 0) {
			void goto(resolve('/(app)/(dilindungi)/pilih/baru'), { replace: true });
		}
	});

	function choose(id: string) {
		learners.choose(id);
		void goto(resolve('/(app)/(dilindungi)/belajar'));
	}

	function initial(name: string): string {
		return name.trim().charAt(0).toUpperCase();
	}
</script>

<svelte:head>
	<title>{m.pick_page_title()}</title>
</svelte:head>

<main class="mx-auto w-full max-w-md px-4 py-10">
	<Logo size={88} />
	<h1 class="mt-4 text-3xl font-bold">{m.pick_title()}</h1>
	<p class="mt-2 text-lg text-ink-soft">{m.pick_lead()}</p>

	{#if learners.loadFailed}
		<div class="mt-8 space-y-4">
			<Notice tone="error">{m.pick_load_error()}</Notice>
			<button type="button" class="btn btn-secondary" onclick={() => learners.load(true)}>
				{m.common_retry()}
			</button>
		</div>
	{:else if learners.list === null || learners.list.length === 0}
		<Spinner />
	{:else}
		<ul class="mt-8 space-y-3">
			{#each learners.list as learner (learner.id)}
				<li>
					<button
						type="button"
						class={[
							'card flex w-full items-center gap-4 text-left hover:bg-brand-50',
							learner.id === learners.activeId && 'ring-3 ring-brand-700'
						]}
						onclick={() => choose(learner.id)}
					>
						<span
							class="arch flex h-20 w-16 shrink-0 items-end justify-center bg-brand-700 pb-3 text-3xl font-bold text-white"
							aria-hidden="true"
						>
							{initial(learner.display_name)}
						</span>
						<span class="min-w-0 flex-1 text-2xl leading-tight font-bold">
							{learner.display_name}
						</span>
						{#if learner.is_self}
							<span class="rounded-full bg-sand-100 px-3 py-1 text-sm text-ink-soft">
								{m.pick_self_badge()}
							</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>

		<a
			href={resolve('/(app)/(dilindungi)/pilih/baru')}
			class="btn btn-secondary btn-lg mt-6 w-full"
		>
			<Plus size={20} aria-hidden="true" />
			{m.pick_add()}
		</a>
	{/if}
</main>
