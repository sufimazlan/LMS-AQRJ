<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import FileText from '@lucide/svelte/icons/file-text';
	import House from '@lucide/svelte/icons/house';
	import Menu from '@lucide/svelte/icons/menu';
	import ScanLine from '@lucide/svelte/icons/scan-line';
	import Wallet from '@lucide/svelte/icons/wallet';
	import { m } from '#lib/paraglide/messages.js';

	const tabs = [
		{ href: resolve('/(app)/(dilindungi)/urus'), label: m.nav_home, icon: House, exact: true },
		{
			href: resolve('/(app)/(dilindungi)/urus/transaksi'),
			label: m.urus_nav_money,
			icon: Wallet
		},
		{ href: resolve('/(app)/(dilindungi)/urus/imbas'), label: m.urus_nav_scan, icon: ScanLine },
		{
			href: resolve('/(app)/(dilindungi)/urus/dokumen'),
			label: m.urus_nav_docs,
			icon: FileText
		},
		{ href: resolve('/(app)/(dilindungi)/urus/lagi'), label: m.urus_nav_more, icon: Menu }
	];

	function isActive(href: string, exact = false): boolean {
		const path = page.url.pathname.replace(/\/$/, '');
		return path === href || (!exact && path.startsWith(`${href}/`));
	}
</script>

<!-- Bottom bar on phones, side rail on tablets and computers. -->
<nav
	aria-label={m.nav_main_label()}
	class="fixed inset-x-0 bottom-0 z-20 border-t border-sand-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0 md:border-t-0 md:border-r md:pb-0"
>
	<ul class="grid grid-cols-5 md:flex md:flex-col md:gap-1 md:p-3">
		{#each tabs as tab, index (tab.href)}
			{@const active = isActive(tab.href, tab.exact)}
			<li>
				<a
					href={tab.href}
					aria-current={active ? 'page' : undefined}
					class={[
						'flex min-h-16 flex-col items-center justify-center gap-0.5 text-sm font-semibold md:min-h-14 md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-lg',
						active ? 'text-brand-800 md:bg-brand-50' : 'text-ink-soft hover:text-ink'
					]}
				>
					<!-- Scanning is the most used action, so on a phone it stands out in the middle. -->
					<span
						class={index === 2
							? 'rounded-2xl bg-brand-700 p-2 text-white max-md:-mt-6 max-md:p-3 max-md:shadow-lg'
							: ''}
					>
						<tab.icon aria-hidden="true" size={26} strokeWidth={active ? 2.4 : 2} />
					</span>
					<span>{tab.label()}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>
