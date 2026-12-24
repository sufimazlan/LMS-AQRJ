<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import type { OpenProgram } from '#lib/supabase/database.types.js';
	import { clockText } from '#lib/academy/labels.js';
	import { MineError, openPrograms, submitEnquiry } from '#lib/academy/mine.js';
	import { formatDay } from '#lib/office/dates.js';
	import { formatRM } from '#lib/office/money.js';
	import { textSize } from '#lib/office/textsize.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Choice from '#lib/ui/Choice.svelte';
	import Logo from '#lib/ui/Logo.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Field from '#lib/ui/office/Field.svelte';

	// The page behind every poster and TikTok link: ask about a class without an account.
	let programs = $state<OpenProgram[]>([]);
	let form = $state({ name: '', phone: '', who: 'anak', age: null as number | null, interest: '' });
	let busy = $state(false);
	let sent = $state(false);
	let failure = $state<string | null>(null);
	let box = $state<HTMLFormElement>();

	$effect(() => {
		textSize.start('besar');
		openPrograms().then(
			(rows) => (programs = rows),
			() => {}
		);
	});

	async function send(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		failure = null;
		try {
			await submitEnquiry({
				name: form.name.trim(),
				phone: form.phone.trim(),
				who: form.who,
				age: Number(form.age) || null,
				interest: form.interest.trim(),
				source: page.url.searchParams.get('dari') ?? 'web'
			});
			sent = true;
			scrollTo({ top: 0 });
		} catch (error) {
			failure =
				error instanceof MineError && error.code === '22023' ? m.ask_wrong() : m.ask_failed();
		}
		busy = false;
	}
</script>

<svelte:head><title>{m.ask_title()} · AQRJ</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-12">
	<a href={resolve('/(public)')} class="mx-auto flex w-fit flex-col items-center">
		<Logo size={104} />
		<span class="sr-only">AQRJ</span>
	</a>
	{#if sent}
		<section class="card mt-6 flex flex-col items-center py-10 text-center" role="status">
			<CircleCheck size={84} class="text-leaf-700" aria-hidden="true" />
			<h1 class="mt-4 text-3xl font-bold">{m.ask_sent_title()}</h1>
			<p class="mt-2 text-xl">{m.ask_sent_body()}</p>
		</section>
	{:else}
		<h1 class="mt-4 text-center text-3xl leading-tight font-bold">{m.ask_title()}</h1>
		<p class="mt-2 text-center text-xl text-ink-soft">{m.ask_lead()}</p>
		<form bind:this={box} class="card mt-6 space-y-6" onsubmit={send}>
			<Choice
				legend={m.enq_who()}
				options={[
					{ id: 'anak', label: m.ask_child() },
					{ id: 'diri', label: m.ask_self() },
					{ id: 'keluarga', label: m.enq_for_family() }
				]}
				columns={3}
				bind:value={form.who}
			/>
			<Field
				label={m.form_name()}
				required
				maxlength={80}
				autocomplete="name"
				bind:value={form.name}
			/>
			<Field
				label={m.people_phone()}
				type="tel"
				required
				minlength={9}
				maxlength={20}
				placeholder="012-345 6789"
				autocomplete="tel"
				bind:value={form.phone}
			/>
			<Field label={m.ask_age()} type="number" min={3} max={100} bind:value={form.age} />
			<Field
				label={m.ask_what()}
				placeholder={m.enq_interest_eg()}
				maxlength={200}
				bind:value={form.interest}
			/>
			{#if failure}<Notice tone="error">{failure}</Notice>{/if}
			<button type="submit" class="btn btn-primary min-h-16 w-full text-xl" disabled={busy}
				>{m.ask_send()}</button
			>
			<p class="text-center text-ink-soft">
				{m.ask_privacy()}
				<a class="underline underline-offset-4" href={resolve('/(public)/privasi')}
					>{m.footer_privacy()}</a
				>
			</p>
		</form>
	{/if}

	{#if programs.length && !sent}
		<h2 class="mt-10 mb-3 text-2xl font-bold">{m.ask_programs()}</h2>
		<ul class="space-y-3">
			{#each programs as item (item.id)}
				<li class="card space-y-3">
					<div class="flex gap-3">
						<CalendarHeart size={32} class="shrink-0 text-leaf-700" aria-hidden="true" />
						<div>
							<h3 class="text-xl leading-snug font-bold">{item.title}</h3>
							<p class="text-lg">
								{formatDay(item.starts_on, getLocale(), 'full')}, {clockText(item)}
							</p>
							<p class="text-ink-soft">{item.place}</p>
						</div>
					</div>
					{#if item.about}<p>{item.about}</p>{/if}
					<p>
						<span class="tag tag-good text-base"
							>{item.fee_sen
								? m.prog_each({ amount: formatRM(item.fee_sen) })
								: m.common_free()}</span
						>
					</p>
					<button
						type="button"
						class="btn btn-secondary btn-lg w-full"
						onclick={() => {
							form.interest = item.title;
							box?.scrollIntoView({ behavior: 'smooth' });
						}}>{m.ask_come()}</button
					>
				</li>
			{/each}
		</ul>
	{/if}
	<p class="mt-8 text-center">
		<a href={resolve('/(app)/masuk')} class="btn btn-quiet btn-lg">{m.ask_have_account()}</a>
	</p>
</main>
