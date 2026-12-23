<script lang="ts">
	import { untrack } from 'svelte';
	import type { Direction, TransactionRow, UnitId } from '#lib/supabase/database.types.js';
	import { findSimilar, type EntryValues } from '#lib/office/api.js';
	import {
		categoriesFor,
		categoryLabel,
		METHODS,
		methodLabel,
		UNITS,
		unitLabel
	} from '#lib/office/catalog.js';
	import { addDays, today } from '#lib/office/dates.js';
	import { formatRM, parseRinggit, toField } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { problemText } from './problem.js';

	export type Start = Partial<EntryValues> & {
		/** Other amounts read from a receipt, offered as one-tap choices. */
		amounts?: number[];
	};

	let {
		start = {},
		editing = false,
		locked = false,
		submitLabel = m.urus_save(),
		onsave
	}: {
		start?: Start;
		/** Correcting an old entry: no warning about similar ones. */
		editing?: boolean;
		/** A payment of an invoice: amount, direction and business stay. */
		locked?: boolean;
		submitLabel?: string;
		onsave: (values: EntryValues) => Promise<void>;
	} = $props();

	const now = today();
	const first = untrack(() => start);

	let direction = $state<Direction>(first.direction ?? 'masuk');
	let unit = $state<UnitId>(first.unit_id ?? (office.filter === 'semua' ? 'aqrj' : office.filter));
	let amount = $state(first.amount_sen ? toField(first.amount_sen) : '');
	let category = $state<string | null>(first.category ?? null);
	let method = $state<string | null>(first.method ?? 'tunai');
	let day = $state(first.occurred_on ?? now);
	let party = $state(first.party ?? '');
	let refNo = $state(first.ref_no ?? '');
	let note = $state(first.note ?? '');
	let otherDay = $state(![now, addDays(now, -1)].includes(first.occurred_on ?? now));

	let tried = $state(false);
	let busy = $state(false);
	let failure = $state<string | null>(null);
	let similar = $state<TransactionRow | null>(null);
	// Made once for this form, so pressing Save again never records twice.
	const key = first.client_key ?? crypto.randomUUID();

	const sen = $derived(parseRinggit(amount));
	const categories = $derived(categoriesFor(unit, direction));

	// A category that does not belong to the chosen business or direction is dropped.
	$effect(() => {
		if (category !== null && !categories.includes(category)) category = null;
		if (category === null && categories.length <= 2) category = categories[0];
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		await save(false);
	}

	async function save(sure: boolean) {
		tried = true;
		failure = null;
		if (sen === null || category === null || method === null) {
			document.getElementById(sen === null ? 'amount' : 'category')?.scrollIntoView({
				behavior: 'smooth',
				block: 'center'
			});
			return;
		}

		busy = true;
		const values: EntryValues = {
			client_key: key,
			unit_id: unit,
			direction,
			amount_sen: sen,
			category,
			method,
			occurred_on: day,
			party,
			ref_no: refNo,
			note,
			source: first.source ?? 'taip',
			receipt_path: first.receipt_path ?? null
		};

		try {
			if (!sure && !editing) {
				similar = (await findSimilar(values).catch(() => []))[0] ?? null;
				if (similar) return;
			}
			similar = null;
			await onsave(values);
		} catch (error) {
			failure = problemText(error);
		} finally {
			busy = false;
		}
	}
</script>

<form onsubmit={submit} class="space-y-6" novalidate>
	<fieldset disabled={locked} class={['space-y-6', locked && 'opacity-60']}>
		<Choice
			legend={m.urus_direction()}
			options={[
				{ id: 'masuk', label: m.urus_money_in() },
				{ id: 'keluar', label: m.urus_money_out() }
			]}
			bind:value={direction}
		/>

		<div id="amount">
			<label for="amount-field" class="label">{m.urus_amount()}</label>
			<div
				class={[
					'flex items-center rounded-2xl border-2 bg-white px-4 focus-within:border-brand-700',
					tried && sen === null ? 'border-red-700' : 'border-sand-300'
				]}
			>
				<span class="text-2xl font-bold text-ink-soft">RM</span>
				<input
					id="amount-field"
					class="w-full min-w-0 bg-transparent py-3 pl-3 text-4xl font-bold tabular-nums outline-none"
					inputmode="decimal"
					autocomplete="off"
					placeholder="0.00"
					bind:value={amount}
					aria-invalid={tried && sen === null}
					aria-describedby="amount-error"
				/>
			</div>
			<p id="amount-error" class="error-text">
				{#if tried && sen === null}{m.urus_amount_error()}{/if}
			</p>
			{#if start.amounts && start.amounts.length > 0}
				<p class="hint">{m.urus_scan_other_amounts()}</p>
				<div class="mt-2 flex flex-wrap gap-2">
					{#each start.amounts as option (option)}
						<button
							type="button"
							class="btn btn-secondary px-4 tabular-nums"
							onclick={() => (amount = toField(option))}>{formatRM(option)}</button
						>
					{/each}
				</div>
			{/if}
		</div>

		<Choice
			legend={m.urus_business()}
			options={UNITS.map((id) => ({ id, label: unitLabel(id) }))}
			bind:value={unit}
		/>
	</fieldset>

	<div id="category">
		<Choice
			legend={direction === 'masuk' ? m.urus_cat_in() : m.urus_cat_out()}
			options={categories.map((id) => ({ id, label: categoryLabel(id) }))}
			columns={3}
			bind:value={category}
		/>
		{#if tried && category === null}<p class="error-text">{m.urus_cat_error()}</p>{/if}
	</div>

	<Choice
		legend={m.urus_method()}
		options={METHODS.map((id) => ({ id, label: methodLabel(id) }))}
		columns={3}
		bind:value={method}
	/>

	<fieldset>
		<legend class="label">{m.urus_date()}</legend>
		<div class="grid grid-cols-3 gap-2">
			{#each [{ day: now, label: m.urus_today() }, { day: addDays(now, -1), label: m.urus_yesterday() }] as option (option.day)}
				<label class="choice">
					<input
						type="radio"
						name="day"
						class="sr-only"
						checked={!otherDay && day === option.day}
						onchange={() => {
							day = option.day;
							otherDay = false;
						}}
					/>
					{option.label}
				</label>
			{/each}
			<label class="choice">
				<input
					type="radio"
					name="day"
					class="sr-only"
					checked={otherDay}
					onchange={() => (otherDay = true)}
				/>
				{m.urus_other_day()}
			</label>
		</div>
		{#if otherDay}
			<label for="day" class="sr-only">{m.urus_date()}</label>
			<input
				id="day"
				type="date"
				class="field mt-2 min-h-14 text-lg"
				min={addDays(now, -730)}
				max={now}
				required
				bind:value={day}
			/>
		{/if}
	</fieldset>

	<div>
		<label for="party" class="label">
			{direction === 'masuk' ? m.urus_from_who() : m.urus_to_who()}
		</label>
		<input
			id="party"
			class="field min-h-14 text-lg"
			maxlength="120"
			autocomplete="off"
			bind:value={party}
		/>
	</div>

	<details class="card" open={refNo !== '' || note !== ''}>
		<summary class="cursor-pointer text-lg font-semibold">{m.urus_more_fields()}</summary>
		<div class="mt-4 space-y-4">
			<div>
				<label for="ref" class="label">{m.urus_ref()}</label>
				<input id="ref" class="field" maxlength="60" autocomplete="off" bind:value={refNo} />
			</div>
			<div>
				<label for="note" class="label">{m.urus_note()}</label>
				<textarea id="note" class="field py-3" rows="3" maxlength="500" bind:value={note}
				></textarea>
			</div>
		</div>
	</details>

	{#if failure}<Notice tone="error">{failure}</Notice>{/if}

	{#if similar}
		<Notice title={m.urus_similar_title()}>
			<p>
				{m.urus_similar_body({
					amount: formatRM(similar.amount_sen),
					party: similar.party || categoryLabel(similar.category)
				})}
			</p>
			<div class="mt-3 grid gap-2 sm:grid-cols-2">
				<button
					type="button"
					class="btn btn-secondary btn-lg"
					disabled={busy}
					onclick={() => save(true)}
				>
					{m.urus_similar_save()}
				</button>
				<button type="button" class="btn btn-quiet btn-lg" onclick={() => (similar = null)}>
					{m.urus_similar_back()}
				</button>
			</div>
		</Notice>
	{:else}
		<button type="submit" class="btn btn-primary btn-lg min-h-16 w-full text-xl" disabled={busy}>
			{busy ? m.urus_saving() : submitLabel}
		</button>
	{/if}
</form>
