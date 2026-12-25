<script lang="ts">
	import Camera from '@lucide/svelte/icons/camera';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import SwitchCamera from '@lucide/svelte/icons/switch-camera';
	import Search from '@lucide/svelte/icons/search';
	import type {
		CheckIn,
		ClassRow,
		EnrolmentRow,
		StudentRow
	} from '#lib/supabase/database.types.js';
	import { cardCode } from '#lib/academy/card.js';
	import {
		checkIn,
		checkInByName,
		listAttendance,
		listClasses,
		listEnrolments,
		listStudents
	} from '#lib/academy/staff.js';
	import { OfficeError } from '#lib/office/api.js';
	import { today, weekday } from '#lib/office/dates.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import { problemText } from '#lib/ui/office/problem.js';
	import Told from '#lib/ui/office/Told.svelte';

	// Stands at the door on a phone or tablet. Students hold their card in front of it.
	const act = new Act();
	const canScan = Boolean(navigator.mediaDevices?.getUserMedia);

	let students = $state<StudentRow[]>([]);
	let classes = $state<ClassRow[]>([]);
	let enrolments = $state<EnrolmentRow[]>([]);
	let here = $state<string[]>([]);
	let find = $state('');

	let video = $state<HTMLVideoElement>();
	let stream = $state<MediaStream | null>(null);
	let facing = $state<'user' | 'environment'>('user');
	let noCamera = $state(false);
	let opening = $state(false);

	type Shown = { good: boolean; title: string; more: string };
	let shown = $state<Shown | null>(null);
	let hide: ReturnType<typeof setTimeout> | undefined;

	const meeting = $derived(
		classes.filter((row) => row.active && row.days.includes(weekday(today()))).map((row) => row.id)
	);
	const expected = $derived(
		students.filter(
			(row) =>
				row.active &&
				enrolments.some((item) => item.student_id === row.id && meeting.includes(item.class_id))
		)
	);
	const waiting = $derived(
		(find.trim() ? students.filter((row) => row.active) : expected).filter(
			(row) => !here.includes(row.id) && row.name.toLowerCase().includes(find.trim().toLowerCase())
		)
	);
	const arrived = $derived(
		here.map((id) => students.find((row) => row.id === id)?.name).filter(Boolean)
	);

	$effect(() => {
		void act.run(async () => {
			[students, classes, enrolments] = await Promise.all([
				listStudents(),
				listClasses(),
				listEnrolments()
			]);
			const marks = await Promise.all(
				classes
					.filter((row) => row.days.includes(weekday(today())))
					.map((row) => listAttendance(row.id, today()))
			);
			here = marks
				.flat()
				.filter((row) => row.status === 'hadir' || row.status === 'lewat')
				.map((row) => row.student_id);
		});
	});

	let sound: AudioContext | undefined;
	/** High for "in", low for "look at the screen". Nobody has to watch the phone. */
	function beep(good: boolean) {
		if (!sound) return;
		const tone = sound.createOscillator();
		const volume = sound.createGain();
		tone.frequency.value = good ? 880 : 260;
		volume.gain.setValueAtTime(0.25, sound.currentTime);
		volume.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + 0.35);
		tone.connect(volume).connect(sound.destination);
		tone.start();
		tone.stop(sound.currentTime + 0.35);
	}

	function tell(next: Shown) {
		shown = next;
		beep(next.good);
		clearTimeout(hide);
		hide = setTimeout(() => (shown = null), 4000);
	}

	async function arrive(work: () => Promise<CheckIn>) {
		try {
			const { result, name, status, student_id, class: room = '' } = await work();
			if (result === 'tiada_kelas') {
				tell({ good: false, title: m.in_no_class({ name }), more: m.in_no_class_hint() });
				return;
			}
			if (!here.includes(student_id)) here = [student_id, ...here];
			tell({
				good: true,
				title:
					result === 'sudah'
						? m.in_again({ name })
						: status === 'lewat'
							? m.in_late({ name })
							: m.in_came({ name }),
				more: room
			});
		} catch (error) {
			const unknown = error instanceof OfficeError && error.message === 'Unknown card';
			tell({
				good: false,
				title: unknown ? m.in_unknown() : problemText(error),
				more: m.in_unknown_hint()
			});
		}
	}

	async function open(side = facing) {
		opening = true;
		noCamera = false;
		sound ??= new AudioContext();
		void sound.resume();
		close();
		try {
			const next = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: side, width: { ideal: 1280 }, height: { ideal: 960 } }
			});
			facing = side;
			stream = next;
		} catch {
			noCamera = true;
		}
		opening = false;
	}
	function close() {
		stream?.getTracks().forEach((track) => track.stop());
		stream = null;
	}

	$effect(() => {
		if (!stream || !video) return;
		const player = video;
		player.srcObject = stream;
		void player.play().catch(() => {});

		let going = true;
		let lock: WakeLockSentinel | undefined;
		// Keep the screen on at the door.
		const stayOn = async () => {
			if (document.visibilityState !== 'visible') return;
			try {
				lock = await navigator.wakeLock?.request('screen');
				if (!going) void lock?.release();
			} catch {
				// A low battery may refuse. Scanning still works.
			}
		};
		void stayOn();
		document.addEventListener('visibilitychange', stayOn);
		void scan(player, () => going);
		return () => {
			going = false;
			document.removeEventListener('visibilitychange', stayOn);
			void lock?.release();
		};
	});
	$effect(() => () => {
		close();
		clearTimeout(hide);
		void sound?.close();
	});

	async function scan(player: HTMLVideoElement, going: () => boolean) {
		const { default: read } = await import('jsqr');
		const canvas = document.createElement('canvas');
		const pen = canvas.getContext('2d', { willReadFrequently: true });
		/** A card is held up for a moment, so the same one is not sent again and again. */
		const seen: Record<string, number> = {};
		while (going() && pen) {
			await new Promise((resolve) => setTimeout(resolve, 150));
			if (!player.videoWidth || document.hidden) continue;
			const scale = Math.min(1, 640 / Math.max(player.videoWidth, player.videoHeight));
			canvas.width = Math.round(player.videoWidth * scale);
			canvas.height = Math.round(player.videoHeight * scale);
			pen.drawImage(player, 0, 0, canvas.width, canvas.height);
			const { data, width, height } = pen.getImageData(0, 0, canvas.width, canvas.height);
			const code = cardCode(read(data, width, height)?.data ?? '');
			if (!code || Date.now() - (seen[code] ?? 0) < 8000) continue;
			seen[code] = Date.now();
			await arrive(() => checkIn(code));
			seen[code] = Date.now();
		}
	}
</script>

<svelte:head><title>{m.in_title()} · AQRJ</title></svelte:head>

<PageHead title={m.in_title()} />

<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
	<section class="space-y-4">
		<Told {act} />
		<div
			class="relative flex min-h-80 flex-col items-center justify-center overflow-hidden rounded-[2rem] bg-brand-900 text-center text-white"
		>
			{#if stream}
				<video
					bind:this={video}
					playsinline
					muted
					class={[
						'aspect-[3/4] w-full object-cover sm:aspect-[4/3]',
						facing === 'user' && '-scale-x-100'
					]}
				></video>
				{#if !shown}
					<p
						class="absolute inset-x-4 bottom-4 rounded-2xl bg-brand-900/85 px-4 py-3 text-xl font-bold"
					>
						{m.in_show()}
					</p>
				{/if}
			{:else}
				<div class="p-6">
					<Camera size={64} class="mx-auto" aria-hidden="true" />
					<p class="mt-3 text-lg">{m.in_hint()}</p>
					{#if canScan}
						<button
							type="button"
							class="btn mt-5 min-h-16 bg-white px-8 text-xl text-brand-800 hover:bg-brand-50"
							disabled={opening}
							onclick={() => open()}>{m.in_start()}</button
						>
					{/if}
				</div>
			{/if}
			<div aria-live="assertive">
				{#if shown}
					<div
						class={[
							'absolute inset-0 flex flex-col items-center justify-center gap-3 p-6',
							shown.good ? 'bg-leaf-700' : 'bg-gold-400 text-ink'
						]}
					>
						{#if shown.good}<CircleCheck size={88} aria-hidden="true" />{:else}<CircleAlert
								size={88}
								aria-hidden="true"
							/>{/if}
						<p class="text-3xl leading-tight font-bold">{shown.title}</p>
						<p class="text-xl">{shown.more}</p>
					</div>
				{/if}
			</div>
		</div>
		{#if noCamera || !canScan}<Notice tone="error">{m.in_no_camera()}</Notice>{/if}
		{#if stream}
			<div class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
				<button
					type="button"
					class="btn btn-secondary btn-lg"
					disabled={opening}
					onclick={() => open(facing === 'user' ? 'environment' : 'user')}
				>
					<SwitchCamera size={24} aria-hidden="true" />{m.in_flip()}
				</button>
				<button type="button" class="btn btn-quiet btn-lg" onclick={close}>{m.in_stop()}</button>
			</div>
		{/if}
		<p class="text-ink-soft">{m.in_auto()}</p>
	</section>

	<div class="space-y-5">
		<section class="card">
			<h2 class="text-xl font-bold">{m.in_today({ count: here.length })}</h2>
			{#if arrived.length}
				<ul class="mt-3 flex flex-wrap gap-2">
					{#each arrived as name, index (index)}<li class="tag tag-good text-base">
							{name}
						</li>{/each}
				</ul>
			{:else}<p class="mt-1 text-ink-soft">{m.in_nobody()}</p>{/if}
		</section>

		<section class="card">
			<h2 class="text-xl font-bold">{m.in_by_name()}</h2>
			<label class="relative mt-3 block">
				<span class="sr-only">{m.people_search()}</span>
				<Search size={22} class="absolute top-4 left-4 text-ink-soft" aria-hidden="true" />
				<input
					class="field min-h-14 pl-13 text-lg"
					type="search"
					placeholder={m.people_search()}
					bind:value={find}
				/>
			</label>
			<ul class="mt-2 divide-y divide-sand-200">
				{#each waiting.slice(0, 30) as row (row.id)}
					<li class="flex items-center gap-3 py-2">
						<span class="min-w-0 flex-1 text-lg">{row.name}</span>
						<button
							type="button"
							class="btn btn-secondary"
							onclick={() => arrive(() => checkInByName(row.id))}>{m.in_mark()}</button
						>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</div>
