<script lang="ts">
	import BellRing from '@lucide/svelte/icons/bell-ring';
	import { push } from '#lib/notify/push.svelte.js';
	import { nudgePush } from '#lib/notify/nudge.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getSupabase } from '#lib/supabase/client.js';

	// `quiet` hides the card once notifications are on, for the top of a list.
	let { quiet = false }: { quiet?: boolean } = $props();

	let busy = $state(false);
	let failed = $state(false);
	let tested = $state(false);

	$effect(() => {
		void push.check();
	});

	async function turnOn() {
		busy = true;
		failed = !(await push.turnOn()) && push.status !== 'blocked';
		if (push.status === 'on') await test();
		busy = false;
	}

	async function test() {
		await getSupabase().rpc('send_test_notification');
		nudgePush();
		tested = true;
	}
</script>

{#if push.status !== 'checking' && !(quiet && (push.status === 'on' || push.status === 'unsupported'))}
	<section class="card flex items-start gap-4" aria-labelledby="push-title">
		<span class="rounded-xl bg-brand-50 p-2.5 text-brand-800" aria-hidden="true">
			<BellRing size={28} />
		</span>
		<div class="min-w-0 flex-1">
			<h2 id="push-title" class="text-lg font-semibold">
				{push.status === 'on' ? m.push_on_title() : m.push_title()}
			</h2>
			{#if push.status === 'on'}
				<p class="mt-1 text-ink-soft">{tested ? m.push_tested() : m.push_on_body()}</p>
				<div class="mt-3 flex flex-wrap gap-2">
					<button type="button" class="btn btn-secondary" onclick={test}>{m.push_test()}</button>
					<button type="button" class="btn btn-quiet" onclick={() => push.turnOff()}>
						{m.push_turn_off()}
					</button>
				</div>
			{:else if push.status === 'off'}
				<p class="mt-1 text-ink-soft">{m.push_body()}</p>
				<button
					type="button"
					class="btn btn-primary btn-lg mt-3 w-full"
					onclick={turnOn}
					disabled={busy}
				>
					{m.push_turn_on()}
				</button>
				{#if failed}<p class="error-text" role="alert">{m.push_failed()}</p>{/if}
			{:else}
				<p class="mt-1 text-ink-soft">
					{push.status === 'install_first'
						? m.push_install_first()
						: push.status === 'blocked'
							? m.push_blocked()
							: m.push_unsupported()}
				</p>
			{/if}
		</div>
	</section>
{/if}
