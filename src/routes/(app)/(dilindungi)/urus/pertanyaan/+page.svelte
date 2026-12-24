<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Copy from '@lucide/svelte/icons/copy';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import type { EnquiryRow, EnquiryStatus } from '#lib/supabase/database.types.js';
	import { enquiryLabel, ENQUIRY_STEPS, sourceLabel, SOURCES } from '#lib/academy/labels.js';
	import { enquiryToStudent, listEnquiries, saveRow } from '#lib/academy/staff.js';
	import { addDays, formatDay, today } from '#lib/office/dates.js';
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
	import WhatsApp from '#lib/ui/WhatsApp.svelte';

	const act = new Act();
	let rows = $state<EnquiryRow[] | null>(null);
	let view = $state<'buka' | 'daftar' | 'tutup' | 'sumber'>('buka');
	let editing = $state(false);
	let editId = $state<string | null>(null);
	let copied = $state<string | null>(null);

	const blank = {
		name: '',
		phone: '',
		who: 'anak' as EnquiryRow['who'],
		age: null as number | null,
		interest: '',
		source: 'whatsapp',
		status: 'baharu' as EnquiryStatus,
		follow_on: today() as string | null,
		note: ''
	};
	let form = $state({ ...blank });

	const isOpen = (row: EnquiryRow) => row.status !== 'daftar' && row.status !== 'tutup';
	const due = (row: EnquiryRow) => row.status === 'baharu' || (row.follow_on ?? '9') <= today();
	const open = $derived(
		(rows ?? [])
			.filter(isOpen)
			.sort(
				(a, b) =>
					Number(due(b)) - Number(due(a)) || (a.follow_on ?? '9').localeCompare(b.follow_on ?? '9')
			)
	);
	const shown = $derived(
		view === 'buka' ? open : (rows ?? []).filter((row) => row.status === view)
	);
	const bySource = $derived(
		SOURCES.map((id) => {
			const all = (rows ?? []).filter((row) => row.source === id);
			return { id, all: all.length, joined: all.filter((row) => row.status === 'daftar').length };
		})
			.filter((item) => item.all > 0)
			.sort((a, b) => b.all - a.all)
	);
	const most = $derived(Math.max(1, ...bySource.map((item) => item.all)));

	const load = () => act.run(async () => (rows = await listEnquiries()));
	$effect(() => void load());

	function edit(row: EnquiryRow | null) {
		editId = row?.id ?? null;
		form = row ? { ...row } : { ...blank };
		editing = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const { name, phone, who, age, interest, source, status, follow_on, note } = form;
		if (
			await act.run(async () => {
				await saveRow('enquiries', editId, {
					name: name.trim(),
					phone: phone.trim(),
					who,
					age: age || null,
					interest: interest.trim(),
					source,
					status,
					follow_on: follow_on || null,
					note: note.trim()
				});
				rows = await listEnquiries();
			}, m.urus_saved())
		)
			editing = false;
	}

	/** Each step sets the next day to follow up, so nobody is forgotten. */
	const step = (row: EnquiryRow, status: EnquiryStatus) =>
		act.run(async () => {
			await saveRow('enquiries', row.id, {
				status,
				follow_on: status === 'tutup' ? null : addDays(today(), status === 'dihubungi' ? 2 : 3)
			});
			rows = await listEnquiries();
		});

	const link = (source: string) =>
		`${new URL(resolve('/(app)/daftar'), window.location.origin).href}?dari=${source}`;
	async function copy(source: string) {
		try {
			await navigator.clipboard.writeText(link(source));
			copied = source;
		} catch {
			copied = null;
		}
	}
</script>

<svelte:head><title>{m.menu_enquiries()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead title={m.menu_enquiries()} />
	<button type="button" class="btn btn-primary btn-lg w-full sm:w-auto" onclick={() => edit(null)}>
		<Plus size={24} aria-hidden="true" />{m.enq_add()}
	</button>
	<Segments
		label={m.urus_view()}
		options={[
			{ id: 'buka', label: m.enq_tab_open(), count: open.filter(due).length },
			{ id: 'daftar', label: m.enq_joined() },
			{ id: 'tutup', label: m.enq_closed() },
			{ id: 'sumber', label: m.enq_tab_source() }
		]}
		bind:value={view}
	/>
	<Told {act} />

	{#if rows === null}
		{#if !act.failure}<Spinner />{/if}
	{:else if view === 'sumber'}
		<section class="card">
			<h2 class="text-xl font-bold">{m.enq_where_from()}</h2>
			<ul class="mt-4 space-y-4">
				{#each bySource as item (item.id)}
					<li>
						<div class="flex justify-between gap-3">
							<span class="font-semibold">{sourceLabel(item.id)}</span>
							<span class="text-ink-soft"
								>{m.enq_source_line({ all: item.all, joined: item.joined })}</span
							>
						</div>
						<div class="mt-1.5 h-4 rounded-full bg-sand-100" aria-hidden="true">
							<div
								class="flex h-full overflow-hidden rounded-full bg-brand-300"
								style:width="{(item.all / most) * 100}%"
							>
								<div class="bg-leaf-700" style:width="{(item.joined / item.all) * 100}%"></div>
							</div>
						</div>
					</li>
				{:else}
					<li class="text-ink-soft">{m.enq_empty()}</li>
				{/each}
			</ul>
		</section>
		<section class="card">
			<h2 class="text-xl font-bold">{m.enq_links()}</h2>
			<p class="mt-1 text-ink-soft">{m.enq_links_hint()}</p>
			<ul class="mt-3 divide-y divide-sand-200">
				{#each ['tiktok', 'facebook', 'instagram', 'youtube', 'poster', 'kawan'] as source (source)}
					<li class="flex flex-wrap items-center gap-2 py-2">
						<span class="min-w-0 flex-1">
							<span class="block font-semibold">{sourceLabel(source)}</span>
							<span class="block text-sm break-all text-ink-soft select-all">{link(source)}</span>
						</span>
						<button type="button" class="btn btn-quiet" onclick={() => copy(source)}>
							<Copy size={20} aria-hidden="true" />{copied === source
								? m.common_copied()
								: m.common_copy()}
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<ul class="space-y-3">
			{#each shown as row (row.id)}
				<li class="card space-y-4">
					<div class="flex items-start gap-3">
						<div class="min-w-0 flex-1">
							<h2 class="text-lg leading-snug font-bold">{row.name}</h2>
							<p class="text-ink-soft">{row.phone}</p>
							<p class="mt-1">
								{row.who === 'diri'
									? m.enq_for_self()
									: row.who === 'anak'
										? m.enq_for_child()
										: m.enq_for_family()}{row.age
									? `, ${m.people_age({ age: row.age })}`
									: ''}{row.interest ? `. ${row.interest}` : ''}
							</p>
							{#if row.note}<p class="mt-2 rounded-2xl bg-sand-100 px-4 py-2 whitespace-pre-line">
									{row.note}
								</p>{/if}
							<p class="mt-2 flex flex-wrap gap-2">
								<span
									class={[
										'tag',
										row.status === 'daftar' ? 'tag-good' : row.status === 'baharu' && 'tag-new'
									]}>{enquiryLabel(row.status)}</span
								>
								<span class="tag">{sourceLabel(row.source)}</span>
								{#if isOpen(row) && row.follow_on}
									<span class={['tag', due(row) && 'tag-bad']}>
										{due(row)
											? m.enq_due_today()
											: m.enq_due_on({ day: formatDay(row.follow_on, getLocale(), 'short') })}
									</span>
								{/if}
							</p>
						</div>
						<button
							type="button"
							class="btn btn-quiet -mt-2 -mr-3 px-3"
							aria-label="{m.common_edit()}: {row.name}"
							onclick={() => edit(row)}
						>
							<Pencil size={22} aria-hidden="true" />
						</button>
					</div>
					{#if isOpen(row)}
						<WhatsApp
							phone={row.phone}
							text={row.status === 'baharu'
								? m.wa_enquiry_first({ name: row.name }, { locale: 'ms' })
								: m.wa_enquiry_again({ name: row.name }, { locale: 'ms' })}
							label={m.enq_reply()}
							onopen={() => row.status === 'baharu' && void step(row, 'dihubungi')}
						/>
						<div class="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
							{#if row.status !== 'cubaan'}
								<button
									type="button"
									class="btn btn-secondary"
									disabled={act.busy}
									onclick={() => step(row, 'cubaan')}>{m.enq_to_trial()}</button
								>
							{/if}
							<button
								type="button"
								class="btn btn-primary"
								disabled={act.busy}
								onclick={() =>
									act.run(async () => {
										const id = await enquiryToStudent(row.id);
										// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
										await goto(`${resolve('/(app)/(dilindungi)/urus/pelajar')}?id=${id}`);
									})}>{m.enq_to_student()}</button
							>
							<button
								type="button"
								class="btn btn-quiet"
								disabled={act.busy}
								onclick={() => step(row, 'tutup')}>{m.enq_closed()}</button
							>
						</div>
					{/if}
				</li>
			{:else}
				<li><Notice>{m.enq_empty()}</Notice></li>
			{/each}
		</ul>
	{/if}
</div>

<Sheet title={editId ? m.enq_edit() : m.enq_add()} bind:open={editing}>
	<form class="space-y-5" onsubmit={save}>
		<Field
			label={m.urus_customer_name()}
			required
			maxlength={80}
			autocomplete="off"
			bind:value={form.name}
		/>
		<Field
			label={m.people_phone()}
			type="tel"
			required
			pattern="[0-9+ \-]{'{8,20}'}"
			placeholder="012-345 6789"
			bind:value={form.phone}
		/>
		<Choice
			legend={m.enq_who()}
			options={[
				{ id: 'anak', label: m.enq_for_child() },
				{ id: 'diri', label: m.enq_for_self() },
				{ id: 'keluarga', label: m.enq_for_family() }
			]}
			columns={3}
			bind:value={form.who}
		/>
		<Field label={m.people_age_label()} type="number" min={3} max={100} bind:value={form.age} />
		<Field
			label={m.enq_interest()}
			placeholder={m.enq_interest_eg()}
			maxlength={200}
			bind:value={form.interest}
		/>
		<Choice
			legend={m.enq_source()}
			options={SOURCES.map((id) => ({ id, label: sourceLabel(id) }))}
			columns={3}
			bind:value={form.source}
		/>
		{#if editId}
			<Choice
				legend={m.enq_status()}
				options={ENQUIRY_STEPS.map((id) => ({ id, label: enquiryLabel(id) }))}
				columns={3}
				bind:value={form.status}
			/>
		{/if}
		<Field label={m.enq_follow_on()} type="date" bind:value={form.follow_on} />
		<Field label={m.urus_note()} rows={3} maxlength={1000} bind:value={form.note} />
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
	</form>
</Sheet>
