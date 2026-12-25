/** The video's id from any YouTube link a teacher may paste, or null. */
export function youtubeFromLink(link: string): string | null {
	const text = link.trim();
	if (/^[\w-]{11}$/.test(text)) return text;
	const found =
		/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/.exec(
			text
		);
	return found?.[1] ?? null;
}
