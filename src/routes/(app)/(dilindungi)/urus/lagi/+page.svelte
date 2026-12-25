<script lang="ts">
	import { resolve } from '$app/paths';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Building2 from '@lucide/svelte/icons/building-2';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import Users from '@lucide/svelte/icons/users';
	import { auth } from '#lib/auth/session.svelte.js';
	import { signOut } from '#lib/auth/signout.js';
	import { getMyName, saveMyName } from '#lib/office/api.js';
	import { office } from '#lib/office/office.svelte.js';
	import { textSize, type TextSize } from '#lib/office/textsize.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Choice from '#lib/ui/Choice.svelte';
	import InstallPrompt from '#lib/ui/InstallPrompt.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import PushCard from '#lib/ui/PushCard.svelte';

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
			href: resolve('/(app)/(dilindungi)/urus/pengumuman'),
			icon: Megaphone,
			label: m.urus_announce(),
			show: true
		},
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

<svelte:head><title>{m.urus_nav_more()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-5">
	<PageHead title={m.urus_nav_more()} />

	<ul class="divide-y divide-sand-200 overflow-hidden rounded-2xl border border-sand-200 bg-white">
		{#each links.filter((link) => link.show) as link (link.href)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
				<a
					href={link.href}
					class="flex min-h-16 items-center gap-4 px-4 text-lg font-semibold hover:bg-sand-50"
				>
					<link.icon size={26} class="text-brand-700" aria-hidden="true" />
					<span class="flex-1">{link.label}</span>
					<ChevronRight size={22} class="text-ink-soft" aria-hidden="true" />
				</a>
			</li>
		{/each}
	</ul>

	<PushCard />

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

	<InstallPrompt />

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
