import { env as workerEnv } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { deliver, isPushReady, type PushEnv } from '#lib/server/push/deliver.js';

export const prerender = false;

const answer = (body: object, status = 200) =>
	Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/**
 * The app calls this right after something worth telling, so phones ring at once
 * instead of at the next scheduled run. It only empties the queue: what is sent,
 * and to whom, is decided in the database.
 */
export const POST: RequestHandler = async ({ request, fetch }) => {
	const env = workerEnv as PushEnv;
	if (!isPushReady(env)) return answer({ ok: false, reason: 'not_configured' });

	const token = request.headers.get('authorization') ?? '';
	const who = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/user`, {
		headers: { apikey: env.SUPABASE_SECRET_KEY, authorization: token }
	});
	if (!token || !who.ok) return answer({ ok: false, reason: 'not_signed_in' }, 401);

	try {
		return answer({ ok: true, ...(await deliver(env)) });
	} catch (error) {
		console.error('push delivery failed', error);
		return answer({ ok: false, reason: 'failed' }, 502);
	}
};
