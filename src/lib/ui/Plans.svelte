<script lang="ts">
	import { MineError, myPlan, requestPass } from '#lib/academy/mine.js';
	import { PLANS, planIncludes, type PlanId } from '#lib/content/plans.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { formatDay } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { MyPlan, PayInfo } from '#lib/supabase/database.types.js';
	import BankBox from './BankBox.svelte';
	import Notice from './Notice.svelte';
	import Field from './office/Field.svelte';
	import Sheet from './Sheet.svelte';

	// The online plans, and asking for one after paying.
	let { bank }: { bank: PayInfo | null } = $props();

	let plan = $state<MyPlan | null>(null);
	let wanted = $state<PlanId | null>(null);
	let reference = $state('');
	let busy = $state(false);
	let failure = $state<string | null>(null);

	$effect(() => {
		myPlan().then(
			(now) => (plan = now),
			() => (failure = m.urus_err_offline())
		);
	});

	async function ask(event: SubmitEvent) {
		event.preventDefault();
		if (!wanted) return;
		busy = true;
		failure = null;
		try {
			await requestPass(wanted, reference.trim());
			plan = await myPlan();
			wanted = null;
		} catch (error) {
			failure =
				error instanceof MineError && error.code === '54000'
					? m.plan_waiting()
					: m.common_error_generic();
		}
		busy = false;
	}
</script>

{#if failure && !wanted}<Notice tone="error">{failure}</Notice>{/if}
{#if plan}
	<section class="space-y-3">
		<h2 class="text-2xl font-bold">{m.plan_title()}</h2>
		<p class="text-lg text-ink-soft">{m.plan_lead()}</p>
		{#each PLANS as item (item.id)}
			<div class={['card', plan.plan === item.id && 'ring-3 ring-leaf-700']}>
				<div class="flex items-baseline justify-between gap-3">
					<h3 class="text-xl font-bold">{item.name}</h3>
					<p class="text-xl font-bold">
						{item.priceRm ? m.plan_month({ price: item.priceRm }) : m.common_free()}
					</p>
				</div>
				<p class="mt-1">{item.summary}</p>
				{#if plan.plan === item.id}
					<p class="mt-3">
						<span class="tag tag-good text-base"
							>{plan.ends_on
								? m.plan_until({ day: formatDay(plan.ends_on, getLocale(), 'short') })
								: m.plan_yours()}</span
						>
					</p>
				{:else if plan.waiting === item.id}
					<p class="mt-3"><span class="tag tag-new text-base">{m.plan_checking()}</span></p>
				{:else if !planIncludes(plan.plan, item.id) && !plan.waiting}
					<button
						type="button"
						class="btn btn-secondary btn-lg mt-3 w-full"
						onclick={() => (
							(failure = null),
							(reference = learners.active?.display_name ?? ''),
							(wanted = item.id)
						)}>{m.plan_choose({ plan: item.name })}</button
					>
				{/if}
			</div>
		{/each}
	</section>
{/if}

<Sheet
	title={m.plan_choose({ plan: PLANS.find((item) => item.id === wanted)?.name ?? '' })}
	bind:open={() => wanted !== null, (value) => !value && (wanted = null)}
>
	<form class="space-y-5" onsubmit={ask}>
		<ol class="list-decimal space-y-1 pl-6 text-lg">
			<li>
				{m.plan_step_pay({
					amount: formatRM((PLANS.find((item) => item.id === wanted)?.priceRm ?? 0) * 100)
				})}
			</li>
			<li>{m.plan_step_ref()}</li>
			<li>{m.plan_step_wait()}</li>
		</ol>
		<BankBox {bank} />
		<Field
			label={m.plan_reference()}
			hint={m.plan_reference_hint()}
			required
			maxlength={60}
			bind:value={reference}
		/>
		{#if failure}<Notice tone="error">{failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}
			>{m.plan_i_paid()}</button
		>
	</form>
</Sheet>
