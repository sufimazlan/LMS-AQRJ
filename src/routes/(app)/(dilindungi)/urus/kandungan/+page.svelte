<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Video from '@lucide/svelte/icons/video';
	import {
		listLevels,
		openLesson,
		saveLesson,
		type LessonDraft,
		type StaffLevel
	} from '#lib/academy/staff.js';
	import { youtubeFromLink } from '#lib/academy/youtube.js';
	import { m } from '#lib/paraglide/messages.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { Act } from '#lib/ui/office/act.svelte.js';
	import Field from '#lib/ui/office/Field.svelte';
	import PageHead from '#lib/ui/office/PageHead.svelte';
	import Switch from '#lib/ui/office/Switch.svelte';
	import Told from '#lib/ui/office/Told.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Spinner from '#lib/ui/Spinner.svelte';

	const act = new Act();
	let levels = $state<StaffLevel[] | null>(null);
	let editing = $state(false);
	let editId = $state<string | null>(null);
	let draft = $state<LessonDraft>({
		level_id: '',
		title: '',
		summary: '',
		published: false,
		video: '',
		quiz: []
	});
	let video = $state('');

	const videoId = $derived(youtubeFromLink(video));
	const PLAN = { percuma: m.common_free(), asas: 'Asas', penuh: 'Penuh' } as Record<string, string>;

	const load = () => act.run(async () => (levels = await listLevels()));
	$effect(() => void load());

	function add(level: string) {
		editId = null;
		draft = { level_id: level, title: '', summary: '', published: false, video: '', quiz: [] };
		video = '';
		editing = true;
	}

	const open = (id: string) =>
		act.run(async () => {
			draft = await openLesson(id);
			editId = id;
			video = draft.video ? `https://youtu.be/${draft.video}` : '';
			editing = true;
		});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (video.trim() && !videoId) return void (act.failure = m.les_video_wrong());
		const quiz = draft.quiz
			.map((question) => {
				const kept = question.options
					.map((text, index) => ({ text: text.trim(), right: index === question.correct_index }))
					.filter((o) => o.text);
				return {
					prompt: question.prompt.trim(),
					options: kept.map((o) => o.text),
					correct_index: kept.findIndex((o) => o.right)
				};
			})
			.filter((question) => question.prompt);
		if (quiz.some((question) => question.options.length < 2 || question.correct_index < 0))
			return void (act.failure = m.les_quiz_wrong());
		if (
			await act.run(async () => {
				await saveLesson(editId, {
					...draft,
					title: draft.title.trim(),
					video: videoId ?? '',
					quiz
				});
				levels = await listLevels();
			}, m.urus_saved())
		)
			editing = false;
	}
</script>

<svelte:head><title>{m.menu_lessons()} · AQRJ</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-5">
	<PageHead title={m.menu_lessons()} />
	<p class="-mt-2 text-lg text-ink-soft">{m.les_hint()}</p>
	<Told {act} />
	{#if levels === null}
		{#if !act.failure}<Spinner />{/if}
	{:else}
		{#each levels as level (level.id)}
			<section class="card">
				<div class="flex items-center gap-4">
					<span
						class="arch flex h-15 w-12 shrink-0 items-end justify-center bg-brand-700 pb-2.5 text-2xl font-bold text-white"
						aria-hidden="true">{level.number}</span
					>
					<div class="min-w-0 flex-1">
						<h2 class="text-xl leading-snug font-bold">{level.title}</h2>
						<p class="text-ink-soft">{PLAN[level.plan]}</p>
					</div>
				</div>
				<ul class="mt-3 divide-y divide-sand-200">
					{#each level.lessons as lesson (lesson.id)}
						<li>
							<button
								type="button"
								class="flex min-h-14 w-full items-center gap-3 py-2 text-left"
								disabled={act.busy}
								onclick={() => open(lesson.id)}
							>
								<span class="flex-1 text-lg leading-snug">{lesson.title}</span>
								{#if lesson.video}<Video
										size={22}
										class="text-leaf-700"
										aria-label={m.les_has_video()}
									/>{/if}
								{#if !lesson.published}<span class="tag tag-new">{m.prog_draft()}</span>{/if}
							</button>
						</li>
					{/each}
				</ul>
				<button type="button" class="btn btn-secondary mt-2 w-full" onclick={() => add(level.id)}>
					<Plus size={22} aria-hidden="true" />{m.les_add()}
				</button>
			</section>
		{/each}
	{/if}
</div>

<Sheet title={editId ? m.les_edit() : m.les_add()} bind:open={editing}>
	<form class="space-y-5" onsubmit={save}>
		<Field label={m.les_title()} required maxlength={120} bind:value={draft.title} />
		<Field label={m.les_summary()} rows={3} maxlength={600} bind:value={draft.summary} />
		<Field
			label={m.les_video()}
			hint={m.les_video_hint()}
			type="url"
			placeholder="https://youtu.be/…"
			bind:value={video}
		/>

		<h3 class="text-xl font-bold">{m.les_quiz()}</h3>
		{#each draft.quiz as question, at (at)}
			<fieldset class="space-y-3 rounded-2xl bg-sand-100 p-4">
				<legend class="sr-only">{m.les_question({ number: at + 1 })}</legend>
				<Field
					label={m.les_question({ number: at + 1 })}
					maxlength={400}
					bind:value={question.prompt}
				/>
				<p class="hint">{m.les_pick_right()}</p>
				{#each question.options.keys() as index (index)}
					<div class="flex items-center gap-2">
						<label class="flex size-12 shrink-0 items-center justify-center">
							<span class="sr-only">{m.les_is_right({ number: index + 1 })}</span>
							<input
								type="radio"
								class="size-6 accent-leaf-700"
								value={index}
								bind:group={question.correct_index}
							/>
						</label>
						<input
							class="field min-h-13"
							aria-label={m.les_answer({ number: index + 1 })}
							placeholder={m.les_answer({ number: index + 1 })}
							maxlength={200}
							bind:value={question.options[index]}
						/>
					</div>
				{/each}
				<button type="button" class="btn btn-quiet" onclick={() => draft.quiz.splice(at, 1)}>
					<Trash2 size={20} aria-hidden="true" />{m.les_remove_question()}
				</button>
			</fieldset>
		{/each}
		<button
			type="button"
			class="btn btn-secondary w-full"
			onclick={() => draft.quiz.push({ prompt: '', options: ['', '', ''], correct_index: 0 })}
		>
			<Plus size={22} aria-hidden="true" />{m.les_add_question()}
		</button>
		<Switch label={m.les_publish()} hint={m.les_publish_hint()} bind:checked={draft.published} />
		{#if act.failure}<Notice tone="error">{act.failure}</Notice>{/if}
		<button type="submit" class="btn btn-primary btn-lg w-full" disabled={act.busy}
			>{m.urus_save()}</button
		>
	</form>
</Sheet>
