import { fileURLToPath } from 'node:url';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';

const unusedAuth = fileURLToPath(new URL('src/lib/supabase/unused-auth.ts', import.meta.url));

export default defineConfig({
	resolve: {
		// The listener asks for the engine with graphics support, whose file is over
		// Cloudflare's 25 MB limit. The plain one does the same work.
		alias: {
			'onnxruntime-web/all': fileURLToPath(
				new URL('node_modules/onnxruntime-web/dist/ort.wasm.min.mjs', import.meta.url)
			)
		}
	},
	plugins: [
		{
			// Passkeys, crypto wallets and admin calls, which auth-js loads and we never use (ADR 0002).
			name: 'leave-out-unused-auth',
			enforce: 'pre',
			resolveId(source, importer) {
				const fromAuth = importer?.replaceAll('\\', '/').includes('/@supabase/auth-js/');
				if (fromAuth && /\/(webauthn|ethereum|GoTrueAdminApi)(\.js)?$/.test(source))
					return unusedAuth;
			}
		},
		tailwindcss(),
		// SvelteKit 3 is configured here, not in svelte.config.js.
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Its own config file, because worker/index.ts wraps what the adapter writes.
			adapter: adapter({ config: 'wrangler.adapter.jsonc' }),
			// The app is always served from the root of its domain. Root-relative
			// links keep working when the service worker answers one address with
			// another page (the offline page, or an app shell).
			paths: { relative: false }
		}),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			// No locale in the URL: the choice lives in a cookie, Bahasa Melayu is the default.
			// Keep this in sync with the `i18n` script in package.json.
			strategy: ['cookie', 'baseLocale']
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'unit',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
