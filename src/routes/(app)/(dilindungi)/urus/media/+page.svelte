<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Eye from '@lucide/svelte/icons/eye';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import type { PostRow, PostStatus } from '#lib/supabase/database.types.js';
	import { PLATFORMS, postLabel, sourceLabel, topicLabel, TOPICS } from '#lib/academy/labels.js';
	import { listPosts, saveRow } from '#lib/academy/staff.js';
	import { addDays, formatDay, today } from '#lib/office/dates.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Segments from '#lib/ui/Segments.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const act = new Act();
	let posts = $state<PostRow[] | null>(null);
	let view = $state<PostStatus>('semak');
	let editing = $state(false);
	let editId = $state<string | null>(null);
	let copied = $state<string | null>(null);

	const fresh = () => ({
		title: '',
		topic: 'tajwid' as PostRow['topic'],
		platforms: ['tiktok'] as string[],
		caption: '',
		video_url: '',
		planned_on: addDays(today(), 3) as string | null,
		remark: '',
		views: 0 as number | null
	});
	let form = $state(fresh());
	let status = $state<PostStatus>('idea');

	const count = (id: PostStatus) => (posts ?? []).filter((row) => row.status === id).length;
	const shown = $derived((posts ?? []).filter((row) => row.status === view));
	// The next seven days at a glance, so an empty day is easy to see.
	const week = $derived(
		Array.from({ length: 7 }, (_, step) => addDays(today(), step)).map((day) => ({
			day,
			count: (posts ?? []).filter((row) => row.planned_on === day && row.status !== 'idea').length
		}))
	);

	const load = () => act.run(async () => (posts = await listPosts()));
	$effect(() => void load());

	function edit(row: PostRow | null) {
		editId = row?.id ?? null;
		form = row ? { ...row, platforms: [...row.platforms] } : fresh();
		status = row?.status ?? 'idea';
		editing = true;
	}

	async function save(next: PostStatus) {
		if (!form.title.trim()) return void (act.failure = m.post_need_title());
		const worked = await act.run(async () => {
			await saveRow('posts', editId, {
				title: form.title.trim(),
				topic: form.topic,
				platforms: form.platforms,
				caption: form.caption.trim(),
				video_url: form.video_url.trim(),
				planned_on: form.planned_on || null,
				remark: form.remark.trim(),
				...(editId ? { views: Number(form.views) || 0 } : {}),
				status: next
			});
			posts = await listPosts();
			view = next;
		}, m.urus_saved());
		if (worked) editing = false;
	}

	const step = (row: PostRow, next: PostStatus) =>
		act.run(
			async () => {
				await saveRow('posts', row.id, { status: next });
				posts = await listPosts();
			},
			m.post_moved({ place: postLabel(next) })
		);
</script>

<svelte:head><title>{m.menu_social()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead title={m.menu_social()} />
	<section class="card">
		<h2 class="text-lg font-bold">{m.post_week()}</h2>
		<ul class="mt-3 grid grid-cols-7 gap-1.5 text-center">
			{#each week as item (item.day)}
				<li
					class={[
						'rounded-xl py-2',
						item.count ? 'bg-leaf-700 text-white' : 'bg-sand-100 text-ink-soft'
					]}
				>
					<span class="block text-xs"
						>{new Intl.DateTimeFormat(getLocale() === 'en' ? 'en-MY' : 'ms-MY', {
							weekday: 'short',
							timeZone: 'UTC'
						}).format(new Date(item.day))}</span
					>
					<span class="block text-lg font-bold">{Number(item.day.slice(8))}</span>
					<span class="sr-only">{m.post_count({ count: item.count })}</span>
				</li>
			{/each}
		</ul>
		<p class="hint">{m.post_week_hint()}</p>
	</section>
	<button type="button" class="btn btn-primary btn-lg w-full sm:w-auto" onclick={() => edit(null)}>
		<Plus size={24} aria-hidden="true" />{m.post_add()}
	</button>
	<Segments
		label={m.urus_view()}
		options={(['idea', 'semak', 'lulus', 'siar'] as const).map((id) => ({
			id,
			label: postLabel(id),
			count: id === 'siar' ? 0 : count(id)
		}))}
		bind:value={view}
	/>
	<Told {act} />
	{#if posts === null}
		{#if !act.failure}<Spinner />{/if}
	{:else}
		<ul class="space-y-3">
			{#each shown as row (row.id)}
				<li class="card space-y-3">
					<div class="flex items-start gap-3">
						<div class="min-w-0 flex-1">
							<h2 class="text-lg leading-snug font-bold">{row.title}</h2>
							<p class="mt-2 flex flex-wrap gap-1.5">
								<span class="tag tag-new">{topicLabel(row.topic)}</span>
								{#each row.platforms as id (id)}<span class="tag">{sourceLabel(id)}</span>{/each}
							</p>
							{#if row.planned_on}<p class="mt-2 text-ink-soft">
									{formatDay(row.planned_on, getLocale(), 'full')}
								</p>{/if}
						</div>
						<button
							type="button"
							class="btn btn-quiet -mt-2 -mr-3 px-3"
							aria-label="{m.common_edit()}: {row.title}"
							onclick={() => edit(row)}
						>
							<Pencil size={22} aria-hidden="true" />
						</button>
					</div>
					{#if row.caption}<p class="rounded-2xl bg-sand-100 px-4 py-3 whitespace-pre-line">
							{row.caption}
						</p>{/if}
					{#if row.remark}<p><strong>{m.post_remark()}:</strong> {row.remark}</p>{/if}
					{#if row.status === 'siar'}
						<p class="flex items-center gap-2 text-ink-soft">
							<Eye size={20} aria-hidden="true" />{m.post_views({ count: row.views })}
						</p>
					{/if}
					<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
						{#if /^https:/.test(row.video_url)}
							<!-- eslint-disable svelte/no-navigation-without-resolve -- an outside address, or resolved above -->
							<a
								class="btn btn-secondary"
								href={row.video_url}
								target="_blank"
								rel="noopener noreferrer">{m.post_watch()}</a
							>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/if}
						{#if row.status === 'idea'}
							<button
								type="button"
								class="btn btn-primary"
								disabled={act.busy}
								onclick={() => step(row, 'semak')}>{m.post_to_check()}</button
							>
						{:else if row.status === 'semak' && office.isStaff}
							<button
								type="button"
								class="btn btn-primary"
								disabled={act.busy}
								onclick={() => step(row, 'lulus')}>{m.post_approve()}</button
							>
							<button type="button" class="btn btn-quiet" onclick={() => edit(row)}
								>{m.post_send_back()}</button
							>
						{:else if row.status === 'lulus'}
							<button
								type="button"
								class="btn btn-secondary"
								onclick={async () => {
									try {
										await navigator.clipboard.writeText(row.caption);
										copied = row.id;
									} catch {
										copied = null;
									}
								}}
								><Copy size={20} aria-hidden="true" />{copied === row.id
									? m.common_copied()
									: m.post_copy_caption()}</button
							>
							<button
								type="button"
								class="btn btn-primary"
								disabled={act.busy}
								onclick={() => step(row, 'siar')}>{m.post_mark_live()}</button
							>
						{/if}
					</div>
				</li>
			{:else}
				<li><Notice>{m.post_empty()}</Notice></li>
			{/each}
		</ul>
	{/if}
</div>

<Sheet title={editId ? m.post_edit() : m.post_add()} bind:open={editing}>
	<form
		class="space-y-5"
		onsubmit={(event) => {
			event.preventDefault();
			void save(status);
		}}
	>
		<Field
			label={m.post_title()}
			placeholder={m.post_title_eg()}
			required
			maxlength={120}
			bind:value={form.title}
		/>
		<Choice
			legend={m.post_topic()}
			options={TOPICS.map((id) => ({ id, label: topicLabel(id) }))}
			columns={3}
			bind:value={form.topic}
		/>
		<fieldset>
			<legend class="label">{m.post_where()}</legend>
			<div class="flex flex-wrap gap-2">
				{#each PLATFORMS as id (id)}
					<label
						class="flex min-h-13 cursor-pointer items-center gap-2.5 rounded-xl border-2 border-sand-300 px-4 font-semibold has-checked:border-brand-700 has-checked:bg-brand-50"
					>
						<input
							type="checkbox"
							class="size-5 accent-brand-700"
							value={id}
							bind:group={form.platforms}
						/>{sourceLabel(id)}
					</label>
				{/each}
			</div>
		</fieldset>
		<Field label={m.post_day()} type="date" bind:value={form.planned_on} />
		<Field label={m.post_caption()} rows={5} maxlength={2200} bind:value={form.caption} />
		<Field
			label={m.post_video()}
			hint={m.post_video_hint()}
			type="url"
			placeholder="https://"
			maxlength={500}
			bind:value={form.video_url}
		/>
		<Field label={m.post_remark()} rows={2} maxlength={500} bind:value={form.remark} />
		{#if status === 'siar'}<Field
				label={m.post_views_label()}
				type="number"
				min={0}
				bind:value={form.views}
			/>{/if}
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
		{#if status === 'semak' && editId}
			<button
				type="button"
				class="btn btn-secondary btn-lg w-full"
				disabled={act.busy}
				onclick={() => save('idea')}>{m.post_send_back()}</button
			>
		{/if}
	</form>
</Sheet>
