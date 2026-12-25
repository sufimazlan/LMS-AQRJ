<script lang="ts">
	import { resolve } from '$app/paths';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Building2 from '@lucide/svelte/icons/building-2';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Users from '@lucide/svelte/icons/users';
	import { auth } from '#lib/auth/session.svelte.js';
	import { signOut } from '#lib/auth/signout.js';
	import { getMyName, saveMyName } from '#lib/office/api.js';
	import { office } from '#lib/office/office.svelte.js';
	import { textSize, type TextSize } from '#lib/office/textsize.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Arch from '#lib/ui/Arch.svelte';
	import Choice from '#lib/ui/Choice.svelte';
	import { GROUPS } from '#lib/ui/office/modules.js';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';

	let name = $state('');
	let message = $state<string | null>(null);
	let leaving = $state(false);
	let size = $state<TextSize | null>(textSize.current);

	$effect(() => {
		if (auth.user)
			getMyName(auth.user.id).then(
				(value) => (name = value),
				() => {}
			);
	});

	async function saveName(event: SubmitEvent) {
		event.preventDefault();
		if (!auth.user) return;
		try {
			await saveMyName(auth.user.id, name.trim());
			message = m.urus_saved();
		} catch (error) {
			message = problemText(error);
		}
	}

	const links = $derived([
		{
			href: resolve('/(app)/(dilindungi)/urus/staf'),
			icon: Users,
			label: m.urus_staff(),
			show: office.isSuper
		},
		{
			href: resolve('/(app)/(dilindungi)/urus/perniagaan'),
			icon: Building2,
			label: m.urus_business_settings(),
			show: office.isSuper
		},
		{
			href: resolve('/(app)/(dilindungi)/belajar'),
			icon: BookOpen,
			label: m.urus_open_learning(),
			show: true
		}
	]);
</script>

<svelte:head><title>{m.menu_title()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-5">
	<PageHead title={m.menu_title()} />

	{#each GROUPS as group (group.title)}
		<section class="lg:hidden">
			<h2 class="mb-2 text-xl font-bold">{group.title()}</h2>
			<ul class="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-3">
				{#each group.items as item (item.href)}
					<li>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved in modules.ts -->
						<a
							href={item.href}
							class="flex h-full min-h-32 flex-col items-center gap-2 rounded-3xl bg-white p-3 text-center leading-tight font-semibold shadow-sm hover:bg-brand-50"
						>
							<Arch icon={item.icon} tone="soft" />
							<span class="flex flex-1 items-center">{item.label()}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}

	<h2 class="pt-2 text-xl font-bold">{m.menu_settings()}</h2>
	<ul class="rows">
		{#each links.filter((link) => link.show) as link (link.href)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
				<a href={link.href} class="row text-lg font-semibold">
					<link.icon size={26} class="text-brand-700" aria-hidden="true" />
					<span class="flex-1">{link.label}</span>
					<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
				</a>
			</li>
		{/each}
	</ul>

	{#await import('#lib/ui/PushCard.svelte') then { default: PushCard }}<PushCard
		/>{:catch}<!-- The page works without it. -->{/await}

	<section class="card">
		<Choice
			legend={m.urus_text_size()}
			options={[
				{ id: 'biasa', label: m.urus_text_normal() },
				{ id: 'besar', label: m.urus_text_big() },
				{ id: 'sangat_besar', label: m.urus_text_biggest() }
			]}
			columns={3}
			bind:value={size}
			onchange={(value) => textSize.choose(value)}
		/>
	</section>

	<form class="card" onsubmit={saveName}>
		<label for="my-name" class="label">{m.urus_my_name()}</label>
		<div class="flex gap-2">
			<input
				id="my-name"
				class="field min-h-14 text-lg"
				maxlength="120"
				autocomplete="name"
				bind:value={name}
			/>
			<button type="submit" class="btn btn-secondary btn-lg shrink-0">{m.urus_save()}</button>
		</div>
		<p class="hint" role="status">{message ?? auth.user?.email}</p>
	</form>

	{#await import('#lib/ui/InstallPrompt.svelte') then { default: InstallPrompt }}<InstallPrompt
		/>{:catch}<!-- The page works without it. -->{/await}

	<button
		type="button"
		class="btn btn-quiet btn-lg"
		disabled={leaving}
		onclick={() => {
			leaving = true;
			void signOut();
		}}
	>
		<LogOut size={24} aria-hidden="true" />{m.profile_sign_out()}
	</button>
</div>
