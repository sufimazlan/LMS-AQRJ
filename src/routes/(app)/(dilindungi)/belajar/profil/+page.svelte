<script lang="ts">
	import { resolve } from '$app/paths';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { auth } from '#lib/auth/session.svelte.js';
	import { signOut } from '#lib/auth/signout.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { office } from '#lib/office/office.svelte.js';
	import { textSize, type TextSize } from '#lib/office/textsize.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, setLocale, type Locale } from '#lib/paraglide/runtime.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Head from '#lib/ui/Head.svelte';
	import Notice from '#lib/ui/Notice.svelte';

	let size = $state<TextSize | null>(textSize.current);

	const localeNames: Record<Locale, string> = {
		ms: 'Bahasa Melayu',
		en: 'English'
	};

	let signingOut = $state(false);

	$effect(() => void office.load());

	function changeLocale(event: Event) {
		// Paraglide stores the choice in a cookie and reloads the page in the new language.
		void setLocale((event.currentTarget as HTMLSelectElement).value as Locale);
	}
</script>

<svelte:head>
	<title>{m.profile_page_title()}</title>
</svelte:head>

<Head title={m.profile_title()} />

<div class="space-y-4">
	<section class="card" aria-labelledby="learner-title">
		<h2 id="learner-title" class="text-sm font-semibold text-ink-soft">{m.profile_learner()}</h2>
		<p class="mt-1 text-2xl font-bold">{learners.active?.display_name}</p>
		<a href={resolve('/(app)/(dilindungi)/pilih')} class="btn btn-secondary btn-lg mt-4 w-full">
			{m.profile_switch()}
		</a>
	</section>

	{#if mine.data === null}{#await import('#lib/ui/JoinCode.svelte') then { default: JoinCode }}<JoinCode
			/>{:catch}<Notice tone="error">{m.urus_err_offline()}</Notice>{/await}{/if}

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

	{#await import('#lib/ui/PushCard.svelte') then { default: PushCard }}<PushCard
		/>{:catch}<!-- The page works without it. -->{/await}
	{#await import('#lib/ui/InstallPrompt.svelte') then { default: InstallPrompt }}<InstallPrompt
		/>{:catch}<!-- The page works without it. -->{/await}

	<section class="card" aria-labelledby="account-title">
		<h2 id="account-title" class="text-sm font-semibold text-ink-soft">{m.profile_account()}</h2>
		<p class="mt-1 text-lg break-all">{auth.user?.email}</p>

		<label for="locale" class="label mt-5">{m.profile_language()}</label>
		<select id="locale" class="field min-h-14 text-lg" value={getLocale()} onchange={changeLocale}>
			{#each locales as locale (locale)}
				<option value={locale}>{localeNames[locale]}</option>
			{/each}
		</select>
	</section>

	{#if office.isStaff}
		<a href={resolve('/(app)/(dilindungi)/urus')} class="btn btn-primary btn-lg w-full">
			{m.urus_open_office()}
		</a>
	{/if}

	<button
		type="button"
		class="btn btn-quiet btn-lg"
		disabled={signingOut}
		onclick={() => {
			signingOut = true;
			void signOut();
		}}
	>
		<LogOut size={20} aria-hidden="true" />
		{m.profile_sign_out()}
	</button>
</div>
