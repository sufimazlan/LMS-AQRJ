<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import House from '@lucide/svelte/icons/house';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import ScanLine from '@lucide/svelte/icons/scan-line';
	import Wallet from '@lucide/svelte/icons/wallet';
	import { m } from '#lib/paraglide/messages.js';
	import Logo from '#lib/ui/Logo.svelte';
	import { GROUPS } from './modules.js';

	const home = { href: resolve('/(app)/(dilindungi)/urus'), label: m.nav_home, icon: House };
	const menu = {
		href: resolve('/(app)/(dilindungi)/urus/lagi'),
		label: m.menu_title,
		icon: LayoutGrid
	};
	// A phone shows the five used most. Everything else is one tap away in the menu.
	const tabs = [
		home,
		{
			href: resolve('/(app)/(dilindungi)/urus/kelas'),
			label: m.menu_classes,
			icon: GraduationCap
		},
		{ href: resolve('/(app)/(dilindungi)/urus/imbas'), label: m.urus_nav_scan, icon: ScanLine },
		{
			href: resolve('/(app)/(dilindungi)/urus/transaksi'),
			label: m.urus_nav_money,
			icon: Wallet
		},
		menu
	];

	const path = $derived(page.url.pathname.replace(/\/$/, ''));
	const isActive = (href: string) =>
		path === href || (href !== home.href && path.startsWith(`${href}/`));
	/** On a phone, a page without its own button belongs to the menu. */
	const tabActive = (href: string) =>
		isActive(href) || (href === menu.href && !tabs.some((tab) => isActive(tab.href)));
</script>

<!-- Phone: five buttons at the bottom. -->
<nav
	aria-label={m.nav_main_label()}
	class="fixed inset-x-0 bottom-0 z-20 rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_16px_rgb(42_13_69/0.12)] lg:hidden"
>
	<ul class="mx-auto grid max-w-xl grid-cols-5">
		{#each tabs as tab, index (tab.href)}
			{@const active = tabActive(tab.href)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
				<a
					href={tab.href}
					aria-current={active ? 'page' : undefined}
					class={[
						'flex min-h-18 flex-col items-center justify-end gap-1 pb-2 text-[0.8rem] font-semibold',
						active ? 'text-brand-700' : 'text-ink-soft'
					]}
				>
					<!-- Scanning is the most used action, so it stands out in the middle. -->
					{#if index === 2}
						<span
							class="arch -mt-7 flex h-15 w-14 items-end justify-center bg-brand-700 pb-3 text-white shadow-lg"
						>
							<tab.icon aria-hidden="true" size={28} />
						</span>
					{:else}
						<span class={['rounded-2xl px-3 py-1', active && 'bg-brand-100']}>
							<tab.icon aria-hidden="true" size={26} strokeWidth={active ? 2.4 : 2} />
						</span>
					{/if}
					<span>{tab.label()}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>

<!-- Computer: everything, in groups. -->
<nav
	aria-label={m.nav_main_label()}
	class="sticky top-0 hidden h-dvh w-68 shrink-0 overflow-y-auto bg-brand-900 px-3 py-5 text-white lg:block"
>
	<div class="mb-5 flex items-center gap-3 px-2">
		<span class="arch flex h-15 w-13 items-end justify-center bg-white pb-1.5"
			><Logo size={42} /></span
		>
		<span class="leading-tight"
			><span class="block text-xl font-bold">AQRJ</span>Raudhatul Jannah</span
		>
	</div>
	{#snippet link(item: (typeof tabs)[number])}
		{@const active = isActive(item.href)}
		<li>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
			<a
				href={item.href}
				aria-current={active ? 'page' : undefined}
				class={[
					'flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium',
					active ? 'bg-white text-brand-800' : 'text-brand-100 hover:bg-white/10'
				]}
			>
				<item.icon aria-hidden="true" size={22} />{item.label()}
			</a>
		</li>
	{/snippet}
	<ul>{@render link(home)}</ul>
	{#each GROUPS as group (group.title)}
		<p class="mt-5 mb-1 px-3 text-sm text-brand-200">{group.title()}</p>
		<ul>
			{#each group.items as item (item.href)}{@render link(item)}{/each}
		</ul>
	{/each}
	<ul class="mt-5">{@render link({ ...menu, label: m.menu_settings })}</ul>
</nav>
