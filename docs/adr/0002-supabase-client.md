# ADR 0002: Build the Supabase client from auth-js and postgrest-js

Date: 2026-11-16. Status: accepted.

## Decision

`src/lib/supabase/client.ts` builds the browser client from `@supabase/auth-js` and
`@supabase/postgrest-js` instead of calling `createClient` from `@supabase/supabase-js`.

## Why

`@supabase/supabase-js` always loads the Realtime, Storage and Edge Functions clients.
This app uses none of them in the browser (media goes to R2). Measured on this
codebase, minified and gzipped: 58.7 kB for the full client, 30.0 kB for the two parts.
First-load JavaScript on app pages went from about 103 kB to about 77 kB.

## What it costs

About 30 lines of glue that copy what `createClient` does: the project key and the
session token are added to every database request. If Supabase changes how keys are
sent, compare `withSession` with `fetchWithAuth` in supabase-js.

## Unused sign-in methods (2026-12-25)

`auth-js` also loads passkeys, crypto wallets and the server-only admin calls. The app uses
none of them, so `vite.config.ts` puts `src/lib/supabase/unused-auth.ts` in their place. That
saves about 5 kB on every app page. If an update of `auth-js` needs a name that is not there,
the build stops and says which. To use passkeys one day, take that plugin out.

## Switching back

Needed if the browser ever uses Realtime or Supabase Storage. Install
`@supabase/supabase-js`, replace `createBrowserClient` with `createClient<Database>(url, key,
{ auth: { flowType: 'pkce' } })`, and raise the budget in `scripts/check-bundle.mjs`.
Calling code does not change, and people stay signed in (same storage key).
