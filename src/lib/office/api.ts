import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { nudgePush } from '#lib/notify/nudge.js';
import { getSupabase } from '#lib/supabase/client.js';
import type {
	AnnouncementRow,
	AuditRow,
	BusinessUnitRow,
	CategoryTotal,
	DayTotal,
	Direction,
	DocKind,
	DocumentRow,
	StaffRow,
	TransactionRow,
	UnitId
} from '#lib/supabase/database.types.js';
import type { Day } from './dates.js';
import type { DocItem } from './pricing.js';

/** What a staff member fills in. The rest is decided by the database. */
export type EntryValues = {
	client_key: string;
	unit_id: UnitId;
	direction: Direction;
	amount_sen: number;
	category: string;
	method: string;
	occurred_on: Day;
	party: string;
	ref_no: string;
	note: string;
	source: 'taip' | 'imbas';
	receipt_path: string | null;
};

export type DocValues = {
	client_key: string;
	kind: DocKind;
	unit_id: UnitId;
	category: string;
	customer_name: string;
	customer_org: string;
	customer_phone: string;
	customer_email: string;
	customer_address: string;
	issued_on: Day;
	due_on: Day;
	service_on: Day | null;
	service_from: string | null;
	service_to: string | null;
	service_place: string;
	items: DocItem[];
	discount_sen: number;
	note: string;
};

/** Every failure becomes one of these, which the screens can explain. */
export type Problem = 'offline' | 'not_allowed' | 'rejected' | 'full' | 'unknown';

export class OfficeError extends Error {
	constructor(
		readonly problem: Problem,
		message = problem as string
	) {
		super(message);
	}
}

export function problemFrom(error: { code?: string; message?: string }): Problem {
	switch (error.code) {
		case '42501':
		case '28000':
			return 'not_allowed';
		case '54000':
			return 'full';
		case '22023':
		case '23514':
		case '23502':
		case '22P02':
		case '22007':
			return 'rejected';
		case '':
		case undefined:
			// No database code means that the request never arrived.
			return 'offline';
		default:
			return 'unknown';
	}
}

export type Answer<T> = PromiseLike<{ data: T; error: { code?: string; message?: string } | null }>;

export async function ask<T>(request: Answer<T>): Promise<NonNullable<T>> {
	const { data, error } = await request;
	if (error) throw new OfficeError(problemFrom(error), error.message);
	return data as NonNullable<T>;
}

// Money ----------------------------------------------------------------------

export const listDay = (day: Day): Promise<TransactionRow[]> =>
	ask(
		getSupabase()
			.from('transactions')
			.select('*')
			.eq('occurred_on', day)
			.order('created_at', { ascending: false })
	);

/** Everything in a period, for the monthly file. The database hands out 1,000 rows at a time. */
export async function listPeriod(from: Day, to: Day): Promise<TransactionRow[]> {
	const rows: TransactionRow[] = [];
	for (let start = 0; ; start += 1000) {
		const page = await ask(
			getSupabase()
				.from('transactions')
				.select('*')
				.gte('occurred_on', from)
				.lte('occurred_on', to)
				.order('occurred_on')
				.order('created_at')
				.range(start, start + 999)
		);
		rows.push(...page);
		if (page.length < 1000) return rows;
	}
}

export const listUnchecked = (): Promise<TransactionRow[]> =>
	ask(
		getSupabase()
			.from('transactions')
			.select('*')
			.is('reviewed_at', null)
			.is('voided_at', null)
			.order('occurred_on', { ascending: false })
			.order('created_at', { ascending: false })
			.limit(200)
	);

export const getTransaction = (id: string): Promise<TransactionRow> =>
	ask(getSupabase().from('transactions').select('*').eq('id', id).single());

/** The same amount on the same day usually means that it was entered twice. */
export const findSimilar = (
	values: Pick<EntryValues, 'amount_sen' | 'occurred_on' | 'direction' | 'unit_id'>
): Promise<TransactionRow[]> =>
	ask(
		getSupabase()
			.from('transactions')
			.select('*')
			.eq('amount_sen', values.amount_sen)
			.eq('occurred_on', values.occurred_on)
			.eq('direction', values.direction)
			.eq('unit_id', values.unit_id)
			.is('voided_at', null)
			.limit(3)
	);

export const dayTotals = (from: Day, to: Day): Promise<DayTotal[]> =>
	ask(getSupabase().rpc('day_totals', { p_from: from, p_to: to }));

export const categoryTotals = (from: Day, to: Day): Promise<CategoryTotal[]> =>
	ask(getSupabase().rpc('category_totals', { p_from: from, p_to: to }));

export async function recordTransaction(values: EntryValues): Promise<TransactionRow> {
	const row = await ask(getSupabase().rpc('record_transaction', { p: values }));
	nudgePush();
	return row;
}

export const updateTransaction = (id: string, values: EntryValues): Promise<TransactionRow> =>
	ask(getSupabase().rpc('update_transaction', { p_id: id, p: values }));

export async function voidTransaction(id: string, reason: string): Promise<void> {
	await ask(getSupabase().rpc('void_transaction', { p_id: id, p_reason: reason }));
	nudgePush();
}

export const reviewTransactions = (ids: string[], checked: boolean): Promise<number> =>
	ask(getSupabase().rpc('review_transactions', { p_ids: ids, p_checked: checked }));

export const listChanges = (rowId: string): Promise<AuditRow[]> =>
	ask(getSupabase().from('audit_log').select('*').eq('row_id', rowId).order('at'));

// Documents --------------------------------------------------------------------

export const listDocuments = (kind: DocKind): Promise<DocumentRow[]> =>
	ask(
		getSupabase()
			.from('documents')
			.select('*')
			.eq('kind', kind)
			.order('issued_on', { ascending: false })
			.order('created_at', { ascending: false })
			.limit(300)
	);

export const getDocument = (id: string): Promise<DocumentRow> =>
	ask(getSupabase().from('documents').select('*').eq('id', id).single());

export const listUnpaid = (): Promise<DocumentRow[]> =>
	ask(
		getSupabase()
			.from('documents')
			.select('*')
			.eq('kind', 'invois')
			.eq('status', 'baharu')
			.order('due_on')
			.limit(200)
	);

/** Bookings and cleaning jobs from today on. A quotation gives way to its invoice. */
export async function listUpcoming(from: Day, to: Day): Promise<DocumentRow[]> {
	const rows = await ask(
		getSupabase()
			.from('documents')
			.select('*')
			.gte('service_on', from)
			.lte('service_on', to)
			.neq('status', 'batal')
			.order('service_on')
			.order('service_from')
			.limit(100)
	);
	const replaced = new Set(rows.map((row) => row.from_id));
	return rows.filter((row) => !replaced.has(row.id));
}

export const listPayments = (documentId: string): Promise<TransactionRow[]> =>
	ask(
		getSupabase().from('transactions').select('*').eq('document_id', documentId).order('created_at')
	);

export const findInvoiceOf = async (quoteId: string): Promise<DocumentRow | null> =>
	(
		await ask(
			getSupabase()
				.from('documents')
				.select('*')
				.eq('from_id', quoteId)
				.neq('status', 'batal')
				.limit(1)
		)
	)[0] ?? null;

export const saveDocument = (id: string | null, values: DocValues): Promise<DocumentRow> =>
	ask(getSupabase().rpc('save_document', { p_id: id, p: values }));

export const quoteToInvoice = (id: string, dueOn: Day): Promise<DocumentRow> =>
	ask(getSupabase().rpc('quote_to_invoice', { p_id: id, p_due_on: dueOn }));

export async function payInvoice(
	id: string,
	amountSen: number,
	method: string,
	on: Day,
	key: string
): Promise<DocumentRow> {
	const row = await ask(
		getSupabase().rpc('pay_invoice', {
			p_id: id,
			p_amount_sen: amountSen,
			p_method: method,
			p_on: on,
			p_key: key
		})
	);
	nudgePush();
	return row;
}

export const cancelDocument = (id: string, reason: string): Promise<undefined> =>
	ask(getSupabase().rpc('cancel_document', { p_id: id, p_reason: reason }) as Answer<undefined>);

// Businesses, staff and announcements --------------------------------------------

export async function saveUnit(
	id: UnitId,
	values: Partial<Omit<BusinessUnitRow, 'id' | 'short_name' | 'doc_prefix' | 'sort' | 'updated_at'>>
): Promise<void> {
	await ask(getSupabase().from('business_units').update(values).eq('id', id));
}

export const listStaff = (): Promise<StaffRow[]> => ask(getSupabase().rpc('list_staff'));

export async function setStaff(email: string, role: 'admin' | 'super_admin') {
	const result = await ask(getSupabase().rpc('set_staff', { p_email: email, p_role: role }));
	nudgePush();
	return result;
}

export async function removeStaff(email: string): Promise<void> {
	await ask(getSupabase().rpc('remove_staff', { p_email: email }) as Answer<undefined>);
}

/** Names of the people who recorded things. An empty name falls back to "Staff". */
export async function staffNames(ids: string[]): Promise<Map<string, string>> {
	if (ids.length === 0) return new Map();
	const rows = await ask(
		getSupabase()
			.from('accounts')
			.select('id, full_name')
			.in('id', [...new Set(ids)])
	);
	return new Map(rows.map((row) => [row.id, row.full_name]));
}

export async function getMyName(id: string): Promise<string> {
	const row = await ask(getSupabase().from('accounts').select('full_name').eq('id', id).single());
	return row.full_name;
}

export async function saveMyName(id: string, name: string): Promise<void> {
	await ask(getSupabase().from('accounts').update({ full_name: name }).eq('id', id));
}

export async function sendAnnouncement(
	title: string,
	body: string,
	audience: AnnouncementRow['audience']
): Promise<number> {
	const count = await ask(
		getSupabase().rpc('send_announcement', { p_title: title, p_body: body, p_audience: audience })
	);
	nudgePush();
	return count;
}

export const listAnnouncements = (): Promise<AnnouncementRow[]> =>
	ask(
		getSupabase()
			.from('announcements')
			.select('*')
			.order('created_at', { ascending: false })
			.limit(20)
	);

// Receipt photos -------------------------------------------------------------------

async function storageHeaders(): Promise<Record<string, string>> {
	const { data } = await getSupabase().auth.getSession();
	return {
		apikey: PUBLIC_SUPABASE_PUBLISHABLE_KEY,
		Authorization: `Bearer ${data.session?.access_token ?? ''}`
	};
}

/** Stores the photo in the private bucket and returns its path. */
export async function uploadReceipt(photo: Blob, day: Day): Promise<string> {
	const path = `${day.slice(0, 4)}/${day.slice(5, 7)}/${crypto.randomUUID()}.jpg`;
	let response: Response;
	try {
		response = await fetch(`${PUBLIC_SUPABASE_URL}/storage/v1/object/resit/${path}`, {
			method: 'POST',
			headers: { ...(await storageHeaders()), 'Content-Type': 'image/jpeg' },
			body: photo
		});
	} catch {
		throw new OfficeError('offline');
	}
	if (!response.ok) {
		throw new OfficeError(
			response.status === 403 || response.status === 400 ? 'not_allowed' : 'unknown'
		);
	}
	return path;
}

export async function openReceipt(path: string): Promise<string> {
	const response = await fetch(
		`${PUBLIC_SUPABASE_URL}/storage/v1/object/authenticated/resit/${path}`,
		{ headers: await storageHeaders() }
	);
	if (!response.ok) throw new OfficeError('unknown');
	return URL.createObjectURL(await response.blob());
}
