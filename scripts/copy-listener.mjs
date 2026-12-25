// Puts the recitation listener's files where the app can serve them itself, so listening
// happens on the phone and no voice is sent anywhere. Runs before every build and dev start;
// static/dengar is not committed.
//
// The listener is Tilawa (https://github.com/yazinsai/tilawa, MIT). Its two models are
// downloaded once from its releases and checked against the fingerprints below.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = 'static/dengar';
const release = 'https://github.com/yazinsai/tilawa/releases/download/models-v6';
const MODELS = [
	{
		file: 'stream.onnx',
		from: 'tilawa-v6-lite-int8-2.onnx',
		sha256: 'fa3afec750979740f4477cee9837f9fbe07290eea239e11743baddb06f19d8a0'
	},
	{
		file: 'check.onnx',
		from: 'tilawa-v6-verifier-int8-2.onnx',
		sha256: '292b3eb01361e3d6c43b4ab07f68770026708e74abd0f9b0a91fc95057299a2a'
	}
];

mkdirSync(out, { recursive: true });
copyFileSync('node_modules/@tilawa/core/assets/ref-v6-45.json', join(out, 'quran.json'));
// The plain engine: the one with graphics support is over Cloudflare's 25 MB limit for a file.
const ort = 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded';
copyFileSync(`${ort}.mjs`, join(out, 'ort.js'));
copyFileSync(`${ort}.wasm`, join(out, 'ort.wasm'));

/** @param {Uint8Array} bytes */
const fingerprint = (bytes) => createHash('sha256').update(bytes).digest('hex');

await Promise.all(
	MODELS.map(async ({ file, from, sha256 }) => {
		const path = join(out, file);
		if (existsSync(path) && fingerprint(readFileSync(path)) === sha256) return;
		console.log(`Downloading ${from}`);
		const response = await fetch(`${release}/${from}`);
		if (!response.ok) throw new Error(`${from}: ${response.status}`);
		const bytes = new Uint8Array(await response.arrayBuffer());
		if (fingerprint(bytes) !== sha256) throw new Error(`${from}: not the file we expected`);
		writeFileSync(path, bytes);
	})
);
