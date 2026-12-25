<script lang="ts">
	import { resolve } from '$app/paths';
	import type { StaffRow } from '#lib/supabase/database.types.js';
	import { auth } from '#lib/auth/session.svelte.js';
	import { listStaff, removeStaff, setStaff } from '#lib/office/api.js';
	import { office } from '#lib/office/office.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';

	let staff = $state<StaffRow[]>([]);
	let email = $state('');
	let role = $state<StaffRow['role'] | null>('admin');
	let message = $state<string | null>(null);
	let failure = $state<string | null>(null);
	let removing = $state<string | null>(null);
	let busy = $state(false);

	const load = () =>
		listStaff().then(
			(value) => (staff = value),
			(error) => (failure = problemText(error))
		);
	$effect(() => {
		if (office.isSuper) void load();
	});

	async function act(work: () => Promise<string | null>) {
		busy = true;
		failure = message = null;
		try {
			message = await work();
			await load();
		} catch (error) {
			failure = problemText(error);
		}
		busy = false;
	}

	function add(event: SubmitEvent) {
		event.preventDefault();
		void act(async () => {
			const address = email.trim();
			const result = await setStaff(address, role ?? 'admin');
			email = '';
			return result === 'aktif'
				? m.urus_staff_active({ email: address })
				: m.urus_staff_invited({ email: address });
		});
	}
</script>

<svelte:head><title>{m.urus_staff()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-5">
	<PageHead title={m.urus_staff()} back={resolve('/(app)/(dilindungi)/urus/lagi')} />

	{#if !office.isSuper}
		<Notice>{m.urus_super_only()}</Notice>
	{:else}
		{#if message}<Notice tone="success">{message}</Notice>{/if}
		{#if failure}<Notice tone="error">{failure}</Notice>{/if}

		<ul class="divide-y divide-sand-200 rounded-2xl border border-sand-200 bg-white">
			{#each staff as person (person.email)}
				<li class="px-4 py-3">
					<div class="flex items-center gap-3">
						<div class="min-w-0 flex-1">
							<p class="font-semibold">{person.full_name || person.email}</p>
							{#if person.full_name}<p class="text-sm break-all text-ink-soft">
									{person.email}
								</p>{/if}
							<p class="text-sm text-ink-soft">
								{person.role === 'super_admin'
									? m.urus_role_super()
									: m.urus_role_admin()}{person.waiting ? `, ${m.urus_staff_waiting()}` : ''}
							</p>
						</div>
						{#if person.account_id !== auth.user?.id && removing !== person.email}
							<button type="button" class="btn btn-quiet" onclick={() => (removing = person.email)}>
								{m.urus_staff_remove()}
							</button>
						{/if}
					</div>
					{#if removing === person.email}
						<div class="mt-3 grid gap-2 sm:grid-cols-2">
							<button
								type="button"
								class="btn btn-danger"
								disabled={busy}
								onclick={() =>
									act(async () => {
										await removeStaff(person.email);
										removing = null;
										return null;
									})}>{m.urus_staff_remove_yes()}</button
							>
							<button type="button" class="btn btn-quiet" onclick={() => (removing = null)}>
								{m.urus_void_no()}
							</button>
						</div>
					{/if}
				</li>
			{/each}
		</ul>

		<form class="card space-y-4" onsubmit={add}>
			<h2 class="text-xl font-bold">{m.urus_staff_add()}</h2>
			<div>
				<label for="email" class="label">{m.signin_email_label()}</label>
				<input
					id="email"
					type="email"
					class="field min-h-14 text-lg"
					required
					autocomplete="off"
					bind:value={email}
				/>
				<p class="hint">{m.urus_staff_hint()}</p>
			</div>
			<Choice
				legend={m.urus_role()}
				options={[
					{ id: 'admin', label: m.urus_role_admin() },
					{ id: 'super_admin', label: m.urus_role_super() }
				]}
				bind:value={role}
			/>
			<p class="hint">
				{role === 'super_admin' ? m.urus_role_super_hint() : m.urus_role_admin_hint()}
			</p>
			<button type="submit" class="btn btn-primary btn-lg w-full" disabled={busy}
				>{m.urus_staff_add()}</button
			>
		</form>
	{/if}
</div>
