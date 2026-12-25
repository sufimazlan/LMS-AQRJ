<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Check from '@lucide/svelte/icons/check';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import type { DocKind, DocumentRow, UnitId } from '#lib/supabase/database.types.js';
	import { getDocument, listDocuments, saveDocument, type DocValues } from '#lib/office/api.js';
	import { cleaningItems, rentalItems, taskLabel } from '#lib/office/calculator.js';
	import { categoriesFor, categoryLabel, UNITS, unitLabel } from '#lib/office/catalog.js';
	import { addDays, daysBetween, isWeekend, today } from '#lib/office/dates.js';
	import { formatRM, parseRinggit, toField } from '#lib/office/money.js';
	import { office } from '#lib/office/office.svelte.js';
	import {
		CLEANING,
		CLEANING_TASKS,
		itemsTotal,
		type CleaningTask,
		type DocItem
	} from '#lib/office/pricing.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import Spinner from '#lib/ui/Spinner.svelte';

	const params = page.url.searchParams;
	const id = params.get('id');
	const list = resolve('/(app)/(dilindungi)/urus/dokumen');
	const detail = resolve('/(app)/(dilindungi)/urus/dokumen/butiran');
	const now = today();
	const key = crypto.randomUUID();

	const startKind: DocKind = params.get('jenis') === 'sebut_harga' ? 'sebut_harga' : 'invois';
	const startUnit: UnitId = office.filter === 'semua' ? 'aqrj' : office.filter;
	let kind = $state(startKind);
	let ready = $state(id === null);
	let failure = $state<string | null>(null);
	let busy = $state(false);
	let tried = $state(false);

	let unit = $state(startUnit);
	let category = $state<string | null>(startUnit === 'cuci' ? 'servis' : 'sewa');

	let customer = $state({ name: '', phone: '', org: '', email: '', address: '' });
	let past = $state<DocumentRow[]>([]);

	let serviceOn = $state('');
	let serviceFrom = $state('');
	let serviceTo = $state('');
	let place = $state('');

	// The calculator. Lines typed by hand are added below its lines.
	let useCalculator = $state(id === null);
	let hours = $state(2);
	let holiday = $state(false);
	let holidayTouched = false;
	let tasks = $state<CleaningTask[]>([]);
	let waterJet = $state(false);
	let waterJetPrice = $state(toField(CLEANING.waterJetFrom));
	let lines = $state<{ d: string; q: string; u: string }[]>([]);

	let issuedOn = $state(now);
	let days = $state(startKind === 'invois' ? 14 : 30);
	let discount = $state('');
	let note = $state('');

	const empty = () => ({ d: '', q: '1', u: '' });

	const calculated = $derived<'rental' | 'cleaning' | null>(
		!useCalculator ? null : unit === 'cuci' ? 'cleaning' : category === 'sewa' ? 'rental' : null
	);
	const autoItems = $derived<DocItem[]>(
		calculated === 'rental'
			? rentalItems(hours, holiday)
			: calculated === 'cleaning'
				? cleaningItems(hours, tasks, waterJet ? (parseRinggit(waterJetPrice) ?? 0) : null)
				: []
	);
	const typed = $derived(
		lines
			.filter((line) => line.d.trim() !== '' || line.u.trim() !== '')
			.map((line) => ({
				d: line.d.trim(),
				q: Number(line.q.replace(',', '.')),
				u: line.u.trim() === '0' ? 0 : (parseRinggit(line.u) ?? NaN)
			}))
	);
	const badLine = $derived(
		typed.some((line) => line.d === '' || !(line.q > 0 && line.q <= 10000) || Number.isNaN(line.u))
	);
	const items = $derived([...autoItems, ...(badLine ? [] : typed)]);
	const subtotal = $derived(itemsTotal(items));
	const discountSen = $derived(discount.trim() === '' ? 0 : (parseRinggit(discount) ?? NaN));
	const total = $derived(subtotal - (Number.isNaN(discountSen) ? 0 : discountSen));

	const problems = $derived({
		name: customer.name.trim() === '',
		lines: items.length === 0 || badLine || subtotal <= 0,
		discount: Number.isNaN(discountSen) || total <= 0
	});

	$effect(() => {
		// With no calculator there is always a line ready to be typed in.
		if (calculated === null && lines.length === 0) lines = [empty()];
	});

	$effect(() => {
		// The weekend price follows the date, until someone sets it by hand.
		if (serviceOn && !holidayTouched) holiday = isWeekend(serviceOn);
	});

	$effect(() => {
		if (id === null) return;
		getDocument(id).then(
			(doc) => {
				kind = doc.kind;
				unit = doc.unit_id;
				category = doc.category;
				customer = {
					name: doc.customer_name,
					phone: doc.customer_phone,
					org: doc.customer_org,
					email: doc.customer_email,
					address: doc.customer_address
				};
				serviceOn = doc.service_on ?? '';
				serviceFrom = doc.service_from?.slice(0, 5) ?? '';
				serviceTo = doc.service_to?.slice(0, 5) ?? '';
				place = doc.service_place;
				lines = doc.items.map((item) => ({ d: item.d, q: String(item.q), u: toField(item.u) }));
				issuedOn = doc.issued_on;
				days = daysBetween(doc.issued_on, doc.due_on);
				discount = doc.discount_sen > 0 ? toField(doc.discount_sen) : '';
				note = doc.note;
				ready = true;
			},
			(error) => (failure = problemText(error))
		);
	});

	// Earlier customers, so that nobody types the same details twice.
	$effect(() => {
		if (id !== null) return;
		Promise.all([listDocuments('invois'), listDocuments('sebut_harga')]).then(
			([a, b]) => {
				// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local, never changed later
				const seen = new Map<string, DocumentRow>();
				for (const doc of [...a, ...b].sort((x, y) => (x.created_at < y.created_at ? 1 : -1)))
					if (!seen.has(doc.customer_name.toLowerCase()))
						seen.set(doc.customer_name.toLowerCase(), doc);
				past = [...seen.values()];
			},
			() => {}
		);
	});

	const suggestions = $derived.by(() => {
		const typedName = customer.name.trim().toLowerCase();
		if (typedName.length < 2) return [];
		return past
			.filter(
				(doc) =>
					doc.customer_name.toLowerCase().includes(typedName) &&
					doc.customer_name.toLowerCase() !== typedName
			)
			.slice(0, 3);
	});

	function useCustomer(doc: DocumentRow) {
		customer = {
			name: doc.customer_name,
			phone: doc.customer_phone,
			org: doc.customer_org,
			email: doc.customer_email,
			address: doc.customer_address
		};
	}

	function changeUnit(next: UnitId) {
		category = next === 'cuci' ? 'servis' : 'sewa';
	}

	const stepBy = $derived(calculated === 'cleaning' ? 0.5 : 1);
	const changeHours = (by: number) => {
		hours = Math.max(1, Math.min(12, Math.round((hours + by) * 2) / 2));
	};
	$effect(() => {
		// The class is rented by the full hour.
		if (calculated === 'rental' && !Number.isInteger(hours)) hours = Math.ceil(hours);
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failure = null;
		const first = problems.name
			? 'part-customer'
			: problems.lines
				? 'part-lines'
				: problems.discount
					? 'part-total'
					: null;
		if (first) {
			document.getElementById(first)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
			return;
		}

		busy = true;
		const values: DocValues = {
			client_key: key,
			kind,
			unit_id: unit,
			category: category ?? 'lain',
			customer_name: customer.name,
			customer_org: customer.org,
			customer_phone: customer.phone,
			customer_email: customer.email,
			customer_address: customer.address,
			issued_on: issuedOn,
			due_on: addDays(issuedOn, days),
			service_on: serviceOn || null,
			service_from: serviceFrom || null,
			service_to: serviceTo || null,
			service_place: place,
			items,
			discount_sen: discountSen,
			note
		};
		try {
			const doc = await saveDocument(id, values);
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
			await goto(`${detail}?id=${doc.id}&baru=1`, { replace: true });
		} catch (error) {
			failure = problemText(error);
			busy = false;
		}
	}

	const title = $derived(
		id !== null ? m.urus_edit() : kind === 'invois' ? m.urus_new_invoice() : m.urus_new_quote()
	);
</script>

<svelte:head><title>{title} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl">
	<PageHead {title} back={id === null ? list : `${detail}?id=${id}`} />

	{#if !ready}
		{#if failure}<Notice tone="error">{failure}</Notice>{:else}<Spinner />{/if}
	{:else}
		<form onsubmit={submit} class="space-y-6" novalidate>
			{#if id === null}
				<Choice
					legend={m.urus_business()}
					options={UNITS.map((value) => ({ id: value, label: unitLabel(value) }))}
					bind:value={unit}
					onchange={changeUnit}
				/>
			{/if}
			{#if unit === 'aqrj'}
				<Choice
					legend={m.urus_doc_for()}
					options={categoriesFor('aqrj', 'masuk')
						.filter((value) => value !== 'derma')
						.map((value) => ({ id: value, label: categoryLabel(value) }))}
					columns={3}
					bind:value={category}
				/>
			{/if}

			<section id="part-customer" class="card scroll-mt-4 space-y-4">
				<h2 class="text-xl font-bold">{m.urus_customer()}</h2>
				<div>
					<label for="name" class="label">{m.urus_customer_name()}</label>
					<input
						id="name"
						class="field min-h-14 text-lg"
						maxlength="120"
						autocomplete="off"
						aria-invalid={tried && problems.name}
						bind:value={customer.name}
					/>
					{#if tried && problems.name}<p class="error-text">{m.urus_customer_name_error()}</p>{/if}
					{#if suggestions.length > 0}
						<div class="mt-2 grid gap-2">
							{#each suggestions as doc (doc.id)}
								<button
									type="button"
									class="btn btn-secondary justify-start text-left"
									onclick={() => useCustomer(doc)}
								>
									{doc.customer_name}{doc.customer_phone ? `, ${doc.customer_phone}` : ''}
								</button>
							{/each}
						</div>
					{/if}
				</div>
				<div>
					<label for="phone" class="label">{m.urus_phone()}</label>
					<input
						id="phone"
						type="tel"
						class="field min-h-14 text-lg"
						maxlength="30"
						autocomplete="off"
						bind:value={customer.phone}
					/>
				</div>
				<details open={customer.org !== '' || customer.email !== '' || customer.address !== ''}>
					<summary class="cursor-pointer py-2 font-semibold">{m.urus_customer_more()}</summary>
					<div class="mt-2 space-y-4">
						<div>
							<label for="org" class="label">{m.urus_org()}</label>
							<input
								id="org"
								class="field"
								maxlength="120"
								autocomplete="off"
								bind:value={customer.org}
							/>
						</div>
						<div>
							<label for="email" class="label">{m.signin_email_label()}</label>
							<input
								id="email"
								type="email"
								class="field"
								maxlength="120"
								autocomplete="off"
								bind:value={customer.email}
							/>
						</div>
						<div>
							<label for="address" class="label">{m.urus_address()}</label>
							<textarea
								id="address"
								class="field py-3"
								rows="2"
								maxlength="300"
								bind:value={customer.address}></textarea>
						</div>
					</div>
				</details>
			</section>

			{#if unit === 'cuci' || category === 'sewa' || category === 'program' || serviceOn}
				<section class="card space-y-4">
					<h2 class="text-xl font-bold">{m.urus_when()}</h2>
					<div class="grid gap-4 sm:grid-cols-3">
						<div>
							<label for="on" class="label">{m.urus_date()}</label>
							<input id="on" type="date" class="field min-h-14 text-lg" bind:value={serviceOn} />
						</div>
						<div>
							<label for="from" class="label">{m.urus_time_from()}</label>
							<input
								id="from"
								type="time"
								class="field min-h-14 text-lg"
								bind:value={serviceFrom}
							/>
						</div>
						<div>
							<label for="to" class="label">{m.urus_time_to()}</label>
							<input id="to" type="time" class="field min-h-14 text-lg" bind:value={serviceTo} />
						</div>
					</div>
					{#if unit === 'cuci'}
						<div>
							<label for="place" class="label">{m.urus_house_address()}</label>
							<textarea
								id="place"
								class="field py-3 text-lg"
								rows="2"
								maxlength="300"
								bind:value={place}></textarea>
						</div>
					{/if}
				</section>
			{/if}

			<section id="part-lines" class="card scroll-mt-4 space-y-4">
				<h2 class="text-xl font-bold">{m.urus_lines()}</h2>

				{#if calculated !== null}
					<div>
						<p class="label" id="hours-label">{m.urus_hours()}</p>
						<div class="flex items-center gap-3" role="group" aria-labelledby="hours-label">
							<button
								type="button"
								class="btn btn-secondary btn-lg px-4"
								aria-label={m.urus_less()}
								disabled={hours <= 1}
								onclick={() => changeHours(-stepBy)}><Minus size={26} aria-hidden="true" /></button
							>
							<output
								class="min-w-24 text-center text-3xl font-bold tabular-nums"
								aria-live="polite"
							>
								{hours}
							</output>
							<button
								type="button"
								class="btn btn-secondary btn-lg px-4"
								aria-label={m.urus_more_one()}
								disabled={hours >= 12}
								onclick={() => changeHours(stepBy)}><Plus size={26} aria-hidden="true" /></button
							>
						</div>
					</div>
				{/if}

				{#if calculated === 'rental'}
					<label class="flex min-h-14 items-center gap-3 text-lg">
						<input
							type="checkbox"
							class="size-7 accent-brand-700"
							bind:checked={holiday}
							onchange={() => (holidayTouched = true)}
						/>
						{m.urus_weekend_rate()}
					</label>
				{:else if calculated === 'cleaning'}
					<fieldset>
						<legend class="label">{m.urus_tasks()}</legend>
						<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
							{#each CLEANING_TASKS as task (task)}
								<label class="choice">
									<input type="checkbox" value={task} class="sr-only" bind:group={tasks} />
									{#if tasks.includes(task)}<Check
											size={20}
											class="shrink-0"
											aria-hidden="true"
										/>{/if}
									{taskLabel(task)}
								</label>
							{/each}
						</div>
					</fieldset>
					<label class="flex min-h-14 items-center gap-3 text-lg">
						<input type="checkbox" class="size-7 accent-brand-700" bind:checked={waterJet} />
						{m.urus_water_jet()}
					</label>
					{#if waterJet}
						<div>
							<label for="jet" class="label">{m.urus_water_jet_price()}</label>
							<input
								id="jet"
								class="field min-h-14 text-lg"
								inputmode="decimal"
								bind:value={waterJetPrice}
							/>
							<p class="hint">{m.urus_water_jet_hint()}</p>
						</div>
					{/if}
				{/if}

				{#if autoItems.length > 0}
					<ul class="divide-y divide-sand-200 rounded-xl bg-sand-100 px-4">
						{#each autoItems as item (item.d)}
							<li class="flex justify-between gap-4 py-3">
								<span>{item.d}{item.q !== 1 ? ` × ${item.q}` : ''}</span>
								<strong class="tabular-nums">{formatRM(Math.round(item.q * item.u))}</strong>
							</li>
						{/each}
					</ul>
				{/if}

				{#each lines as line, index (line)}
					<fieldset class="space-y-3 rounded-xl border border-sand-300 p-4">
						<legend class="px-2 font-semibold">{m.urus_line_n({ n: index + 1 })}</legend>
						<div>
							<label for="d-{index}" class="label">{m.urus_line_text()}</label>
							<input
								id="d-{index}"
								class="field min-h-14 text-lg"
								maxlength="300"
								bind:value={line.d}
							/>
						</div>
						<div class="grid grid-cols-[1fr_2fr_auto] items-end gap-3">
							<div>
								<label for="q-{index}" class="label">{m.urus_line_qty()}</label>
								<input
									id="q-{index}"
									class="field min-h-14 text-lg"
									inputmode="decimal"
									bind:value={line.q}
								/>
							</div>
							<div>
								<label for="u-{index}" class="label">{m.urus_line_price()}</label>
								<input
									id="u-{index}"
									class="field min-h-14 text-lg"
									inputmode="decimal"
									placeholder="0.00"
									bind:value={line.u}
								/>
							</div>
							<button
								type="button"
								class="btn btn-quiet btn-lg px-3"
								aria-label={m.urus_line_remove()}
								onclick={() => (lines = lines.filter((other) => other !== line))}
							>
								<Trash2 size={24} aria-hidden="true" />
							</button>
						</div>
					</fieldset>
				{/each}
				{#if tried && problems.lines}<p class="error-text">{m.urus_lines_error()}</p>{/if}

				<button
					type="button"
					class="btn btn-secondary w-full"
					disabled={lines.length >= 18}
					onclick={() => (lines = [...lines, empty()])}
				>
					<Plus size={22} aria-hidden="true" />{m.urus_line_add()}
				</button>
			</section>

			<section id="part-total" class="card scroll-mt-4 space-y-4">
				<h2 class="text-xl font-bold">{m.urus_dates_discount()}</h2>
				<div class="grid gap-4 sm:grid-cols-2">
					<div>
						<label for="issued" class="label">{m.urus_issue_date()}</label>
						<input
							id="issued"
							type="date"
							class="field min-h-14 text-lg"
							required
							bind:value={issuedOn}
						/>
					</div>
					<div>
						<label for="days" class="label">
							{kind === 'invois' ? m.urus_pay_within() : m.urus_valid_for()}
						</label>
						<select id="days" class="field min-h-14 text-lg" bind:value={days}>
							{#each [...new Set([0, 7, 14, 30, days])].sort((a, b) => a - b) as value (value)}
								<option {value}
									>{value === 0 ? m.urus_same_day() : m.urus_n_days({ count: value })}</option
								>
							{/each}
						</select>
					</div>
				</div>
				<div>
					<label for="discount" class="label">{m.urus_discount()}</label>
					<div class="flex gap-2">
						<input
							id="discount"
							class="field min-h-14 text-lg"
							inputmode="decimal"
							placeholder="0.00"
							bind:value={discount}
						/>
						<button
							type="button"
							class="btn btn-secondary btn-lg shrink-0"
							onclick={() => (discount = toField(Math.round(subtotal / 10)))}>10%</button
						>
					</div>
					{#if tried && problems.discount}<p class="error-text">{m.urus_discount_error()}</p>{/if}
				</div>
				<div>
					<label for="note" class="label">{m.urus_note_customer()}</label>
					<textarea id="note" class="field py-3 text-lg" rows="2" maxlength="1000" bind:value={note}
					></textarea>
				</div>
			</section>

			{#if failure}<Notice tone="error">{failure}</Notice>{/if}

			<div
				class="sticky bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-10 flex items-center gap-4 rounded-2xl border border-sand-300 bg-white p-3 pl-5 shadow-lg md:bottom-4"
			>
				<p class="min-w-0 flex-1 leading-tight" aria-live="polite">
					<span class="block text-ink-soft">{m.urus_total()}</span>
					<strong class="text-2xl tabular-nums">{formatRM(total)}</strong>
				</p>
				<button type="submit" class="btn btn-primary btn-lg px-8" disabled={busy}>
					{busy ? m.urus_saving() : m.urus_save()}
				</button>
			</div>
		</form>
	{/if}
</div>
