// Makes the key pair that signs push notifications:  npm run vapid
// Run it once. Changing the keys later means everyone must turn notifications on again.
const { publicKey, privateKey } = await crypto.subtle.generateKey(
	{ name: 'ECDSA', namedCurve: 'P-256' },
	true,
	['sign']
);
const point = Buffer.from(await crypto.subtle.exportKey('raw', publicKey)).toString('base64url');
const { d } = await crypto.subtle.exportKey('jwk', privateKey);

console.log(`PUBLIC_VAPID_KEY and VAPID_PUBLIC_KEY (public):\n${point}\n`);
console.log(`VAPID_PRIVATE_KEY (secret, only for "wrangler secret put"):\n${d}`);
