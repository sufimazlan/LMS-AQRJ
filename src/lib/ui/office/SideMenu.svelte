<script lang="ts">
	import type { Component } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { GROUPS } from './modules.js';

	// The long menu on a computer: every part of the office, in groups.
	type Item = { href: string; label: () => string; icon: Component };
	let { home, menu, isActive }: { home: Item; menu: Item; isActive: (href: string) => boolean } =
		$props();
</script>

{#snippet link(item: Item)}
	{@const active = isActive(item.href)}
	<li>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved in modules.ts -->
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
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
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
