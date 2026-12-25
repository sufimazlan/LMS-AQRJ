<script lang="ts">
	import { resolve } from '$app/paths';
	import type { AnnouncementRow } from '#lib/supabase/database.types.js';
	import { listAnnouncements, sendAnnouncement } from '#lib/office/api.js';
	import { formatDay, today } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';

	type Audience = AnnouncementRow['audience'];

	let title = $state('');
	let body = $state('');
	let audience = $state<Audience | null>('pelajar');
	let past = $state<AnnouncementRow[]>([]);
	let sent = $state<number | null>(null);
	let failure = $state<string | null>(null);
	let asking = $state(false);
	let busy = $state(false);

	const templates = [
		{ title: m.urus_tpl_moved_title, body: m.urus_tpl_moved_body },
		{ title: m.urus_tpl_cancel_title, body: m.urus_tpl_cancel_body },
		{ title: m.urus_tpl_dhuha_title, body: m.urus_tpl_dhuha_body }
	];
	const audiences: { id: Audience; label: string }[] = [
		{ id: 'pelajar', label: m.urus_to_students() },
		{ id: 'staf', label: m.urus_to_staff() },
		{ id: 'semua', label: m.urus_to_all() }
	];

	const load = () =>
		listAnnouncements().then(
			(value) => (past = value),
			(error) => (failure = problemText(error))
		);
	$effect(() => void load());

	async function send() {
		if (!audience) return;
		busy = true;
		failure = null;
		try {
			sent = await sendAnnouncement(title, body, audience);
			title = body = '';
			await load();
		} catch (error) {
			failure = problemText(error);
		}
		asking = false;
		busy = false;
	}
</script>

<svelte:head><title>{m.urus_announce()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-5">
	<PageHead title={m.urus_announce()} back={resolve('/(app)/(dilindungi)/urus/lagi')} />

	{#if sent !== null}<Notice tone="success">{m.urus_announce_sent({ count: sent })}</Notice>{/if}
	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	<form
		class="space-y-5"
		onsubmit={(event) => {
			event.preventDefault();
			sent = null;
			asking = true;
		}}
	>
		<div>
			<p class="label">{m.urus_templates()}</p>
			<div class="flex flex-wrap gap-2">
				{#each templates as template (template.title())}
					<button
						type="button"
						class="btn btn-secondary"
						onclick={() => {
							title = template.title();
							body = template.body();
						}}>{template.title()}</button
					>
				{/each}
			</div>
		</div>
		<div>
			<label for="title" class="label">{m.urus_announce_title()}</label>
			<input
				id="title"
				class="field min-h-14 text-lg"
				maxlength="120"
				required
				bind:value={title}
			/>
		</div>
		<div>
			<label for="body" class="label">{m.urus_announce_body()}</label>
			<textarea
				id="body"
				class="field py-3 text-lg"
				rows="5"
				maxlength="600"
				required
				bind:value={body}></textarea>
		</div>
		<Choice legend={m.urus_announce_to()} options={audiences} columns={3} bind:value={audience} />

		{#if asking}
			<Notice title={m.urus_announce_ask()}>
				<p>
					{m.urus_announce_ask_body({
						audience: audiences.find((a) => a.id === audience)?.label ?? ''
					})}
				</p>
				<div class="mt-3 grid gap-2 sm:grid-cols-2">
					<button type="button" class="btn btn-primary btn-lg" disabled={busy} onclick={send}>
						{m.urus_announce_yes()}
					</button>
					<button type="button" class="btn btn-quiet btn-lg" onclick={() => (asking = false)}>
						{m.urus_void_no()}
					</button>
				</div>
			</Notice>
		{:else}
			<button type="submit" class="btn btn-primary min-h-16 w-full text-xl"
				>{m.urus_announce_send()}</button
			>
		{/if}
	</form>

	{#if past.length > 0}
		<section aria-labelledby="past-title">
			<h2 id="past-title" class="mb-2 text-xl font-bold">{m.urus_announce_past()}</h2>
			<ul class="divide-y divide-sand-200 rounded-2xl border border-sand-200 bg-white">
				{#each past as item (item.id)}
					<li class="px-4 py-3">
						<p class="font-semibold">{item.title}</p>
						<p class="whitespace-pre-line text-ink-soft">{item.body}</p>
						<p class="mt-1 text-sm text-ink-soft">
							{formatDay(today(new Date(item.created_at)), getLocale())} ·
							{m.urus_n_people({ count: item.recipients })}
						</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
