<script lang="ts">
	import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import { joinProgram, MineError, openPrograms } from '#lib/academy/mine.js';
	import { clockText } from '#lib/academy/times.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { formatDay } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { OpenProgram } from '#lib/supabase/database.types.js';
	import Notice from './Notice.svelte';
	import Sheet from './Sheet.svelte';
	import Spinner from './Spinner.svelte';

	// Programmes a family can join.
	let programs = $state<OpenProgram[] | null>(null);
	let failed = $state(false);
	let joining = $state<OpenProgram | null>(null);
	let form = $state({ name: '', phone: '', people: 1 as number | null });
	let busy = $state(false);
	let failure = $state<string | null>(null);

	async function load() {
		failed = false;
		try {
			programs = await openPrograms();
		} catch {
			failed = true;
		}
	}
	$effect(() => void load());

	async function join(event: SubmitEvent) {
		event.preventDefault();
		if (!joining) return;
		busy = true;
		failure = null;
		try {
			await joinProgram(joining.id, form.name.trim(), form.phone.trim(), Number(form.people) || 1);
			joining = null;
			await load();
		} catch (error) {
			failure =
				error instanceof MineError && error.code === '54000'
					? m.prog_full()
					: m.common_error_generic();
		}
		busy = false;
	}
</script>

{#if failed}
	<Notice tone="error">{m.urus_err_offline()}</Notice>
{:else if programs === null}
	<Spinner />
{:else}
	<ul class="space-y-3">
		{#each programs as item (item.id)}
			<li class="overflow-hidden rounded-3xl bg-white shadow-[0_1px_3px_rgb(42_13_69/0.10)]">
				<div class="flex items-center gap-4 bg-leaf-900 p-5 text-white">
					<CalendarHeart size={36} aria-hidden="true" />
					<div>
						<p class="text-lg font-semibold">
							{item.ends_on > item.starts_on
								? `${formatDay(item.starts_on, getLocale(), 'short')} – ${formatDay(item.ends_on, getLocale(), 'short')}`
								: formatDay(item.starts_on, getLocale(), 'full')}
						</p>
						<p>{clockText(item)}</p>
					</div>
				</div>
				<div class="space-y-3 p-5">
					<h2 class="text-2xl leading-snug font-bold">{item.title}</h2>
					{#if item.about}<p class="text-lg whitespace-pre-line">{item.about}</p>{/if}
					<p class="text-ink-soft">{item.place}{item.speaker ? `. ${item.speaker}` : ''}</p>
					<p class="flex flex-wrap gap-2">
						<span class="tag tag-good text-base"
							>{item.fee_sen
								? m.prog_each({ amount: formatRM(item.fee_sen) })
								: m.common_free()}</span
						>
						<span class="tag text-base">{m.prog_seats_left({ count: item.seats_left })}</span>
					</p>
					{#if item.joined}
						<p class="flex min-h-14 items-center gap-2 text-lg font-bold text-leaf-700">
							<CircleCheck size={28} aria-hidden="true" />{m.prog_you_joined()}
						</p>
					{:else}
						<button
							type="button"
							class="btn btn-primary btn-lg w-full"
							disabled={item.seats_left <= 0}
							onclick={() => {
								failure = null;
								form = {
									name: learners.active?.display_name ?? '',
									phone: form.phone,
									people: 1
								};
								joining = item;
							}}>{item.seats_left > 0 ? m.prog_join() : m.prog_full()}</button
						>
					{/if}
				</div>
			</li>
		{:else}
			<li><Notice>{m.prog_empty()}</Notice></li>
		{/each}
	</ul>
{/if}

<Sheet
	title={joining?.title ?? ''}
	bind:open={() => joining !== null, (value) => !value && (joining = null)}
>
	{#await import('#lib/ui/JoinProgramForm.svelte') then { default: JoinProgramForm }}<JoinProgramForm
			bind:form
			{busy}
			{failure}
			onsubmit={join}
		/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
</Sheet>
