import { describe, expect, it } from 'vitest';
import { encrypt, fromBase64Url, sendPush, toBase64Url, vapidHeader } from './webpush.js';

// The worked example in RFC 8291, section 5 and appendix A.
const RFC = {
	target: {
		endpoint: 'https://push.example.net/push/JzLQ3raZJfFBR0aqvOMsLrt54w4rJUsV',
		p256dh:
			'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
		auth: 'BTBZMqHH6r4Tts7J_aSIgg'
	},
	privateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
	publicKey:
		'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
	salt: 'DGv6ra1nlYgDCS1FRnbzlw',
	body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'
};
const keys = {
	privateKey: RFC.privateKey,
	publicKey: RFC.publicKey,
	subject: 'mailto:a@example.test'
};

describe('web push', () => {
	it('matches the RFC 8291 example byte for byte', async () => {
		const body = await encrypt('When I grow up, I want to be a watermelon', RFC.target, {
			salt: fromBase64Url(RFC.salt),
			privateKey: RFC.privateKey,
			publicKey: RFC.publicKey
		});
		expect(toBase64Url(body)).toBe(RFC.body);
	});

	it('signs for the push service, in a way its public key can check', async () => {
		const header = await vapidHeader(RFC.target.endpoint, keys, 1_800_000_000_000);
		const token = /t=([^,]+)/.exec(header)![1];
		const [head, claims, signature] = token.split('.');
		expect(JSON.parse(atob(claims))).toMatchObject({
			aud: 'https://push.example.net',
			exp: 1_800_043_200
		});
		const key = await crypto.subtle.importKey(
			'raw',
			fromBase64Url(RFC.publicKey),
			{ name: 'ECDSA', namedCurve: 'P-256' },
			false,
			['verify']
		);
		const valid = await crypto.subtle.verify(
			{ name: 'ECDSA', hash: 'SHA-256' },
			key,
			fromBase64Url(signature),
			new TextEncoder().encode(`${head}.${claims}`)
		);
		expect(valid).toBe(true);
	});

	it.each([
		[201, 'sent'],
		[410, 'gone'],
		[404, 'gone'],
		[500, 'failed']
	])('reports status %i as %s', async (status, result) =>
		expect(
			await sendPush(RFC.target, { title: 'x' }, keys, async () => new Response(null, { status }))
		).toBe(result)
	);

	it('survives a network failure', async () =>
		expect(await sendPush(RFC.target, {}, keys, () => Promise.reject(new Error('offline')))).toBe(
			'failed'
		));
});
