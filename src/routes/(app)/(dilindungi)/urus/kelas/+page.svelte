<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import Users from '@lucide/svelte/icons/users';
	import type { ClassRow, EnrolmentRow } from '#lib/supabase/database.types.js';
	import { clockText, dayName, daysText, daysUntil, WEEK } from '#lib/academy/times.js';
	import { listClasses, listEnrolments, saveRow } from '#lib/academy/staff.js';
	import { formatRM, parseRinggit, toField } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import Switch from '#lib/ui/office/Switch.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const here = resolve('/(app)/(dilindungi)/urus/kelas');
	const act = new Act();
	let classes = $state<ClassRow[] | null>(null);
	let enrolments = $state<EnrolmentRow[]>([]);
	let editing = $state(false);
	let editId = $state<string | null>(null);

	const blank = {
		name: '',
		teacher_name: '',
		days: [] as number[],
		starts: '17:00',
		ends: '18:00',
		place: '',
		meet_url: '',
		capacity: 10 as number | null,
		fee: '',
		active: true
	};
	let form = $state({ ...blank });

	const open = $derived(classes?.find((item) => item.id === page.url.searchParams.get('id')));
	const active = $derived(
		(classes ?? [])
			.filter((item) => item.active)
			.sort((a, b) => daysUntil(a.days) - daysUntil(b.days) || a.starts.localeCompare(b.starts))
	);
	const stopped = $derived((classes ?? []).filter((item) => !item.active));
	const count = (id: string) => enrolments.filter((row) => row.class_id === id).length;

	const load = () =>
		act.run(async () => {
			[classes, enrolments] = await Promise.all([listClasses(), listEnrolments()]);
		});
	$effect(() => void load());

	function edit(item: ClassRow | null) {
		editId = item?.id ?? null;
		form = item
			? {
					...item,
					days: [...item.days],
					starts: item.starts.slice(0, 5),
					ends: item.ends.slice(0, 5),
					fee: item.fee_sen ? toField(item.fee_sen) : ''
				}
			: { ...blank, days: [] };
		editing = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const values = {
			name: form.name.trim(),
			teacher_name: form.teacher_name.trim(),
			days: form.days,
			starts: form.starts,
			ends: form.ends,
			place: form.place.trim(),
			meet_url: form.meet_url.trim(),
			capacity: Number(form.capacity),
			fee_sen: parseRinggit(form.fee) ?? 0,
			...(editId ? { active: form.active } : {})
		};
		if (
			await act.run(async () => {
				const id = await saveRow('classes', editId, values);
				await load();
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
				if (!editId) await goto(`${here}?id=${id}`);
			}, m.urus_saved())
		)
			editing = false;
	}
</script>

<svelte:head><title>{open?.name ?? m.menu_classes()} · AQRJ</title></svelte:head>

{#snippet item(row: ClassRow)}
	{@const wait = daysUntil(row.days)}
	<li>
		<a href="{here}?id={row.id}" class="card flex h-full items-start gap-4 hover:bg-brand-50">
			<span
				class={[
					'arch flex h-17 w-14 shrink-0 items-end justify-center pb-2.5 text-center text-sm leading-tight font-bold',
					row.active && wait === 0 ? 'bg-leaf-700 text-white' : 'bg-brand-100 text-brand-800'
				]}
			>
				{row.active && wait === 0 ? m.class_now() : dayName(row.days[0] ?? 0, true)}
			</span>
			<span class="min-w-0 flex-1">
				<span class="block text-lg leading-snug font-bold">{row.name}</span>
				<span class="mt-1 block text-ink-soft">{daysText(row.days)}</span>
				<span class="block text-ink-soft">{clockText(row)}</span>
				<span class="mt-2 flex flex-wrap gap-2">
					<span class="tag"
						><Users size={16} aria-hidden="true" />{count(row.id)}/{row.capacity}</span
					>
					<span class="tag"
						>{row.fee_sen ? m.class_fee({ amount: formatRM(row.fee_sen) }) : m.common_free()}</span
					>
				</span>
			</span>
			<ChevronRight size={22} class="mt-1 shrink-0 text-ink-soft" aria-hidden="true" />
		</a>
	</li>
{/snippet}

{#if open}
	{#await import('#lib/ui/office/ClassRoom.svelte') then { default: ClassRoom }}<ClassRoom
			room={open}
			back={here}
			onedit={() => edit(open)}
			onchange={load}
		/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}
{:else}
	<PageHead title={m.menu_classes()} />
	<div class="space-y-5">
		<button
			type="button"
			class="btn btn-primary btn-lg w-full sm:w-auto"
			onclick={() => edit(null)}
		>
			<Plus size={24} aria-hidden="true" />{m.class_add()}
		</button>
		<Told {act} />
		{#if classes === null}
			{#if !act.failure}<Spinner />{/if}
		{:else if active.length === 0}
			<Notice title={m.class_empty_title()}>{m.class_empty_body()}</Notice>
		{:else}
			<ul class="grid gap-4 md:grid-cols-2">
				{#each active as row (row.id)}{@render item(row)}{/each}
			</ul>
		{/if}
		{#if stopped.length}
			<details>
				<summary class="btn btn-quiet">{m.class_stopped({ count: stopped.length })}</summary>
				<ul class="mt-3 grid gap-4 md:grid-cols-2">
					{#each stopped as row (row.id)}{@render item(row)}{/each}
				</ul>
			</details>
		{/if}
	</div>
{/if}

<Sheet title={editId ? m.class_edit() : m.class_add()} bind:open={editing}>
	<form class="space-y-5" onsubmit={save}>
		<Field
			label={m.class_name()}
			placeholder={m.class_name_eg()}
			required
			minlength={2}
			maxlength={80}
			bind:value={form.name}
		/>
		<fieldset>
			<legend class="label">{m.class_days()}</legend>
			<div class="grid grid-cols-4 gap-2">
				{#each WEEK as day (day)}
					<label class="choice px-1">
						<input type="checkbox" class="sr-only" value={day} bind:group={form.days} />
						{dayName(day, true)}
					</label>
				{/each}
			</div>
		</fieldset>
		<div class="grid grid-cols-2 gap-3">
			<Field label={m.urus_time_from()} type="time" required bind:value={form.starts} />
			<Field
				label={m.urus_time_to()}
				type="time"
				required
				min={form.starts}
				bind:value={form.ends}
			/>
		</div>
		<div class="grid grid-cols-2 gap-3">
			<Field
				label={m.class_fee_month()}
				inputmode="decimal"
				placeholder="0"
				bind:value={form.fee}
			/>
			<Field
				label={m.class_places()}
				type="number"
				min={1}
				max={200}
				required
				bind:value={form.capacity}
			/>
		</div>
		<Field label={m.class_teacher()} maxlength={80} bind:value={form.teacher_name} />
		<Field label={m.class_place()} maxlength={120} bind:value={form.place} />
		<Field
			label={m.class_link()}
			hint={m.class_link_hint()}
			type="url"
			pattern="https://.*"
			placeholder="https://"
			maxlength={300}
			bind:value={form.meet_url}
		/>
		{#if editId}<Switch label={m.class_running()} bind:checked={form.active} />{/if}
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button
			type="submit"
			class="btn btn-primary btn-lg w-full"
			disabled={act.busy || form.days.length === 0}
		>
			{m.urus_save()}
		</button>
	</form>
</Sheet>
