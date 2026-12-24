// The service worker makes the app installable and keeps it opening when the
// network is slow or gone. It is deliberately small:
//
//   1. On install, copy this build's files and page shells into one cache.
//   2. Serve those build files from the cache (they never change).
//   3. For page loads, prefer the network so a new release shows up at once,
//      but fall back to the cached page when the network is slow or missing.
//   4. Keep the receipt scanner's files after the first scan (about 8 MB), and the
//      recitation listener's after the first recitation (about 57 MB).
//   5. Show push notifications, and open the right page when one is tapped.
//
// It never touches: anything that is not a GET, other sites (Supabase, YouTube),
// or /api. Learner data is never stored here.
import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { self } from '$app/service-worker';

const CACHE = `aqrj-${version}`;

// Big files that few people need. The names change only when the tool itself is
// upgraded, so an app update does not make every phone download them again.
const TOOLS = { '/ocr/': 'aqrj-ocr-7', '/dengar/': 'aqrj-dengar-6' };
const toolCache = (pathname: string) =>
	Object.entries(TOOLS).find(([path]) => pathname.startsWith(path))?.[1];

/** How long a page load may wait for the network before the cached page is used. */
const NAVIGATION_TIMEOUT_MS = 3000;

/** `$app/manifest` paths are relative to where the app is served from. */
function toPathname(path: string): string {
	return new URL(path, self.registration.scope).pathname;
}

// Files with a content hash in their name, plus everything in /static.
// Video is left out: it is streamed when watched, and too big to copy up front.
const buildFiles = [...immutable, ...assets]
	.filter((file) => !/\.(mp4|webm)$/.test(file.path))
	.map((file) => toPathname(file.path))
	.filter((path) => !toolCache(path));
const buildFileSet = new Set(buildFiles);

// Public pages and the empty shells of the app pages.
const pages = prerendered.map((page) => toPathname(page.path));
const offlinePage = toPathname('offline');

/**
 * A response that arrived through a redirect cannot be used to answer a page
 * load, so store a plain copy instead.
 */
function withoutRedirect(response: Response): Response {
	if (!response.redirected) return response;

	return new Response(response.body, {
		headers: response.headers,
		status: response.status,
		statusText: response.statusText
	});
}

async function precache(): Promise<void> {
	const cache = await caches.open(CACHE);

	// The app cannot run without these, so a failure here fails the install
	// and the browser tries again on the next visit.
	await cache.addAll(buildFiles);

	// One missing page should not stop the app from being installed.
	await Promise.all(
		pages.map(async (pathname) => {
			try {
				const response = await fetch(pathname, { cache: 'no-cache' });
				if (response.ok) await cache.put(pathname, withoutRedirect(response));
			} catch {
				// Offline or blocked: the page is simply not available offline yet.
			}
		})
	);
}

async function deleteOldCaches(): Promise<void> {
	const names = await caches.keys();
	await Promise.all(
		names
			.filter((name) => name !== CACHE && !Object.values(TOOLS).includes(name))
			.map((name) => caches.delete(name))
	);
}

async function fromCache(pathname: string): Promise<Response | undefined> {
	const cache = await caches.open(CACHE);
	return cache.match(pathname, { ignoreSearch: true });
}

async function buildFile(request: Request, pathname: string): Promise<Response> {
	return (await fromCache(pathname)) ?? fetch(request);
}

async function toolFile(request: Request, name: string): Promise<Response> {
	const cache = await caches.open(name);
	const cached = await cache.match(request);
	if (cached) return cached;

	const response = await fetch(request);
	if (response.ok) await cache.put(request, response.clone());
	return response;
}

async function pageLoad(request: Request, pathname: string): Promise<Response> {
	const cached = await fromCache(pathname);

	try {
		// With a cached copy to fall back on, do not keep the person waiting on a weak signal.
		const signal = cached ? AbortSignal.timeout(NAVIGATION_TIMEOUT_MS) : undefined;
		return await fetch(request, { signal });
	} catch (error) {
		const fallback = cached ?? (await fromCache(offlinePage));
		if (fallback) return fallback;
		throw error;
	}
}

self.addEventListener('install', (event) => {
	event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
	event.waitUntil(deleteOldCaches());
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;

	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (url.pathname.startsWith(toPathname('api/'))) return;

	const tool = toolCache(url.pathname);
	if (tool) {
		event.respondWith(toolFile(request, tool));
	} else if (buildFileSet.has(url.pathname)) {
		event.respondWith(buildFile(request, url.pathname));
	} else if (request.mode === 'navigate') {
		event.respondWith(pageLoad(request, url.pathname));
	}
});

self.addEventListener('push', (event) => {
	const message = (event.data?.json() ?? {}) as {
		title?: string;
		body?: string;
		url?: string;
		kind?: string;
	};

	event.waitUntil(
		self.registration.showNotification(message.title ?? 'AQRJ', {
			body: message.body ?? '',
			icon: toPathname('icons/icon-192.png'),
			badge: toPathname('icons/icon-192.png'),
			data: { url: message.url ?? '/mula' }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const { url } = event.notification.data as { url: string };
	const target = new URL(url, self.location.origin);
	// Only ever open this app.
	if (target.origin !== self.location.origin) return;

	event.waitUntil(
		(async () => {
			const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			const open = windows[0];
			if (open) {
				await open.focus();
				// Safari may refuse to move a window it does not control yet.
				await open.navigate(target.href).catch(() => self.clients.openWindow(target.href));
			} else {
				await self.clients.openWindow(target.href);
			}
		})()
	);
});
