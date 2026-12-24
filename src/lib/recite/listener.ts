import type { EngineEvent, ModelStorage, Tilawa, TilawaSession } from '@tilawa/core';
import { createTilawa, prepareMicrophone } from '@tilawa/core/web';
import type { Part } from '#lib/academy/progress.js';
import { partsHeard, slipsOf, type Slip } from './heard.js';

/**
 * Listens to a recitation on the phone itself and says which verses it was.
 * Nothing is recorded and no sound leaves the phone.
 * Import this file dynamically: the listener is about 55 MB the first time (ADR 0005).
 */
export type Heard = { parts: Part[]; slips: Slip[]; seconds: number };

const RATE = 16_000;
/** Beyond this a phone would take too long to check a second time. */
const CHECK_SECONDS = 180;
export const LONGEST_SECONDS = 15 * 60;

const files = () => new URL('/dengar/', window.location.origin).href;

// The library looks for its files in a store before it goes to its own website. Ours is a
// store that reads them from our own server. The service worker keeps them after that, and
// the library checks each one's fingerprint.
const FILES: [RegExp, string][] = [
	[/model\.onnx$/, 'stream.onnx'],
	[/verifier\.onnx$/, 'check.onnx'],
	[/ref-/, 'quran.json']
];
const TOTAL_BYTES = 41_697_136;

function ourFiles(onProgress: (share: number) => void): ModelStorage {
	let loaded = 0;
	return {
		async get(key) {
			const known = FILES.find(([pattern]) => pattern.test(key));
			if (!known) return null;
			const response = await fetch(files() + known[1]);
			if (!response.ok || !response.body) throw new Error(`${known[1]}: ${response.status}`);
			const parts: Uint8Array[] = [];
			let size = 0;
			const reader = response.body.getReader();
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				parts.push(value);
				size += value.length;
				loaded += value.length;
				// The last bit is for starting it up.
				onProgress(Math.min(0.97, loaded / TOTAL_BYTES));
			}
			const bytes = new Uint8Array(size);
			let at = 0;
			for (const part of parts) {
				bytes.set(part, at);
				at += part.length;
			}
			return bytes;
		},
		put: async () => {},
		delete: async () => {},
		keys: async () => []
	};
}

let engine: Promise<Tilawa> | null = null;

/** Gets the listener ready. `onProgress` goes from 0 to 1. */
export async function prepareListener(onProgress: (share: number) => void): Promise<void> {
	const base = files();
	engine ??= createTilawa({
		// Never tell the makers of the library who uses it.
		telemetry: false,
		assetBase: base,
		storage: ourFiles(onProgress),
		// The engine takes two addresses as well as the one that its type allows.
		wasmPaths: { mjs: `${base}ort.js`, wasm: `${base}ort.wasm` } as unknown as string
	});
	try {
		await engine;
	} catch (error) {
		engine = null;
		throw error;
	}
}

export type Listening = {
	/** Stops the microphone and says what was heard. */
	finish(): Promise<Heard>;
	cancel(): void;
};

type Live = { onHeard: (parts: Part[]) => void; onLevel: (share: number) => void };

/**
 * Call this straight from the tap: an iPhone only opens the microphone then.
 * The listener must be ready.
 */
export function listenLive({ onHeard, onLevel }: Live): Promise<Listening> {
	const prepared = prepareMicrophone();
	return (async () => {
		const tilawa = await ready();
		const hearing = begin(tilawa, onHeard);
		const mic = await tilawa.listen(hearing.session, {
			prepared,
			// About -60 dB is a quiet room and -15 dB a voice close by.
			onLevel: (db) => onLevel(Math.min(1, Math.max(0, (db + 60) / 45)))
		});
		return {
			async finish() {
				await mic.stop();
				return hearing.result();
			},
			cancel() {
				prepared.release();
				hearing.session.dispose();
			}
		};
	})().catch((error) => {
		prepared.release();
		throw error;
	});
}

/** A voice note, for a recitation sent on WhatsApp. */
export async function listenToFile(
	file: Blob,
	onProgress: (share: number) => void
): Promise<Heard> {
	const tilawa = await ready();
	const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
	const length = Math.min(sound.length, LONGEST_SECONDS * sound.sampleRate);
	const pcm = new Float32Array(length);
	for (let channel = 0; channel < sound.numberOfChannels; channel += 1) {
		const data = sound.getChannelData(channel);
		for (let i = 0; i < length; i += 1) pcm[i] += data[i] / sound.numberOfChannels;
	}
	const hearing = begin(tilawa, () => {});
	await push(hearing.session, pcm, onProgress);
	return hearing.result();
}

const ready = () => engine ?? Promise.reject(new Error('The listener is not ready'));

/** Feeds sound a little at a time, so that the screen stays alive. */
async function push(
	session: TilawaSession,
	pcm: Float32Array,
	onProgress?: (share: number) => void
) {
	const step = RATE / 2;
	for (let at = 0; at < pcm.length; at += step) {
		await session.pushAudio(pcm.subarray(at, at + step), RATE);
		onProgress?.(Math.min(1, (at + step) / pcm.length));
		await new Promise((resolve) => setTimeout(resolve));
	}
	await session.end();
}

/** The microphone gives thousands of tiny pieces. */
function joined(pieces: Float32Array[]): Float32Array {
	const all = new Float32Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
	let at = 0;
	for (const piece of pieces) {
		all.set(piece, at);
		at += piece.length;
	}
	return all;
}

function begin(tilawa: Tilawa, onHeard: (parts: Part[]) => void) {
	const session = tilawa.startFreeRecitation();
	const events: EngineEvent[] = [];
	session.subscribe((event) => {
		if (event.type !== 'position') return;
		events.push(event);
		onHeard(partsHeard(events));
	});

	// The sound stays in memory until the result is ready, and then it is gone.
	let sound: Float32Array[] = [];
	let samples = 0;
	const forward = session.pushAudio.bind(session);
	session.pushAudio = (pcm, rate) => {
		samples += pcm.length;
		if (samples <= CHECK_SECONDS * RATE) sound.push(pcm.slice() as Float32Array);
		return forward(pcm, rate);
	};

	return {
		session,
		async result(): Promise<Heard> {
			const parts = partsHeard(events);
			let slips = slipsOf(session.mistakes());
			session.dispose();
			// It finds twice as many slips when it knows the passage, so it listens again.
			if (parts.length === 1 && samples <= CHECK_SECONDS * RATE) {
				const again = tilawa.startMemorization({
					surah: parts[0].n,
					fromAyah: parts[0].first,
					toAyah: parts[0].last
				});
				await push(again, joined(sound));
				slips = slipsOf(again.mistakes());
				again.dispose();
			}
			sound = [];
			return { parts, slips, seconds: Math.round(samples / RATE) };
		}
	};
}
