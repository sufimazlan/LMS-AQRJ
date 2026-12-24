<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import type { ProgramKind, ProgramRow, SignupRow } from '#lib/supabase/database.types.js';
	import { clockText, programKind } from '#lib/academy/labels.js';
	import {
		changeSignup,
		listPrograms,
		listSignups,
		paySignup,
		saveRow
	} from '#lib/academy/staff.js';
	import { addDays, formatDay, today } from '#lib/office/dates.js';
	import { formatRM, parseRinggit, toField } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Arch from '#lib/ui/Arch.svelte';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import PaySheet from '#lib/ui/office/PaySheet.svelte';
	import Switch from '#lib/ui/office/Switch.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';
	import WhatsApp from '#lib/ui/WhatsApp.svelte';

	const here = resolve('/(app)/(dilindungi)/urus/program');
	const KINDS: ProgramKind[] = ['kuliah', 'cuti_sekolah', 'kem', 'lain'];
	const act = new Act();
	let programs = $state<ProgramRow[] | null>(null);
	let signups = $state<SignupRow[] | null>(null);
	let paying = $state<SignupRow | null>(null);
	let editing = $state(false);
	let editId = $state<string | null>(null);

	const fresh = () => ({
		title: '',
		kind: 'kuliah' as ProgramKind,
		about: '',
		speaker: '',
		place: 'AQRJ, Taman Sejati, Sitiawan',
		starts_on: addDays(today(), 14),
		ends_on: addDays(today(), 14),
		starts: '09:00',
		ends: '11:00',
		capacity: 50 as number | null,
		fee: '',
		published: true,
		cancelled: false
	});
	let form = $state(fresh());

	const openId = $derived(page.url.searchParams.get('id'));
	const program = $derived(programs?.find((row) => row.id === openId));
	const coming = $derived((programs ?? []).filter((row) => row.ends_on >= today()).reverse());
	const past = $derived((programs ?? []).filter((row) => row.ends_on < today()));
	const people = $derived((signups ?? []).reduce((sum, row) => sum + row.people, 0));
	const came = $derived(
		(signups ?? []).filter((row) => row.came).reduce((sum, row) => sum + row.people, 0)
	);

	const load = () => act.run(async () => (programs = await listPrograms()));
	$effect(() => void load());
	$effect(() => {
		const id = openId;
		signups = null;
		if (id) void act.run(async () => (signups = await listSignups(id)));
	});

	const when = (row: ProgramRow) =>
		row.ends_on > row.starts_on
			? `${formatDay(row.starts_on, getLocale(), 'short')} – ${formatDay(row.ends_on, getLocale(), 'short')}`
			: formatDay(row.starts_on, getLocale(), 'full');

	function edit(row: ProgramRow | null) {
		editId = row?.id ?? null;
		form = row
			? {
					...row,
					starts: row.starts.slice(0, 5),
					ends: row.ends.slice(0, 5),
					fee: row.fee_sen ? toField(row.fee_sen) : ''
				}
			: fresh();
		editing = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const fee = form.fee.trim() ? parseRinggit(form.fee) : 0;
		if (fee === null) return void (act.failure = m.urus_amount_error());
		const {
			title,
			kind,
			about,
			speaker,
			place,
			starts_on,
			ends_on,
			starts,
			ends,
			published,
			cancelled
		} = form;
		const worked = await act.run(async () => {
			const id = await saveRow('programs', editId, {
				title: title.trim(),
				kind,
				about: about.trim(),
				speaker: speaker.trim(),
				place: place.trim(),
				starts_on,
				ends_on: ends_on < starts_on ? starts_on : ends_on,
				starts,
				ends,
				capacity: Number(form.capacity) || 50,
				fee_sen: fee,
				published,
				...(editId ? { cancelled } : {})
			});
			programs = await listPrograms();
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
			await goto(`${here}?id=${id}`, { replace: true });
		}, m.urus_saved());
		if (worked) editing = false;
	}

	const invite = (row: ProgramRow) =>
		m.wa_program(
			{
				title: row.title,
				day: formatDay(row.starts_on, 'ms', 'full'),
				time: clockText(row),
				place: row.place,
				link: `${new URL(resolve('/(app)/daftar'), window.location.origin).href}?dari=whatsapp`
			},
			{ locale: 'ms' }
		);
</script>

<svelte:head><title>{program?.title ?? m.menu_programs()} · AQRJ</title></svelte:head>

{#snippet card(row: ProgramRow)}
	<li>
		<a href="{here}?id={row.id}" class="row">
			<Arch icon={CalendarHeart} tone={row.ends_on < today() ? 'soft' : 'leaf'} />
			<span class="min-w-0 flex-1">
				<span class="block text-lg leading-snug font-semibold">{row.title}</span>
				<span class="block text-sm text-ink-soft">{when(row)}</span>
				<span class="mt-1 flex flex-wrap gap-1.5">
					<span class="tag">{programKind(row.kind)}</span>
					{#if row.cancelled}<span class="tag tag-bad">{m.prog_cancelled()}</span>
					{:else if !row.published}<span class="tag tag-new">{m.prog_draft()}</span>{/if}
				</span>
			</span>
			<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
		</a>
	</li>
{/snippet}

{#if program}
	<div class="mx-auto max-w-3xl space-y-5">
		<PageHead title={program.title} back={here} />
		<Told {act} />
		<section class="rounded-3xl bg-leaf-900 p-6 text-white">
			<div class="flex items-start justify-between gap-3">
				<p class="text-xl font-bold">{when(program)}</p>
				<button
					type="button"
					class="btn -mt-2 -mr-3 hover:bg-white/10"
					onclick={() => edit(program)}
				>
					<Pencil size={20} aria-hidden="true" />{m.common_edit()}
				</button>
			</div>
			<p class="mt-1 text-lg">{clockText(program)}</p>
			<p>{program.place}</p>
			{#if program.speaker}<p>{program.speaker}</p>{/if}
			<div class="mt-4 grid grid-cols-3 gap-3 border-t border-white/20 pt-4">
				<p><span class="block text-3xl font-bold tabular-nums">{people}</span>{m.prog_joined()}</p>
				<p>
					<span class="block text-3xl font-bold tabular-nums"
						>{Math.max(0, program.capacity - people)}</span
					>{m.prog_left()}
				</p>
				<p><span class="block text-3xl font-bold tabular-nums">{came}</span>{m.prog_came()}</p>
			</div>
		</section>
		{#if program.about}<p class="card whitespace-pre-line">{program.about}</p>{/if}
		{#if !program.cancelled && program.published && program.ends_on >= today()}
			<a
				href="https://wa.me/?text={encodeURIComponent(invite(program))}"
				target="_blank"
				rel="noopener"
				class="btn btn-lg w-full bg-leaf-700 text-white hover:bg-leaf-800">{m.prog_invite()}</a
			>
		{/if}

		<section>
			<h2 class="mb-2 text-xl font-bold">{m.prog_people()}</h2>
			{#if signups === null}
				{#if !act.failure}<Spinner />{/if}
			{:else}
				<ul class="space-y-3">
					{#each signups as row (row.id)}
						<li class="card space-y-3">
							<div class="flex items-start justify-between gap-3">
								<div>
									<p class="text-lg leading-snug font-bold">{row.name}</p>
									<p class="text-ink-soft">
										{m.prog_people_count({ count: row.people })}, {row.phone}
									</p>
								</div>
								{#if program.fee_sen > 0}
									<span class={['tag', row.transaction_id ? 'tag-good' : 'tag-bad']}>
										{row.transaction_id
											? m.urus_doc_paid()
											: formatRM(program.fee_sen * row.people)}
									</span>
								{/if}
							</div>
							<Switch
								label={m.prog_came()}
								bind:checked={
									() => row.came,
									(value) =>
										void act.run(async () => {
											await changeSignup(row.id, { came: value });
											row.came = value;
										})
								}
							/>
							<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
								{#if program.fee_sen > 0 && !row.transaction_id}
									<button type="button" class="btn btn-primary" onclick={() => (paying = row)}
										>{m.fee_paid_button()}</button
									>
								{/if}
								<WhatsApp
									quiet
									phone={row.phone}
									text={program.ends_on < today()
										? m.wa_program_thanks(
												{ name: row.name, title: program.title },
												{ locale: 'ms' }
											)
										: m.wa_program_remind(
												{
													name: row.name,
													title: program.title,
													day: formatDay(program.starts_on, 'ms', 'full'),
													time: clockText(program),
													place: program.place
												},
												{ locale: 'ms' }
											)}
								/>
							</div>
						</li>
					{:else}
						<li><Notice>{m.prog_nobody()}</Notice></li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
{:else}
	<div class="mx-auto max-w-3xl space-y-5">
		<PageHead title={m.menu_programs()} />
		<button
			type="button"
			class="btn btn-primary btn-lg w-full sm:w-auto"
			onclick={() => edit(null)}
		>
			<Plus size={24} aria-hidden="true" />{m.prog_add()}
		</button>
		<Told {act} />
		{#if programs === null}
			{#if !act.failure}<Spinner />{/if}
		{:else}
			<section>
				<h2 class="mb-2 text-xl font-bold">{m.prog_coming()}</h2>
				{#if coming.length}<ul class="rows">
						{#each coming as row (row.id)}{@render card(row)}{/each}
					</ul>
				{:else}<Notice>{m.prog_empty()}</Notice>{/if}
			</section>
			{#if past.length}
				<section>
					<h2 class="mb-2 text-xl font-bold">{m.prog_past()}</h2>
					<ul class="rows">
						{#each past as row (row.id)}{@render card(row)}{/each}
					</ul>
				</section>
			{/if}
		{/if}
	</div>
{/if}

<PaySheet
	title={m.urus_pay_title()}
	bind:open={() => paying !== null, (value) => !value && (paying = null)}
	detail={paying?.name ?? ''}
	amount={paying && program ? program.fee_sen * paying.people : 0}
	onpay={async (method) => {
		if (!paying || !openId) return;
		await paySignup(paying.id, method);
		signups = await listSignups(openId);
		act.message = m.urus_saved();
	}}
/>

<Sheet title={editId ? m.prog_edit() : m.prog_add()} bind:open={editing}>
	<form class="space-y-5" onsubmit={save}>
		<Choice
			legend={m.prog_kind()}
			options={KINDS.map((id) => ({ id, label: programKind(id) }))}
			bind:value={form.kind}
		/>
		<Field
			label={m.prog_name()}
			placeholder={m.prog_name_eg()}
			required
			maxlength={120}
			bind:value={form.title}
		/>
		<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
			<Field label={m.prog_from()} type="date" required bind:value={form.starts_on} />
			<Field
				label={m.prog_to()}
				type="date"
				required
				min={form.starts_on}
				bind:value={form.ends_on}
			/>
			<Field label={m.prog_starts()} type="time" required bind:value={form.starts} />
			<Field label={m.prog_ends()} type="time" required bind:value={form.ends} />
		</div>
		<Field label={m.prog_speaker()} maxlength={80} bind:value={form.speaker} />
		<Field label={m.class_place()} maxlength={120} bind:value={form.place} />
		<div class="grid grid-cols-2 items-end gap-3">
			<Field
				label={m.prog_seats()}
				type="number"
				min={1}
				max={2000}
				required
				bind:value={form.capacity}
			/>
			<Field
				label={m.prog_fee()}
				inputmode="decimal"
				placeholder={m.common_free()}
				bind:value={form.fee}
			/>
		</div>
		<Field label={m.prog_about()} rows={4} maxlength={1000} bind:value={form.about} />
		<Switch label={m.prog_publish()} hint={m.prog_publish_hint()} bind:checked={form.published} />
		{#if editId}<Switch label={m.prog_cancel()} bind:checked={form.cancelled} />{/if}
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
	</form>
</Sheet>
