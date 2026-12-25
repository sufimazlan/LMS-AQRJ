<script lang="ts" module>
	import type { DocumentRow } from '#lib/supabase/database.types.js';
	import { daysBetween, today } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';

	/** The state of a document in a word or two, with the colours for its label. */
	export function docState(doc: DocumentRow): { label: string; tone: string } {
		const open = 'bg-sand-200 text-ink';
		const good = 'bg-brand-100 text-brand-900';
		const bad = 'bg-red-100 text-red-900';
		if (doc.status === 'batal') return { label: m.urus_doc_cancelled(), tone: open };
		if (doc.status === 'dibayar') return { label: m.urus_doc_paid(), tone: good };
		if (doc.status === 'diterima') return { label: m.urus_doc_accepted(), tone: good };
		const late = daysBetween(doc.due_on, today());
		if (doc.kind === 'invois') {
			if (late > 0) return { label: m.urus_doc_late({ days: late }), tone: bad };
			return doc.paid_sen > 0
				? { label: m.urus_doc_partly(), tone: open }
				: { label: m.urus_doc_unpaid(), tone: open };
		}
		return late > 0
			? { label: m.urus_doc_expired(), tone: open }
			: { label: m.urus_doc_waiting(), tone: open };
	}
</script>

<script lang="ts">
	import { resolve } from '$app/paths';
	import { unitLabel } from '#lib/office/catalog.js';
	import { formatClock, formatDay } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// `by` decides which date matters here: when it was made, or when the work is.
	let { docs, by = 'issued' }: { docs: DocumentRow[]; by?: 'issued' | 'service' } = $props();

	const detail = resolve('/(app)/(dilindungi)/urus/dokumen/butiran');
</script>

<ul class="divide-y divide-sand-200 overflow-hidden rounded-2xl border border-sand-200 bg-white">
	{#each docs as doc (doc.id)}
		{@const label = docState(doc)}
		<li>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
			<a
				href="{detail}?id={doc.id}"
				class="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3 hover:bg-sand-50"
			>
				<span class="min-w-0 flex-[1_1_7rem]">
					{#if by === 'service' && doc.service_on}
						<span class="block font-semibold">
							{formatDay(doc.service_on, getLocale(), 'short')}{#if doc.service_from},
								{formatClock(doc.service_from, getLocale())}{/if}
						</span>
						<span class="block text-sm text-ink-soft">
							{unitLabel(doc.unit_id)} · {doc.customer_name}
						</span>
					{:else}
						<span class="block font-semibold">{doc.customer_name}</span>
						<span class="block text-sm text-ink-soft">
							{doc.number} · {formatDay(doc.issued_on, getLocale())}
						</span>
					{/if}
				</span>
				<span class="ml-auto shrink-0 text-right">
					<span class="block text-lg font-bold tabular-nums">{formatRM(doc.total_sen)}</span>
					<span
						class={['inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold', label.tone]}
					>
						{label.label}
					</span>
				</span>
			</a>
		</li>
	{/each}
</ul>
