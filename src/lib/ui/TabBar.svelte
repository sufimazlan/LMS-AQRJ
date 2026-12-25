<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import House from '@lucide/svelte/icons/house';
	import Mic from '@lucide/svelte/icons/mic';
	import User from '@lucide/svelte/icons/user';
	import { m } from '#lib/paraglide/messages.js';
	import Logo from './Logo.svelte';

	const home = resolve('/(app)/(dilindungi)/belajar');
	const tabs = [
		{ href: home, label: m.nav_home, icon: House },
		{ href: resolve('/(app)/(dilindungi)/belajar/kursus'), label: m.nav_courses, icon: BookOpen },
		{ href: resolve('/(app)/(dilindungi)/belajar/tasmik'), label: m.nav_tasmik, icon: Mic },
		{
			href: resolve('/(app)/(dilindungi)/belajar/jadual'),
			label: m.nav_schedule,
			icon: CalendarDays
		},
		{ href: resolve('/(app)/(dilindungi)/belajar/profil'), label: m.nav_profile, icon: User }
	];

	function isActive(href: string): boolean {
		const path = page.url.pathname.replace(/\/$/, '');
		return path === href || (href !== home && path.startsWith(`${href}/`));
	}
</script>

<!-- Bottom bar on phones, side rail from tablet width up. -->
<nav
	aria-label={m.nav_main_label()}
	class="fixed inset-x-0 bottom-0 z-20 rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_16px_rgb(42_13_69/0.12)] md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:rounded-none md:bg-brand-900 md:px-3 md:py-5 md:shadow-none"
>
	<div class="mb-5 hidden items-center gap-3 px-2 text-xl font-bold text-white md:flex">
		<span class="arch flex h-15 w-13 items-end justify-center bg-white pb-1.5"
			><Logo size={42} /></span
		>AQRJ
	</div>
	<ul class="grid grid-cols-5 md:flex md:flex-col md:gap-1">
		{#each tabs as tab (tab.href)}
			{@const active = isActive(tab.href)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
				<a
					href={tab.href}
					aria-current={active ? 'page' : undefined}
					class={[
						'flex min-h-18 flex-col items-center justify-end gap-1 pb-2 text-[0.8rem] font-semibold md:min-h-13 md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:py-0 md:text-lg',
						active
							? 'text-brand-700 md:bg-white'
							: 'text-ink-soft md:text-brand-100 md:hover:bg-white/10'
					]}
				>
					<span
						class={['rounded-2xl px-3 py-1 md:bg-transparent md:p-0', active && 'bg-brand-100']}
					>
						<tab.icon aria-hidden="true" size={26} strokeWidth={active ? 2.4 : 2} />
					</span>
					<span>{tab.label()}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>
