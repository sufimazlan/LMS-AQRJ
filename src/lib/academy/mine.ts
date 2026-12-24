import { PRIVACY_NOTICE_VERSION } from '#lib/config.js';
import { nudgePush } from '#lib/notify/nudge.js';
import { getSupabase } from '#lib/supabase/client.js';
import type {
	MyAcademy,
	MyEbook,
	MyPlan,
	MyProgress,
	OpenProgram,
	PayInfo,
	PlanId,
	ProgressDraft,
	TasmikRow
} from '#lib/supabase/database.types.js';

// What a learner's or a visitor's own screens may ask for. Errors carry the database code.

export class MineError extends Error {
	constructor(readonly code: string) {
		super(code);
	}
}

type Answer<T> = PromiseLike<{ data: T; error: { code?: string } | null }>;

async function get<T>(request: Answer<T>): Promise<NonNullable<T>> {
	const { data, error } = await request;
	if (error) throw new MineError(error.code ?? '');
	return data as NonNullable<T>;
}

async function send(request: PromiseLike<unknown>): Promise<void> {
	await get(request as Answer<undefined>);
	nudgePush();
}

export const myAcademy = (learnerId: string): Promise<MyAcademy | null> =>
	get(getSupabase().rpc('my_academy', { p_learner: learnerId }));

export const linkStudent = (learnerId: string, code: string): Promise<string> =>
	get(getSupabase().rpc('link_student', { p_learner: learnerId, p_code: code }));

export const openPrograms = (): Promise<OpenProgram[]> => get(getSupabase().rpc('open_programs'));

export const joinProgram = (id: string, name: string, phone: string, people: number) =>
	send(
		getSupabase().rpc('join_program', {
			p_program: id,
			p_name: name,
			p_phone: phone,
			p_people: people
		})
	);

export const submitEnquiry = (values: {
	name: string;
	phone: string;
	who: string;
	age: number | null;
	interest: string;
	source: string;
}) => send(getSupabase().rpc('submit_enquiry', { p: values }));

export const payInfo = (): Promise<PayInfo | null> => get(getSupabase().rpc('pay_info'));

export const myPlan = (): Promise<MyPlan> => get(getSupabase().rpc('my_plan'));

export const requestPass = (plan: PlanId, reference: string) =>
	send(getSupabase().rpc('request_pass', { p_plan: plan, p_reference: reference }));

export const myEbooks = (): Promise<MyEbook[]> => get(getSupabase().rpc('my_ebooks'));

export const orderEbook = (id: string, phone: string) =>
	send(getSupabase().rpc('order_ebook', { p_ebook: id, p_phone: phone }));

export const myTasmik = (learnerId: string): Promise<TasmikRow[]> =>
	get(
		getSupabase()
			.from('tasmik')
			.select('*')
			.eq('learner_id', learnerId)
			.order('created_at', { ascending: false })
			.limit(30)
	);

export async function hasRecordingConsent(learnerId: string): Promise<boolean> {
	const rows = await get(
		getSupabase()
			.from('consents')
			.select('id')
			.eq('learner_id', learnerId)
			.eq('kind', 'recording')
			.limit(1)
	);
	return rows.length > 0;
}

export const submitTasmik = (
	learnerId: string,
	title: string,
	path: string,
	seconds: number,
	agreed: boolean
) =>
	send(
		getSupabase().rpc('submit_tasmik', {
			p_learner: learnerId,
			p_title: title,
			p_path: path,
			p_seconds: seconds,
			p_consent_version: agreed ? PRIVACY_NOTICE_VERSION : null
		})
	);

export const myProgress = (learnerId: string): Promise<MyProgress | null> =>
	get(getSupabase().rpc('my_progress', { p_learner: learnerId }));

export const savePractice = (learnerId: string, draft: ProgressDraft) =>
	send(getSupabase().rpc('save_practice', { p_learner: learnerId, p: draft }));
