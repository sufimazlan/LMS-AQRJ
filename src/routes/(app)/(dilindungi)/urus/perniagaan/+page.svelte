<script lang="ts">
	import { resolve } from '$app/paths';
	import type { BusinessUnitRow, UnitId } from '#lib/supabase/database.types.js';
	import { saveUnit } from '#lib/office/api.js';
	import { UNITS, unitLabel } from '#lib/office/catalog.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import Spinner from '#lib/ui/Spinner.svelte';

	type Field = keyof Omit<
		BusinessUnitRow,
		'id' | 'short_name' | 'doc_prefix' | 'sort' | 'updated_at'
	>;

	const fields: {
		id: Field;
		label: string;
		long?: boolean;
		max: number;
		mode?: 'tel' | 'numeric';
	}[] = [
		{ id: 'name', label: m.urus_biz_name(), max: 80 },
		{ id: 'address', label: m.urus_address(), long: true, max: 200 },
		{ id: 'phone', label: m.urus_phone(), max: 60, mode: 'tel' },
		{ id: 'email', label: m.signin_email_label(), max: 120 },
		{ id: 'bank_name', label: m.urus_bank_name(), max: 60 },
		{ id: 'bank_account_name', label: m.urus_bank_holder(), max: 120 },
		{ id: 'bank_account_no', label: m.urus_bank_number(), max: 34, mode: 'numeric' },
		{ id: 'quote_terms', label: m.urus_quote_terms(), long: true, max: 1500 },
		{ id: 'invoice_terms', label: m.urus_invoice_terms(), long: true, max: 1500 }
	];

	let unit = $state<UnitId>('aqrj');
	let values = $state<Record<Field, string> | null>(null);
	let saved = $state(false);
	let failure = $state<string | null>(null);
	let busy = $state(false);

	$effect(() => {
		const current = office.unit(unit);
		values = current
			? (Object.fromEntries(fields.map((field) => [field.id, current[field.id]])) as Record<
					Field,
					string
				>)
			: null;
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!values) return;
		busy = true;
		saved = false;
		failure = null;
		try {
			await saveUnit(unit, $state.snapshot(values));
			await office.loadUnits();
			saved = true;
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}
</script>

<svelte:head><title>{m.urus_business_settings()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-5">
	<PageHead title={m.urus_business_settings()} back={resolve('/(app)/(dilindungi)/urus/lagi')} />
	{#if !office.isSuper}
		<Notice>{m.urus_super_only()}</Notice>
	{:else}
		<Choice
			legend={m.urus_business()}
			options={UNITS.map((id) => ({ id, label: unitLabel(id) }))}
			bind:value={unit}
			onchange={() => (saved = false)}
		/>
		<p class="text-ink-soft">{m.urus_biz_hint()}</p>

		{#if values}
			<form class="card space-y-4" onsubmit={save}>
				{#each fields as field (field.id)}
					<div>
						<label for={field.id} class="label">{field.label}</label>
						{#if field.long}
							<textarea
								id={field.id}
								class="field py-3 text-lg"
								rows={field.max > 500 ? 5 : 2}
								maxlength={field.max}
								bind:value={values[field.id]}></textarea>
						{:else}
							<input
								id={field.id}
								class="field min-h-14 text-lg"
								maxlength={field.max}
								inputmode={field.mode}
								autocomplete="off"
								bind:value={values[field.id]}
							/>
						{/if}
					</div>
				{/each}
				{#if failure}<Notice tone="error">{failure}</Notice>{/if}
				{#if saved}<Notice tone="success">{m.urus_saved()}</Notice>{/if}
				<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}>
					{busy ? m.urus_saving() : m.urus_save()}
				</button>
			</form>
		{:else}
			<Spinner />
		{/if}
	{/if}
</div>
