// Replaces src/lib/supabase/client.ts in the demo build. Same shape, no accounts, no network.
import { PostgrestClient } from '@supabase/postgrest-js';
import type { Database } from './database.types.js';
import { actAs, boot, demoFetch, DEMO_URL } from '#lib/demo/backend.js';

export type Persona = { id: string; email: string };
type Session = { access_token: string; user: Persona };
type Listener = (event: string, session: Session | null) => void;

const KEY = 'aqrj-demo-person';
const listeners = new Set<Listener>();
let session: Session | null = null;

function read(): Persona | null {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? 'null');
	} catch {
		return null;
	}
}

function become(person: Persona | null) {
	session = person ? { access_token: 'demo', user: person } : null;
	actAs(person?.id ?? null);
	try {
		if (person) localStorage.setItem(KEY, JSON.stringify(person));
		else localStorage.removeItem(KEY);
	} catch {
		// Kept for this visit only.
	}
	for (const listener of listeners) listener('SIGNED_IN', session);
}

become(read());

const ok = { data: {}, error: null };
const auth = {
	getSession: async () => ({ data: { session }, error: null }),
	onAuthStateChange(listener: Listener) {
		listeners.add(listener);
		return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
	},
	signOut: async () => (become(null), ok),
	signInWithOAuth: async () => ({ data: {}, error: new Error('demo') }),
	signInWithOtp: async () => ({ data: {}, error: new Error('demo') }),
	verifyOtp: async () => ({ data: {}, error: new Error('demo') })
};

// The app also calls the storage and push addresses with plain fetch.
const network = window.fetch.bind(window);
window.fetch = (input, init) => {
	const url = new URL(input instanceof Request ? input.url : String(input), location.href);
	if (url.origin === DEMO_URL) return demoFetch(input, init);
	if (url.pathname.endsWith('/api/push')) return Promise.resolve(Response.json({ waiting: 0 }));
	return network(input, init);
};

const database = new PostgrestClient<Database>(`${DEMO_URL}/rest/v1`, { fetch: demoFetch });
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the demo has only part of the real client
const client = Object.assign(database, { auth }) as any;

export type AppSupabaseClient = PostgrestClient<Database> & {
	auth: import('@supabase/auth-js').AuthClient;
};
export const isSupabaseConfigured = true;
export const getSupabase = (): AppSupabaseClient => client;
export const demo = { become, boot, person: () => session?.user ?? null };
