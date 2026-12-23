/**
 * Web Push by hand: message encryption (RFC 8291, aes128gcm) and the VAPID
 * signature (RFC 8292). Only Web Crypto, so it runs on Cloudflare Workers.
 */
const encoder = new TextEncoder();

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

type Bytes = Uint8Array<ArrayBuffer>;

export function fromBase64Url(text: string): Bytes {
	const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
	return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function toBase64Url(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

function join(...parts: Uint8Array[]): Bytes {
	const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
	let at = 0;
	for (const part of parts) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}

/** A P-256 private key as JWK, from its raw private and public halves. */
function jwk(privateKey: string, publicKey: string): JsonWebKey {
	const point = fromBase64Url(publicKey);
	return {
		kty: 'EC',
		crv: 'P-256',
		d: privateKey,
		x: toBase64Url(point.slice(1, 33)),
		y: toBase64Url(point.slice(33, 65))
	};
}

async function hkdf(salt: Bytes, secret: Bytes, info: Bytes, length: number): Promise<Bytes> {
	const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
	return new Uint8Array(
		await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8)
	);
}

/** For tests only: fixed keys and salt instead of fresh random ones. */
type Fixed = { salt: Bytes; privateKey: string; publicKey: string };

export async function encrypt(text: string, target: PushTarget, fixed?: Fixed): Promise<Bytes> {
	const curve = { name: 'ECDH', namedCurve: 'P-256' };
	const theirPoint = fromBase64Url(target.p256dh);
	const theirKey = await crypto.subtle.importKey('raw', theirPoint, curve, false, []);

	let privateKey: CryptoKey;
	let ourPoint: Bytes;
	if (fixed) {
		privateKey = await crypto.subtle.importKey(
			'jwk',
			jwk(fixed.privateKey, fixed.publicKey),
			curve,
			false,
			['deriveBits']
		);
		ourPoint = fromBase64Url(fixed.publicKey);
	} else {
		const pair = (await crypto.subtle.generateKey(curve, true, ['deriveBits'])) as CryptoKeyPair;
		privateKey = pair.privateKey;
		ourPoint = new Uint8Array(
			(await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer
		);
	}

	const shared = new Uint8Array(
		await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, privateKey, 256)
	);
	const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
	const info = join(encoder.encode('WebPush: info\0'), theirPoint, ourPoint);
	const secret = await hkdf(fromBase64Url(target.auth), shared, info, 32);
	const contentKey = await hkdf(salt, secret, encoder.encode('Content-Encoding: aes128gcm\0'), 16);
	const nonce = await hkdf(salt, secret, encoder.encode('Content-Encoding: nonce\0'), 12);

	const aes = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
	// The byte 2 marks the last (here: only) record.
	const sealed = new Uint8Array(
		await crypto.subtle.encrypt(
			{ name: 'AES-GCM', iv: nonce },
			aes,
			join(encoder.encode(text), new Uint8Array([2]))
		)
	);

	const header = new Uint8Array(21);
	header.set(salt, 0);
	new DataView(header.buffer).setUint32(16, 4096);
	header[20] = ourPoint.length;
	return join(header, ourPoint, sealed);
}

/** Proves to the push service that the message comes from this app. */
export async function vapidHeader(
	endpoint: string,
	keys: VapidKeys,
	now = Date.now()
): Promise<string> {
	const part = (value: object) => toBase64Url(encoder.encode(JSON.stringify(value)));
	const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
		aud: new URL(endpoint).origin,
		exp: Math.floor(now / 1000) + 12 * 3600,
		sub: keys.subject
	})}`;
	const algorithm = { name: 'ECDSA', namedCurve: 'P-256' };
	const key = await crypto.subtle.importKey(
		'jwk',
		jwk(keys.privateKey, keys.publicKey),
		algorithm,
		false,
		['sign']
	);
	const signature = await crypto.subtle.sign(
		{ name: 'ECDSA', hash: 'SHA-256' },
		key,
		encoder.encode(unsigned)
	);
	return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}

/** Sends one message. `gone` means the phone no longer wants messages from this app. */
export async function sendPush(
	target: PushTarget,
	message: object,
	keys: VapidKeys,
	send: typeof fetch = fetch
): Promise<'sent' | 'gone' | 'failed'> {
	try {
		const response = await send(target.endpoint, {
			method: 'POST',
			headers: {
				Authorization: await vapidHeader(target.endpoint, keys),
				'Content-Encoding': 'aes128gcm',
				'Content-Type': 'application/octet-stream',
				TTL: '43200',
				Urgency: 'high'
			},
			body: await encrypt(JSON.stringify(message), target)
		});
		if (response.status === 404 || response.status === 410) return 'gone';
		return response.ok ? 'sent' : 'failed';
	} catch {
		return 'failed';
	}
}
