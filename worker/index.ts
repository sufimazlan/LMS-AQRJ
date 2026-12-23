// What Cloudflare runs. SvelteKit's own Worker answers requests; this file adds
// the timer (see "triggers" in wrangler.jsonc) for daily summaries and reminders.
import app from '../.svelte-kit/cloudflare/_worker.js';
import { runSchedule, type PushEnv } from '../src/lib/server/push/deliver.ts';

export default {
	fetch: app.fetch,
	scheduled(_event: ScheduledController, env: PushEnv, context: ExecutionContext) {
		context.waitUntil(runSchedule(env));
	}
};
