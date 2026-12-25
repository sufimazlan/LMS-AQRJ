<script lang="ts">
	import { goto } from '$app/navigation';
	import BellOff from '@lucide/svelte/icons/bell-off';
	import { inbox } from '#lib/notify/inbox.svelte.js';
	import { formatDay, formatTime, today } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { NotificationRow } from '#lib/supabase/database.types.js';
	import EmptyState from './EmptyState.svelte';
	import Notice from './Notice.svelte';
	import Spinner from './Spinner.svelte';

	function when(row: NotificationRow): string {
		const day = today(new Date(row.created_at));
		const time = formatTime(row.created_at, getLocale());
		return day === today() ? time : `${formatDay(day, getLocale(), 'short')}, ${time}`;
	}

	async function open(row: NotificationRow) {
		if (!row.read_at) void inbox.markRead([row.id]);
		// Announcements are read right here. The database only stores addresses in this app.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		if (row.kind !== 'pengumuman' && row.kind !== 'sistem') await goto(row.url);
	}
</script>

<div class="space-y-4">
	{#await import('#lib/ui/PushCard.svelte') then { default: PushCard }}<PushCard
			quiet
		/>{:catch}<!-- The page works without it. -->{/await}

	{#if inbox.list === null}
		{#if inbox.failed}<Notice tone="error">{m.urus_err_offline()}</Notice>{:else}<Spinner />{/if}
	{:else if inbox.list.length === 0}
		<EmptyState icon={BellOff} text={m.notify_empty()} />
	{:else}
		{#if inbox.unread > 0}
			<button
				type="button"
				class="btn btn-quiet"
				onclick={() =>
					inbox.markRead(inbox.list!.filter((row) => !row.read_at).map((row) => row.id))}
			>
				{m.notify_mark_all()}
			</button>
		{/if}
		<ul class="divide-y divide-sand-200 overflow-hidden rounded-3xl bg-white shadow-sm">
			{#each inbox.list as row (row.id)}
				<li>
					<button
						type="button"
						class={[
							'flex w-full items-start gap-3 px-4 py-4 text-left hover:bg-sand-50',
							!row.read_at && 'bg-brand-50'
						]}
						onclick={() => open(row)}
					>
						<span
							class={[
								'mt-2 size-3 shrink-0 rounded-full',
								row.read_at ? 'bg-transparent' : 'bg-brand-700'
							]}
						></span>
						<span class="min-w-0 flex-1">
							<span class={['block text-lg leading-snug', !row.read_at && 'font-semibold']}>
								{#if !row.read_at}<span class="sr-only">{m.notify_new()}: </span>{/if}{row.title}
							</span>
							{#if row.body}
								<span class="mt-0.5 block whitespace-pre-line text-ink-soft">{row.body}</span>
							{/if}
							<span class="mt-1 block text-sm text-ink-soft">{when(row)}</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
