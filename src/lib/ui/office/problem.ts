import { OfficeError } from '#lib/office/api.js';
import { m } from '#lib/paraglide/messages.js';

/** What to tell the person when something did not work. */
export function problemText(error: unknown): string {
	switch (error instanceof OfficeError ? error.problem : 'unknown') {
		case 'offline':
			return m.urus_err_offline();
		case 'not_allowed':
			return m.urus_err_not_allowed();
		case 'rejected':
			return m.urus_err_rejected();
		case 'full':
			return m.urus_err_full();
		default:
			return m.common_error_generic();
	}
}
