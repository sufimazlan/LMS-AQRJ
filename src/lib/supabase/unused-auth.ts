// Stands in for the parts of @supabase/auth-js that this app never uses: passkeys, crypto
// wallets and the server-only admin calls. auth-js always loads them, on every app page.
// vite.config.ts swaps them for this file. See docs/adr/0002-supabase-client.md.
//
// Signing in with Google, e-mail links and codes does not pass through here.
// If a new version of auth-js needs another name, the build stops and says which one.

function unused(): never {
	throw new Error('This sign-in method is left out of the app. See docs/adr/0002.');
}

/** auth-js builds these two when it starts, so they must be possible to create. */
export class WebAuthnApi {}
export default class GoTrueAdminApi {}

export const browserSupportsWebAuthn = () => false;
export const webAuthnAbortService = { createNewAbortSignal: unused, cancelCeremony: unused };

export {
	unused as createCredential,
	unused as createSiweMessage,
	unused as deserializeCredentialCreationOptions,
	unused as deserializeCredentialRequestOptions,
	unused as fromHex,
	unused as getAddress,
	unused as getCredential,
	unused as serializeCredentialCreationResponse,
	unused as serializeCredentialRequestResponse,
	unused as toHex
};
