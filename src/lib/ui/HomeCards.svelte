<script lang="ts">
	import { resolve } from '$app/paths';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import { clockText, nextClass } from '#lib/academy/times.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { MyAcademy } from '#lib/supabase/database.types.js';
	import Arch from './Arch.svelte';

	// On the learner's home page: the next class, and fees that are due.
	let { data, small }: { data: MyAcademy; small: boolean } = $props();

	const base = '/(app)/(dilindungi)/belajar';
	const next = $derived(nextClass(data.classes));
	const owed = $derived(
		data.fees.reduce((sum, fee) => sum + (fee.waived ? 0 : fee.amount_sen - fee.paid_sen), 0)
	);
</script>

{#if next}
	<a
		href={resolve(`${base}/jadual`)}
		class="flex items-center gap-4 rounded-3xl bg-leaf-700 p-5 text-white"
	>
		<Arch icon={CalendarDays} tone="clear" size="lg" />
		<span class="min-w-0 flex-1">
			<span class="block text-lg text-white/85">{m.home_next_class()}</span>
			<span class="block text-xl leading-snug font-bold">{next.day}, {clockText(next.item)}</span>
			<span class="block">{next.item.name}</span>
		</span>
	</a>
{/if}

{#if owed > 0 && !small}
	<a href={resolve(`${base}/yuran`)} class="card flex items-center gap-4">
		<Arch icon={HandCoins} tone="gold" />
		<span class="min-w-0 flex-1 text-lg font-semibold"
			>{m.home_owed()}<span class="block text-2xl font-bold tabular-nums">{formatRM(owed)}</span
			></span
		>
	</a>
{/if}
