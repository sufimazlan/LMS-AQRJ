// Builds the try-it-yourself version of the app:  npm run demo
//
// The same screens and the same database rules, with made-up people and no accounts. The
// database runs inside the browser (PGlite). The result in .demo/build is a folder of plain
// files that works from any address. It is for showing the app, never for real students.
import { execFileSync } from 'node:child_process';
import {
	cpSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync
} from 'node:fs';

const OUT = '.demo';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const name of ['src', 'static', 'messages', 'project.inlang', 'package.json', 'tsconfig.json'])
	cpSync(name, `${OUT}/${name}`, { recursive: true });
symlinkSync('../node_modules', `${OUT}/node_modules`);

/**
 * Changes one file of the copy, and stops when the text to change is no longer there.
 * @param {string} path @param {[string | RegExp, string][]} changes
 */
function patch(path, changes) {
	let text = readFileSync(`${OUT}/${path}`, 'utf8');
	for (const [from, to] of changes) {
		const next = text.replace(from, to);
		if (next === text) throw new Error(`${path}: nothing matches ${from}`);
		text = next;
	}
	writeFileSync(`${OUT}/${path}`, text);
}

// The database, its rules and the sample data.
mkdirSync(`${OUT}/src/lib/demo`);
cpSync('demo/app/client.ts', `${OUT}/src/lib/supabase/client.ts`);
cpSync('demo/app/backend.ts', `${OUT}/src/lib/demo/backend.ts`);
cpSync('demo/app/start.svelte', `${OUT}/src/lib/demo/Start.svelte`);
cpSync('demo/stubs.sql', `${OUT}/src/lib/demo/stubs.sql`);
cpSync('demo/demo.sql', `${OUT}/src/lib/demo/demo.sql`);
cpSync('supabase/seed.sql', `${OUT}/src/lib/demo/seed.sql`);
cpSync('supabase/migrations', `${OUT}/src/lib/demo/migrations`, { recursive: true });
mkdirSync(`${OUT}/static/pg`);
const pg = 'node_modules/@electric-sql/pglite/dist';
cpSync(`${pg}/pglite.wasm`, `${OUT}/static/pg/pglite.wasm`);
cpSync(`${pg}/initdb.wasm`, `${OUT}/static/pg/initdb.wasm`);
// Not every host serves .data files, so it carries a name that they all know.
cpSync(`${pg}/pglite.data`, `${OUT}/static/pg/data.wasm`);

// No service worker, no server and no accounts.
rmSync(`${OUT}/src/service-worker`, { recursive: true, force: true });
rmSync(`${OUT}/src/routes/api`, { recursive: true, force: true });
writeFileSync(
	`${OUT}/src/routes/+layout.ts`,
	'export const ssr = false;\nexport const prerender = false;\n'
);
rmSync(`${OUT}/src/routes/(public)/+layout.ts`);
rmSync(`${OUT}/src/routes/(app)/+layout.ts`);
patch('src/routes/+layout.svelte', [
	[
		"import './layout.css';",
		"import './layout.css';\n\timport Start from '#lib/demo/Start.svelte';"
	],
	['{@render children()}', '<Start>{@render children()}</Start>']
]);
patch('src/app.html', [
	[/\t*<link rel="manifest".*\n/, ''],
	[
		'%sveltekit.head%',
		`<title>AQRJ</title>
		<meta name="claude:search" content="Sistem AQRJ: kelas, kehadiran, yuran, pertanyaan, tasmik, program, kewangan. Data contoh." />
		<script>
			window.DEMO_HOME = new URL('.', location.href).href;
			history.replaceState(null, '', window.DEMO_HOME);
		</script>
		%sveltekit.head%`
	]
]);
patch('src/routes/(public)/+page.svelte', [
	["resolve('/api/video/[name]', { name: 'kelas' })", 'classVideo'],
	["resolve('/api/video/[name]', { name: 'kelas-av1' })", 'classVideoAv1'],
	[
		"import Logo from '#lib/ui/Logo.svelte';",
		"import Logo from '#lib/ui/Logo.svelte';\n\timport classVideo from '#lib/assets/kelas.mp4?url';\n\timport classVideoAv1 from '#lib/assets/kelas.av1.mp4?url';"
	],
	['src={TEACHER.photo}', "src={asset('images/ustazah.webp')}"]
]);
patch('src/lib/office/ocr.ts', [
	[
		"new URL('/ocr/', window.location.origin).href",
		"new URL('ocr/', (window as unknown as { DEMO_HOME: string }).DEMO_HOME).href"
	]
]);
// Not every host serves .onnx files, so they carry a name that they all know.
for (const name of ['stream', 'check'])
	renameSync(`${OUT}/static/dengar/${name}.onnx`, `${OUT}/static/dengar/${name}.wasm`);
patch('src/lib/recite/listener.ts', [
	[
		"new URL('/dengar/', window.location.origin).href",
		"new URL('dengar/', (window as unknown as { DEMO_HOME: string }).DEMO_HOME).href"
	],
	["'stream.onnx'", "'stream.wasm'"],
	["'check.onnx'", "'check.wasm'"]
]);
patch('src/lib/ui/NotificationList.svelte', [
	[
		'goto(row.url)',
		"goto(new URL(row.url.slice(1), (window as unknown as { DEMO_HOME: string }).DEMO_HOME).pathname + new URL(row.url, 'https://x.invalid').search)"
	]
]);
// Made-up phone numbers may belong to someone, so WhatsApp opens without one.
patch('src/lib/ui/WhatsApp.svelte', [['https://wa.me/{number}', 'https://wa.me/']]);
// A page inside another page may not download by itself.
patch('src/lib/office/files.ts', [
	[
		'	const url = URL.createObjectURL(blob);',
		`	const host = (window as unknown as { claude?: { use(name: string): Promise<{ save(file: { filename: string; data: Blob }): Promise<unknown> }> } }).claude;
	if (host) {
		void host.use('downloads').then((downloads) => downloads.save({ filename: name, data: blob }));
		return;
	}
	const url = URL.createObjectURL(blob);`
	]
]);

writeFileSync(
	`${OUT}/vite.config.ts`,
	`import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	resolve: { alias: { 'onnxruntime-web/all': '${process.cwd()}/node_modules/onnxruntime-web/dist/ort.wasm.min.mjs' } },
	build: { chunkSizeWarningLimit: 5000 },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: { runes: ({ filename }) => (filename.includes('node_modules') ? undefined : true) },
			adapter: adapter({ pages: 'build', assets: 'build', fallback: 'app.html', strict: false }),
			// Some hosts keep names that start with _ for themselves.
			appDir: 'app',
			paths: { relative: true },
			output: { bundleStrategy: 'single' },
			serviceWorker: { register: false }
		}),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			strategy: ['localStorage', 'baseLocale']
		})
	]
});
`
);

execFileSync('npx', ['vite', 'build'], {
	cwd: OUT,
	stdio: 'inherit',
	env: {
		...process.env,
		PUBLIC_SUPABASE_URL: 'https://demo.invalid',
		PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'demo',
		PUBLIC_VAPID_KEY: ''
	}
});

// The fallback page has no fixed place, so its links are worked out from its own address.
let html = readFileSync(`${OUT}/build/app.html`, 'utf8');
html = html
	.replaceAll(/(href|src)="\/(?!\/)/g, '$1="./')
	.replace(/base: ""/, "base: new URL('.', location).pathname.slice(0, -1)")
	.replace(/import\("\/app/g, 'import("./app');
rmSync(`${OUT}/build/app.html`);
writeFileSync(`${OUT}/build/index.html`, html);
// PGlite's own copies: the demo loads the ones in pg/ instead.
const assets = `${OUT}/build/app/immutable/assets`;
for (const name of readdirSync(assets))
	if (/^(pglite|initdb)\./.test(name)) rmSync(`${assets}/${name}`);
console.log(`Built ${OUT}/build`);
