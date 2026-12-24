import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { mine } from '#lib/academy/mine.svelte.js';
import { courses } from '#lib/courses/store.svelte.js';
import { learners } from '#lib/learners/store.svelte.js';
import { inbox } from '#lib/notify/inbox.svelte.js';
import { push } from '#lib/notify/push.svelte.js';
import { office } from '#lib/office/office.svelte.js';
import { auth } from './session.svelte.js';

/** Signs out and forgets everything about this account on this phone. */
export async function signOut(): Promise<void> {
	// First, while still signed in: this phone must not ring for the old account.
	await push.turnOff().catch(() => {});
	await auth.signOut();
	learners.reset();
	courses.reset();
	mine.reset();
	inbox.reset();
	office.reset();
	await goto(resolve('/(app)/masuk'), { replace: true });
}
