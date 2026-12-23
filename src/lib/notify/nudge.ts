import { getSupabase } from '#lib/supabase/client.js';

/**
 * Asks the server to send waiting notifications now. Nobody waits for this: if
 * it fails, the timer on the server sends them within five minutes.
 */
export function nudgePush(): void {
	void (async () => {
		const { data } = await getSupabase().auth.getSession();
		const headers = { Authorization: `Bearer ${data.session?.access_token ?? ''}` };
		// A big announcement goes out in batches.
		for (let round = 0; round < 30; round += 1) {
			const response = await fetch('/api/push', { method: 'POST', headers });
			if (!response.ok) return;
			const { waiting } = (await response.json()) as { waiting?: number };
			if (!waiting) return;
		}
	})().catch(() => {});
}
