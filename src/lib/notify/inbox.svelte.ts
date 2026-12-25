import { getSupabase } from '#lib/supabase/client.js';
import type { NotificationRow } from '#lib/supabase/database.types.js';

/** The person's own notifications. Refreshed while the app is open and visible. */
class Inbox {
	/** null until the first load finishes. */
	list = $state<NotificationRow[] | null>(null);
	failed = $state(false);
	#timer: ReturnType<typeof setInterval> | null = null;

	get unread(): number {
		return this.list?.filter((row) => row.read_at === null).length ?? 0;
	}

	/** Call from a layout. Returns the function that stops it. */
	start(): () => void {
		const refresh = () => {
			if (document.visibilityState === 'visible') void this.load();
		};
		void this.load();
		this.#timer = setInterval(refresh, 60_000);
		document.addEventListener('visibilitychange', refresh);

		return () => {
			if (this.#timer) clearInterval(this.#timer);
			document.removeEventListener('visibilitychange', refresh);
		};
	}

	async load(): Promise<void> {
		const { data, error } = await getSupabase()
			.from('notifications')
			.select('id, account_id, kind, title, body, url, created_at, read_at')
			.order('created_at', { ascending: false })
			.limit(100);
		this.failed = error !== null;
		if (data) this.list = data;
	}

	async markRead(ids: string[]): Promise<void> {
		if (ids.length === 0) return;
		const now = new Date().toISOString();
		this.list =
			this.list?.map((row) => (ids.includes(row.id) ? { ...row, read_at: now } : row)) ?? null;
		await getSupabase().from('notifications').update({ read_at: now }).in('id', ids);
	}

	reset(): void {
		this.list = null;
		this.failed = false;
	}
}

export const inbox = new Inbox();
