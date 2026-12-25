<script lang="ts">
	import { resolve } from '$app/paths';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { clockText, nextClass } from '#lib/academy/times.js';
	import { m } from '#lib/paraglide/messages.js';
	import InstallPrompt from './InstallPrompt.svelte';
	import PushCard from './PushCard.svelte';
	import Speak from './Speak.svelte';

	// The foot of the learner's home page. `next` is the name of the next lesson.
	let { name, small, next }: { name: string; small: boolean; next?: string } = $props();

	const base = '/(app)/(dilindungi)/belajar';
	const meets = $derived(nextClass(mine.data?.classes ?? []));
	const say = $derived(
		[
			m.home_greeting({ name }),
			next ? m.home_continue_button({ title: next }) : '',
			meets
				? m.say_class({ name: meets.item.name, day: meets.day, time: clockText(meets.item) })
				: ''
		]
			.filter(Boolean)
			.join('. ')
	);
</script>

<div class="flex justify-center"><Speak text={say} /></div>
{#if !small}
	{#if mine.data === null}
		<a href={resolve(`${base}/profil`)} class="card block text-lg font-semibold text-brand-800"
			>{m.home_have_code()}</a
		>
	{/if}
	<InstallPrompt />
	<PushCard quiet />
{/if}
