<script lang="ts">
	import { linkStudent, MineError } from '#lib/academy/mine.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from './Notice.svelte';

	// The family types the code from the teacher once. Classes and fees then appear.
	let code = $state('');
	let busy = $state(false);
	let failure = $state<string | null>(null);

	async function link(event: SubmitEvent) {
		event.preventDefault();
		const learner = learners.active;
		if (!learner) return;
		busy = true;
		failure = null;
		try {
			await linkStudent(learner.id, code.replace(/[^a-z0-9]/gi, '').toUpperCase());
			await mine.load(learner.id, true);
		} catch (error) {
			failure =
				error instanceof MineError && error.code === 'P0002'
					? m.join_wrong()
					: m.common_error_generic();
		}
		busy = false;
	}
</script>

<form class="card space-y-3" onsubmit={link}>
	<label for="join-code" class="block text-xl font-bold">{m.join_title()}</label>
	<p class="text-ink-soft">{m.join_hint({ name: learners.active?.display_name ?? '' })}</p>
	<input
		id="join-code"
		class="field min-h-16 text-center text-2xl font-bold tracking-widest uppercase"
		autocomplete="off"
		autocapitalize="characters"
		spellcheck="false"
		maxlength="12"
		placeholder="ABCD 2345"
		required
		bind:value={code}
	/>
	{#if failure}<Notice tone="error">{failure}</Notice>{/if}
	<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}
		>{m.join_button()}</button
	>
</form>
