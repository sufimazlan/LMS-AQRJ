import { sendPush, type PushTarget } from './webpush.js';

/** Set with `npx wrangler secret put NAME`. Never in the repository. */
export type PushEnv = {
	SUPABASE_URL?: string;
	SUPABASE_SECRET_KEY?: string;
	VAPID_PUBLIC_KEY?: string;
	VAPID_PRIVATE_KEY?: string;
	/** A mailto: or https: address the push services can use to reach AQRJ. */
	VAPID_SUBJECT?: string;
};

type Outgoing = PushTarget & { title: string; body: string; url: string; kind: string };

// A Worker on the free plan may make 50 outside requests per call.
const BATCH = 40;

export function isPushReady(env: PushEnv): env is Required<PushEnv> {
	return Boolean(
		env.SUPABASE_URL &&
		env.SUPABASE_SECRET_KEY &&
		env.VAPID_PUBLIC_KEY &&
		env.VAPID_PRIVATE_KEY &&
		env.VAPID_SUBJECT
	);
}

async function call<T>(
	env: Required<PushEnv>,
	name: string,
	args: object,
	send: typeof fetch
): Promise<T> {
	const key = env.SUPABASE_SECRET_KEY;
	const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: key };
	// Older projects use a JWT service key, which also goes in Authorization.
	if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;

	const response = await send(`${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/rpc/${name}`, {
		method: 'POST',
		headers,
		body: JSON.stringify(args)
	});
	if (!response.ok) throw new Error(`${name} answered ${response.status}`);
	const text = await response.text();
	return (text ? JSON.parse(text) : undefined) as T;
}

/** Sends one batch of waiting notifications. Returns how many are still waiting. */
export async function deliver(
	env: Required<PushEnv>,
	send: typeof fetch = fetch
): Promise<{ sent: number; waiting: number }> {
	const batch = await call<Outgoing[]>(env, 'claim_push', { p_limit: BATCH }, send);
	const keys = {
		publicKey: env.VAPID_PUBLIC_KEY,
		privateKey: env.VAPID_PRIVATE_KEY,
		subject: env.VAPID_SUBJECT
	};

	const results = await Promise.all(
		batch.map(({ title, body, url, kind, ...target }) =>
			sendPush(target, { title, body, url, kind }, keys, send)
		)
	);

	const gone = batch.filter((_, i) => results[i] === 'gone').map((row) => row.endpoint);
	if (gone.length > 0) await call(env, 'drop_push', { p_endpoints: gone }, send);

	return {
		sent: results.filter((result) => result === 'sent').length,
		waiting: await call<number>(env, 'count_unsent_push', {}, send)
	};
}

/** Every few minutes: daily jobs (summary, reminders), then whatever is waiting. */
export async function runSchedule(env: PushEnv, send: typeof fetch = fetch): Promise<void> {
	if (!isPushReady(env)) return;
	await call(env, 'run_jobs', {}, send);
	await deliver(env, send);
}
