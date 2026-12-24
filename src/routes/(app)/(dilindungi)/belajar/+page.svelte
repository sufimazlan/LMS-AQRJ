<script lang="ts">
	import { resolve } from '$app/paths';
	import Bell from '@lucide/svelte/icons/bell';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import BookText from '@lucide/svelte/icons/book-text';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
	import ChartNoAxesColumnIncreasing from '@lucide/svelte/icons/chart-no-axes-column-increasing';
	import HandCoins from '@lucide/svelte/icons/hand-coins';
	import Mic from '@lucide/svelte/icons/mic';
	import Play from '@lucide/svelte/icons/play';
	import Star from '@lucide/svelte/icons/star';
	import { ageOf, clockText, dayName, daysUntil } from '#lib/academy/labels.js';
	import { mine } from '#lib/academy/mine.svelte.js';
	import { nextLesson } from '#lib/courses/catalog.js';
	import { courses } from '#lib/courses/store.svelte.js';
	import { learners } from '#lib/learners/store.svelte.js';
	import { inbox } from '#lib/notify/inbox.svelte.js';
	import { formatRM } from '#lib/office/money.js';
	import { m } from '#lib/paraglide/messages.js';
	import Arch from '#lib/ui/Arch.svelte';
	import InstallPrompt from '#lib/ui/InstallPrompt.svelte';
	import Logo from '#lib/ui/Logo.svelte';
	import PushCard from '#lib/ui/PushCard.svelte';
	import Speak from '#lib/ui/Speak.svelte';

	const base = '/(app)/(dilindungi)/belajar';
	const name = $derived(learners.active?.display_name ?? '');
	// The youngest get fewer words, bigger pictures and only what they can do by themselves.
	const small = $derived((ageOf(learners.active?.birth_year ?? null) ?? 99) <= 8);

	const next = $derived(
		courses.catalog ? nextLesson(courses.catalog, courses.completed, courses.plan) : null
	);
	const nextLevel = $derived(
		courses.catalog?.find((level) => level.lessons.some((lesson) => lesson.id === next?.id))
	);
	const total = $derived(nextLevel?.lessons.length ?? 0);
	const done = $derived(
		nextLevel?.lessons.filter((lesson) => courses.completed.has(lesson.id)).length ?? 0
	);
	const hasLessons = $derived(courses.catalog?.some((level) => level.lessons.length > 0) ?? false);

	const lesson = $derived(
		[...(mine.data?.classes ?? [])].sort(
			(a, b) => daysUntil(a.days) - daysUntil(b.days) || a.starts.localeCompare(b.starts)
		)[0]
	);
	const inDays = $derived(lesson ? daysUntil(lesson.days) : 0);
	const classDay = $derived(
		!lesson
			? ''
			: inDays === 0
				? m.day_today()
				: inDays === 1
					? m.day_tomorrow()
					: dayName((new Date(Date.now() + 8 * 3_600_000).getUTCDay() + inDays) % 7)
	);
	const owed = $derived(
		(mine.data?.fees ?? []).reduce(
			(sum, fee) => sum + (fee.waived ? 0 : fee.amount_sen - fee.paid_sen),
			0
		)
	);

	const tiles = $derived([
		{
			href: resolve(`${base}/kursus`),
			label: m.nav_courses(),
			icon: BookOpen,
			tone: 'brand',
			show: true
		},
		{
			href: resolve(`${base}/tasmik`),
			label: small ? m.tile_read() : m.nav_tasmik(),
			icon: Mic,
			tone: 'leaf',
			show: true
		},
		{
			href: resolve(`${base}/kemajuan`),
			label: small ? m.mine_progress_kid() : m.mine_progress(),
			icon: small ? Star : ChartNoAxesColumnIncreasing,
			tone: 'leaf',
			show: true
		},
		{
			href: resolve(`${base}/jadual`),
			label: m.nav_schedule(),
			icon: CalendarDays,
			tone: 'brand',
			show: true
		},
		{
			href: `${resolve(`${base}/jadual`)}?lihat=program`,
			label: m.menu_programs(),
			icon: CalendarHeart,
			tone: 'leaf',
			show: !small
		},
		{
			href: resolve(`${base}/yuran`),
			label: m.menu_fees(),
			icon: HandCoins,
			tone: 'brand',
			show: !small
		},
		{
			href: resolve(`${base}/ebook`),
			label: m.menu_ebooks(),
			icon: BookText,
			tone: 'leaf',
			show: !small
		}
	] as const);
	const say = $derived(
		[
			m.home_greeting({ name }),
			next ? m.home_continue_button({ title: next.title }) : '',
			lesson ? m.say_class({ name: lesson.name, day: classDay, time: clockText(lesson) }) : ''
		]
			.filter(Boolean)
			.join('. ')
	);
</script>

<svelte:head>
	<title>{m.home_page_title()}</title>
</svelte:head>

<header class="flex items-center gap-3">
	<Logo size={52} />
	<h1 class="min-w-0 flex-1 text-2xl leading-tight font-bold">
		<span class="block text-lg font-medium text-ink-soft">{m.home_salam()}</span>
		{name}
	</h1>
	<a
		href={resolve('/(app)/(dilindungi)/belajar/notifikasi')}
		class="btn btn-quiet relative -mr-3 px-3"
		aria-label={inbox.unread > 0 ? m.notify_bell_unread({ count: inbox.unread }) : m.notify_title()}
	>
		<Bell size={30} aria-hidden="true" />
		{#if inbox.unread > 0}
			<span
				class="absolute top-0.5 right-0.5 min-w-6 rounded-full bg-red-700 px-1.5 text-center text-sm font-bold text-white"
				aria-hidden="true">{inbox.unread}</span
			>
		{/if}
	</a>
</header>

<div class="mt-5 space-y-4">
	<section
		class="overflow-hidden rounded-[2rem] bg-brand-900 p-6 text-white"
		aria-labelledby="continue-title"
	>
		<h2 id="continue-title" class="text-lg text-brand-100">{m.home_continue_title()}</h2>
		{#if courses.loadFailed}
			<p class="mt-1 text-lg">{m.courses_load_error()}</p>
			<button
				type="button"
				class="btn mt-3 bg-white text-brand-800"
				onclick={() => learners.active && courses.load(learners.active.id, true)}
				>{m.common_retry()}</button
			>
		{:else if courses.catalog === null}
			<p class="mt-1 text-lg">{m.common_loading()}</p>
		{:else if next}
			<p class="mt-1 text-2xl leading-snug font-bold">{next.title}</p>
			<div
				class="mt-3 flex items-center gap-1.5"
				role="img"
				aria-label={m.courses_progress({ done, total })}
			>
				{#each [...Array(total).keys()] as index (index)}
					<Star
						size={small ? 34 : 26}
						class={index < done ? 'fill-gold-400 text-gold-400' : 'text-white/40'}
					/>
				{/each}
			</div>
			<a
				href="{resolve(`${base}/kursus/pelajaran`)}?id={next.id}"
				class="btn mt-5 min-h-16 w-full bg-white text-xl text-brand-800 hover:bg-brand-50"
			>
				<Play size={28} class="fill-current" aria-hidden="true" />{m.home_start()}
			</a>
		{:else}
			<p class="mt-1 text-xl font-semibold">
				{hasLessons ? m.home_all_done() : m.home_continue_empty()}
			</p>
		{/if}
	</section>

	{#if lesson}
		<a
			href={resolve(`${base}/jadual`)}
			class="flex items-center gap-4 rounded-3xl bg-leaf-700 p-5 text-white"
		>
			<Arch icon={CalendarDays} tone="clear" size="lg" />
			<span class="min-w-0 flex-1">
				<span class="block text-lg text-white/85">{m.home_next_class()}</span>
				<span class="block text-xl leading-snug font-bold">{classDay}, {clockText(lesson)}</span>
				<span class="block">{lesson.name}</span>
			</span>
		</a>
	{/if}

	{#if owed > 0 && !small}
		<a href={resolve(`${base}/yuran`)} class="card flex items-center gap-4">
			<Arch icon={HandCoins} tone="gold" />
			<span class="min-w-0 flex-1 text-lg font-semibold"
				>{m.home_owed()}<span class="block text-2xl font-bold tabular-nums">{formatRM(owed)}</span
				></span
			>
		</a>
	{/if}

	<nav aria-label={m.home_all_parts()}>
		<ul
			class={[
				'grid gap-3',
				small
					? 'grid-cols-1 min-[340px]:grid-cols-2'
					: 'grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]'
			]}
		>
			{#each tiles.filter((tile) => tile.show) as tile (tile.href)}
				<li class={small ? 'last:odd:col-span-full' : ''}>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -- an outside address, or resolved above -->
					<a
						href={tile.href}
						class={[
							'flex h-full flex-col items-center justify-center gap-3 rounded-3xl bg-white p-4 text-center leading-tight font-bold shadow-[0_1px_3px_rgb(42_13_69/0.10)] hover:bg-brand-50',
							small ? 'min-h-44 text-2xl' : 'min-h-34 text-xl'
						]}
					>
						<Arch icon={tile.icon} tone={tile.tone} size="lg" />{tile.label}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
		</ul>
	</nav>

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
</div>
