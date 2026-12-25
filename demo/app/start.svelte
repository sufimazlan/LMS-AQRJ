<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import { startAgain } from '#lib/demo/backend.js';
	import { inbox } from '#lib/notify/inbox.svelte.js';
	import { courses } from '#lib/courses/store.svelte.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { office } from '#lib/office/office.svelte.js';
	import { demo, type Persona } from '#lib/supabase/client.js';
	import Logo from '#lib/ui/Logo.svelte';
	import '../../routes/layout.css';

	// Wraps the whole app in the demo: choose who you are, and swap at any time.
	let { children }: { children: Snippet } = $props();

	const id = (end: string) => `00000000-0000-4000-8000-0000000000${end}`;
	const people = [
		{
			id: id('a1'),
			email: 'sufi@contoh.test',
			name: 'Sufi',
			role: 'Super admin: semua duit, staf dan tetapan'
		},
		{
			id: id('a2'),
			email: 'ustazah@contoh.test',
			name: 'Ustazah Noorhayati',
			role: 'Guru dan pentadbir'
		},
		{
			id: id('a3'),
			email: 'siti@contoh.test',
			name: 'Puan Siti',
			role: 'Ibu kepada Aisyah (6) dan Irfan (10)'
		},
		{ id: id('a4'), email: 'hassan@contoh.test', name: 'Pak Hassan', role: 'Pelajar, 63 tahun' }
	];

	let choosing = $state(true);
	let ready = $state(false);
	let failure = $state('');
	let who = $state('');

	$effect(() => {
		demo.boot().then(
			() => (ready = true),
			(error) => (failure = String(error?.message ?? error))
		);
	});

	async function go(person: Persona | null, name: string, to?: string) {
		learners.reset();
		courses.reset();
		mine.reset();
		inbox.reset();
		office.reset();
		// A quick stop on an open page, so that every screen starts fresh for the new person.
		await goto(resolve('/(public)/privasi'), { replaceState: true } as never);
		demo.become(person);
		who = name;
		await goto(to ?? resolve('/(app)/(dilindungi)/mula'));
		choosing = false;
		scrollTo(0, 0);
	}
</script>

{#if choosing}
	<main class="mx-auto w-full max-w-xl px-4 py-8" data-text="besar">
		<div class="flex flex-col items-center text-center">
			<Logo size={128} />
			<h1 class="mt-4 text-3xl leading-tight font-bold">Cuba sistem AQRJ</h1>
			<p class="mt-2 text-lg text-ink-soft">
				Pilih siapa anda. Semua nama dan angka di sini contoh sahaja. Apa yang anda ubah kekal dalam
				telefon ini.
			</p>
		</div>
		{#if failure}
			<p class="mt-6 rounded-2xl bg-red-50 p-4 text-red-900" role="alert">
				Tidak dapat dibuka: {failure}
			</p>
		{/if}
		<ul class="mt-6 space-y-3">
			{#each people as person, at (person.id)}
				<li>
					<button
						type="button"
						class="card flex w-full items-center gap-4 text-left disabled:opacity-60"
						disabled={!ready}
						onclick={() => go({ id: person.id, email: person.email }, person.name)}
					>
						<span
							class={[
								'arch flex h-18 w-15 shrink-0 items-end justify-center pb-3 text-2xl font-bold text-white',
								at < 2 ? 'bg-brand-700' : 'bg-leaf-700'
							]}
							aria-hidden="true">{person.name.replace(/^(Ustazah|Puan|Pak) /, '').charAt(0)}</span
						>
						<span class="min-w-0"
							><span class="block text-xl leading-tight font-bold">{person.name}</span><span
								class="mt-0.5 block text-lg text-ink-soft">{person.role}</span
							></span
						>
					</button>
				</li>
			{/each}
			<li>
				<button
					type="button"
					class="btn btn-secondary btn-lg w-full"
					disabled={!ready}
					onclick={() => go(null, 'Orang awam', `${resolve('/(app)/daftar')}?dari=tiktok`)}
					>Borang untuk orang awam</button
				>
			</li>
			<li>
				<button
					type="button"
					class="btn btn-secondary btn-lg w-full"
					disabled={!ready}
					onclick={() => go(null, 'Orang awam', resolve('/(public)'))}>Laman utama AQRJ</button
				>
			</li>
		</ul>
		{#if !ready && !failure}
			<p class="mt-5 text-center text-lg" role="status">
				Sedang menyediakan contoh… lebih kurang 10 saat kali pertama.
			</p>
		{:else}
			<button
				type="button"
				class="btn btn-quiet mt-4 w-full"
				onclick={() => startAgain().then(() => location.reload())}
				>Padam ujian saya dan mula semula</button
			>
		{/if}
	</main>
{:else}
	<div
		class="flex min-h-11 items-center justify-between gap-3 bg-gold-400 px-4 text-sm font-semibold text-brand-900 print:hidden"
	>
		<span class="truncate">Contoh: {who}</span>
		<button
			type="button"
			class="min-h-11 shrink-0 underline underline-offset-4"
			onclick={() => (choosing = true)}>Tukar orang</button
		>
	</div>
	{#key page.url.pathname === '' ? 0 : who}{@render children()}{/key}
{/if}
