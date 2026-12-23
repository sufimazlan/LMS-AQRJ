import { expect, it } from 'vitest';
import { deliver, isPushReady } from './deliver.js';

const env = {
	SUPABASE_URL: 'https://db.example.test/',
	SUPABASE_SECRET_KEY: 'sb_secret_x',
	VAPID_PUBLIC_KEY:
		'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
	VAPID_PRIVATE_KEY: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
	VAPID_SUBJECT: 'mailto:a@example.test'
};
const phone = (name: string) => ({
	title: 'Duit masuk RM120.00',
	body: 'AQRJ',
	url: '/urus',
	kind: 'transaksi',
	endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
	p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
	auth: 'BTBZMqHH6r4Tts7J_aSIgg'
});

it('sends to every phone and forgets the ones that are gone', async () => {
	const calls: { url: string; body: unknown }[] = [];
	const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(input);
		if (url.startsWith('https://db.example.test/rest/v1/rpc/')) {
			calls.push({ url: url.split('/').pop()!, body: JSON.parse(init!.body as string) });
			if (url.endsWith('claim_push')) return Response.json([phone('a'), phone('b')]);
			if (url.endsWith('count_unsent_push')) return Response.json(3);
			return new Response(null, { status: 204 });
		}
		return new Response(null, { status: url.endsWith('/b') ? 410 : 201 });
	}) as typeof fetch;

	expect(await deliver(env, send)).toEqual({ sent: 1, waiting: 3 });
	expect(calls.find((call) => call.url === 'drop_push')?.body).toEqual({
		p_endpoints: ['https://fcm.googleapis.com/fcm/send/b']
	});
});

it('stays off until every secret is set', () => {
	expect(isPushReady(env)).toBe(true);
	expect(isPushReady({ ...env, VAPID_PRIVATE_KEY: '' })).toBe(false);
});
