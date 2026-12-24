import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { getSupabase } from '#lib/supabase/client.js';

// Recordings live in a private bucket. Read with plain fetch, like receipts (ADR 0003).

async function headers(): Promise<Record<string, string>> {
	const { data } = await getSupabase().auth.getSession();
	return {
		apikey: PUBLIC_SUPABASE_PUBLISHABLE_KEY,
		Authorization: `Bearer ${data.session?.access_token ?? ''}`
	};
}

/** iPhones record MP4, most other phones WebM. */
export const recordingType = (): string =>
	['audio/mp4', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported(type)) ?? '';

export async function uploadRecording(accountId: string, sound: Blob): Promise<string> {
	const mp4 = /mp4|m4a|aac/.test(sound.type);
	const path = `${accountId}/${crypto.randomUUID()}.${mp4 ? 'm4a' : 'webm'}`;
	const response = await fetch(`${PUBLIC_SUPABASE_URL}/storage/v1/object/tasmik/${path}`, {
		method: 'POST',
		headers: { ...(await headers()), 'Content-Type': mp4 ? 'audio/mp4' : 'audio/webm' },
		body: sound
	});
	if (!response.ok) throw new Error(`Upload answered ${response.status}`);
	return path;
}

export async function openRecording(path: string): Promise<string> {
	const response = await fetch(
		`${PUBLIC_SUPABASE_URL}/storage/v1/object/authenticated/tasmik/${path}`,
		{ headers: await headers() }
	);
	if (!response.ok) throw new Error(`Download answered ${response.status}`);
	return URL.createObjectURL(await response.blob());
}
