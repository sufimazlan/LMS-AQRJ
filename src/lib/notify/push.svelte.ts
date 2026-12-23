import { PUBLIC_VAPID_KEY } from '$app/env/public';
import { getSupabase } from '#lib/supabase/client.js';

export type PushStatus =
	| 'checking'
	/** This build has no push key yet, or the browser cannot do it. */
	| 'unsupported'
	/** iPhone: only an app on the home screen may show notifications. */
	| 'install_first'
	| 'off'
	| 'on'
	/** The person said no. Only the phone's own settings can undo that. */
	| 'blocked';

function keyBytes(text: string): Uint8Array<ArrayBuffer> {
	const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
	return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

async function register(subscription: PushSubscription): Promise<boolean> {
	const { endpoint, keys } = subscription.toJSON();
	const { error } = await getSupabase().rpc('save_push_subscription', {
		p_endpoint: endpoint ?? '',
		p_p256dh: keys?.p256dh ?? '',
		p_auth: keys?.auth ?? ''
	});
	return error === null;
}

/** Notifications on this phone or computer. */
class PushState {
	status = $state<PushStatus>('checking');

	async check(): Promise<void> {
		const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
		const installed =
			(navigator as Navigator & { standalone?: boolean }).standalone === true ||
			window.matchMedia('(display-mode: standalone)').matches;

		if (PUBLIC_VAPID_KEY === '') this.status = 'unsupported';
		else if (iphone && !installed) this.status = 'install_first';
		else if (!('serviceWorker' in navigator && 'PushManager' in window))
			this.status = 'unsupported';
		else if (Notification.permission === 'denied') this.status = 'blocked';
		else {
			const worker = await navigator.serviceWorker.getRegistration();
			const subscription = await worker?.pushManager.getSubscription();
			const allowed = subscription && Notification.permission === 'granted';
			// Saved again on each visit, in case another account used this phone in between.
			this.status = allowed && (await register(subscription)) ? 'on' : 'off';
		}
	}

	/** Must be called from a tap: browsers refuse to ask otherwise. */
	async turnOn(): Promise<boolean> {
		if ((await Notification.requestPermission()) !== 'granted') {
			await this.check();
			return false;
		}
		try {
			const worker = await navigator.serviceWorker.ready;
			const subscription = await worker.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: keyBytes(PUBLIC_VAPID_KEY)
			});
			this.status = (await register(subscription)) ? 'on' : 'off';
		} catch {
			this.status = 'off';
		}
		return this.status === 'on';
	}

	async turnOff(): Promise<void> {
		const worker = await navigator.serviceWorker?.getRegistration();
		const subscription = await worker?.pushManager.getSubscription();
		if (subscription) {
			await getSupabase().rpc('remove_push_subscription', { p_endpoint: subscription.endpoint });
			await subscription.unsubscribe();
		}
		this.status = 'off';
	}
}

export const push = new PushState();
