<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Camera from '@lucide/svelte/icons/camera';
	import Images from '@lucide/svelte/icons/images';
	import { recordTransaction, uploadReceipt, type EntryValues } from '#lib/office/api.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import TransactionForm, { type Start } from '#lib/ui/office/TransactionForm.svelte';

	type Step = 'pick' | 'reading' | 'check';

	let step = $state<Step>('pick');
	let share = $state(0);
	let preview = $state<string | null>(null);
	let stored = $state<Blob | null>(null);
	let start = $state<Start>({});
	let found = $state(false);
	let badPhoto = $state(false);
	let big = $state(false);
	// Goes up with every photo, so a slow reading of an old one is ignored.
	let round = 0;
	let path: string | null = null;

	async function read(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;

		const mine = ++round;
		badPhoto = false;
		share = 0;
		path = null;
		step = 'reading';
		if (preview) URL.revokeObjectURL(preview);
		preview = URL.createObjectURL(file);

		try {
			const { openPhoto, toStoredPhoto } = await import('#lib/office/image.js');
			const photo = await openPhoto(file);
			stored = await toStoredPhoto(photo);

			try {
				const [{ readPhoto }, { readReceipt }] = await Promise.all([
					import('#lib/office/ocr.js'),
					import('#lib/office/receipt.js')
				]);
				const text = await readPhoto(photo, (value) => {
					if (mine === round) share = value;
				});
				if (mine !== round || step !== 'reading') return;

				const guess = readReceipt(text);
				found = guess.totalSen !== null;
				start = {
					direction: 'keluar',
					source: 'imbas',
					amount_sen: guess.totalSen ?? undefined,
					amounts: guess.amounts,
					occurred_on: guess.day ?? undefined,
					party: guess.party,
					ref_no: guess.refNo,
					category: guess.category ?? undefined
				};
			} catch (error) {
				// The photo is still good evidence, so go on and let the person type.
				console.error('receipt reading failed', error);
				if (mine !== round || step !== 'reading') return;
				skip();
			}
			step = 'check';
		} catch {
			if (mine !== round) return;
			badPhoto = true;
			step = 'pick';
		}
	}

	function skip() {
		round += 1;
		found = false;
		start = { direction: 'keluar', source: 'imbas' };
		step = 'check';
	}

	async function save(values: EntryValues) {
		// Uploaded once, even when saving has to be tried again.
		if (stored && !path) path = await uploadReceipt(stored, values.occurred_on);
		const row = await recordTransaction({ ...values, receipt_path: path });
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query
		await goto(`${resolve('/(app)/(dilindungi)/urus/transaksi/butiran')}?id=${row.id}&baru=1`, {
			replace: true
		});
	}

	$effect(() => () => {
		round += 1;
		if (preview) URL.revokeObjectURL(preview);
	});
</script>

<svelte:head><title>{m.urus_scan_title()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-5xl">
	<PageHead title={m.urus_scan_title()} back={resolve('/(app)/(dilindungi)/urus')} />

	{#if step === 'pick'}
		<div class="mx-auto max-w-xl space-y-5">
			{#if badPhoto}<Notice tone="error">{m.urus_scan_bad_photo()}</Notice>{/if}
			<label
				class="btn btn-primary flex min-h-44 w-full cursor-pointer flex-col gap-3 rounded-3xl text-2xl has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600"
			>
				<Camera size={56} aria-hidden="true" />
				{m.urus_scan_camera()}
				<input type="file" accept="image/*" capture="environment" class="sr-only" onchange={read} />
			</label>
			<label
				class="btn btn-secondary btn-lg w-full cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600"
			>
				<Images size={26} aria-hidden="true" />
				{m.urus_scan_gallery()}
				<input type="file" accept="image/*" class="sr-only" onchange={read} />
			</label>
			<section class="card">
				<h2 class="text-lg font-bold">{m.urus_scan_tips()}</h2>
				<ul class="mt-2 list-disc space-y-1 pl-6">
					<li>{m.urus_scan_tip_flat()}</li>
					<li>{m.urus_scan_tip_light()}</li>
					<li>{m.urus_scan_tip_full()}</li>
				</ul>
			</section>
		</div>
	{:else if step === 'reading'}
		<div class="mx-auto max-w-xl space-y-5 text-center">
			<img src={preview} alt="" class="mx-auto max-h-[45vh] rounded-2xl" />
			<div role="status">
				<p class="text-xl font-bold">{m.urus_scan_reading()}</p>
				<p class="mt-1 text-ink-soft">{m.urus_scan_first_time()}</p>
			</div>
			<progress class="h-4 w-full accent-brand-700" max="1" value={share}>
				{Math.round(share * 100)}%
			</progress>
			<button type="button" class="btn btn-secondary btn-lg w-full" onclick={skip}>
				{m.urus_scan_skip()}
			</button>
		</div>
	{:else}
		<div class="grid gap-6 lg:grid-cols-[2fr_3fr]">
			<div class="space-y-3 lg:sticky lg:top-6 lg:self-start">
				<button
					type="button"
					class="block w-full overflow-hidden rounded-2xl border border-sand-300 bg-white"
					aria-label={big ? m.urus_scan_smaller() : m.urus_scan_bigger()}
					onclick={() => (big = !big)}
				>
					<img
						src={preview}
						alt={m.urus_receipt_photo()}
						class={['mx-auto w-full object-contain lg:max-h-[75vh]', big ? '' : 'max-h-56']}
					/>
				</button>
				<button type="button" class="btn btn-quiet w-full" onclick={() => (step = 'pick')}>
					{m.urus_scan_again()}
				</button>
			</div>
			<div class="space-y-5">
				{#if found}
					<Notice tone="success" title={m.urus_scan_check_title()}
						>{m.urus_scan_check_body()}</Notice
					>
				{:else}
					<Notice title={m.urus_scan_type_title()}>{m.urus_scan_type_body()}</Notice>
				{/if}
				<TransactionForm {start} onsave={save} submitLabel={m.urus_scan_save()} />
			</div>
		</div>
	{/if}
</div>
