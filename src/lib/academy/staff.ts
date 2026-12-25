import { ask, OfficeError, type Answer } from '#lib/office/api.js';
import type { Day } from '#lib/office/dates.js';
import { nudgePush } from '#lib/notify/nudge.js';
import { getSupabase } from '#lib/supabase/client.js';
import type {
	AttendanceRow,
	AttendanceStatus,
	CheckIn,
	ClassRow,
	Database,
	EbookOrder,
	EbookRow,
	EnquiryRow,
	EnrolmentRow,
	FeeRow,
	FinanceFacts,
	OfficeToday,
	PassRequest,
	PlanId,
	PostRow,
	ProgramRow,
	ProgressDraft,
	ProgressOverview,
	ProgressRow,
	SignupRow,
	StaffQuestion,
	StudentRow,
	TasmikQueueRow
} from '#lib/supabase/database.types.js';

// The staff side of the academy. Learners' pages use ./mine.ts instead.

type Tables = Database['public']['Tables'];
type EditedTable = 'classes' | 'students' | 'enquiries' | 'programs' | 'posts' | 'ebooks';

const rpc = () => getSupabase();
const done = async (request: PromiseLike<unknown>): Promise<void> => {
	await ask(request as Answer<undefined>);
	nudgePush();
};

/** Adds a row when `id` is null, changes it otherwise. */
export async function saveRow<T extends EditedTable>(
	table: T,
	id: string | null,
	values: Tables[T]['Update']
): Promise<string> {
	// The builder cannot follow a table name that is only known when called.
	const builder = getSupabase().from(table as 'classes');
	const request = id
		? builder.update(values as Tables['classes']['Update']).eq('id', id)
		: builder.insert(values as Tables['classes']['Insert']);
	const row = await ask(request.select('id').single());
	nudgePush();
	return row.id;
}

// Classes and students ---------------------------------------------------------

export const officeToday = (): Promise<OfficeToday> => ask(rpc().rpc('office_today'));

export const listClasses = (): Promise<ClassRow[]> =>
	ask(
		getSupabase().from('classes').select('*').order('active', { ascending: false }).order('name')
	);

export const listStudents = (): Promise<StudentRow[]> =>
	ask(getSupabase().from('students').select('*').order('name').limit(1000));

/** Who is in which class today. */
export const listEnrolments = (): Promise<EnrolmentRow[]> =>
	ask(getSupabase().from('enrolments').select('*').is('ended_on', null).limit(1000));

export const enrol = (classId: string, studentId: string) =>
	done(rpc().rpc('enrol', { p_class: classId, p_student: studentId }));

export const leaveClass = (classId: string, studentId: string) =>
	done(rpc().rpc('leave_class', { p_class: classId, p_student: studentId }));

export const listAttendance = (classId: string, day: Day): Promise<AttendanceRow[]> =>
	ask(getSupabase().from('attendance').select('*').eq('class_id', classId).eq('day', day));

export const studentAttendance = (studentId: string): Promise<AttendanceRow[]> =>
	ask(
		getSupabase()
			.from('attendance')
			.select('*')
			.eq('student_id', studentId)
			.order('day', { ascending: false })
			.limit(30)
	);

export const saveAttendance = (classId: string, day: Day, rows: Record<string, AttendanceStatus>) =>
	done(rpc().rpc('save_attendance', { p_class: classId, p_day: day, p_rows: rows }));

export const checkIn = async (code: string): Promise<CheckIn> => {
	const answer = await ask(rpc().rpc('check_in', { p_code: code }));
	nudgePush();
	return answer;
};

export const checkInByName = async (studentId: string): Promise<CheckIn> => {
	const answer = await ask(rpc().rpc('check_in_by_name', { p_student: studentId }));
	nudgePush();
	return answer;
};

export const newCard = (studentId: string): Promise<string> =>
	ask(rpc().rpc('new_card', { p_student: studentId }));

// Progress ---------------------------------------------------------------------------

export const progressOverview = (): Promise<ProgressOverview[]> =>
	ask(rpc().rpc('progress_overview'));

export const studentProgress = (studentId: string): Promise<ProgressRow[]> =>
	ask(
		getSupabase()
			.from('progress')
			.select('*')
			.eq('student_id', studentId)
			.is('voided_at', null)
			.order('day', { ascending: false })
			.order('created_at', { ascending: false })
			.limit(1000)
	);

export const saveProgress = (studentId: string, draft: ProgressDraft, label: string) =>
	done(rpc().rpc('save_progress', { p_student: studentId, p: draft, p_label: label }));

export const voidProgress = (key: string) => done(rpc().rpc('void_progress', { p_key: key }));

// Fees ------------------------------------------------------------------------------

export const listFees = (month: Day): Promise<FeeRow[]> =>
	ask(getSupabase().from('fees').select('*').eq('month', month).limit(1000));

export const studentFees = (studentId: string): Promise<FeeRow[]> =>
	ask(
		getSupabase()
			.from('fees')
			.select('*')
			.eq('student_id', studentId)
			.order('month', { ascending: false })
			.limit(24)
	);

export const makeFees = (month: Day): Promise<number> =>
	ask(rpc().rpc('make_fees', { p_month: month }));

export const payFee = (id: string, amountSen: number, method: string, on: Day, key: string) =>
	done(
		rpc().rpc('pay_fee', {
			p_id: id,
			p_amount_sen: amountSen,
			p_method: method,
			p_on: on,
			p_key: key
		})
	);

export const waiveFee = (id: string, reason: string) =>
	done(rpc().rpc('waive_fee', { p_id: id, p_reason: reason }));

export const remindFee = (id: string) => done(rpc().rpc('remind_fee', { p_id: id }));

export const listPasses = (): Promise<PassRequest[]> => ask(rpc().rpc('list_passes'));

export const settlePass = (id: string, method: string | null) =>
	done(rpc().rpc('settle_pass', { p_id: id, p_method: method }));

// Enquiries, programmes ----------------------------------------------------------------

export const listEnquiries = (): Promise<EnquiryRow[]> =>
	ask(
		getSupabase().from('enquiries').select('*').order('created_at', { ascending: false }).limit(500)
	);

export async function enquiryToStudent(id: string): Promise<string> {
	return ask(rpc().rpc('enquiry_to_student', { p_id: id }));
}

export const listPrograms = (): Promise<ProgramRow[]> =>
	ask(
		getSupabase().from('programs').select('*').order('starts_on', { ascending: false }).limit(200)
	);

export const listSignups = (programId: string): Promise<SignupRow[]> =>
	ask(
		getSupabase()
			.from('program_signups')
			.select('*')
			.eq('program_id', programId)
			.eq('cancelled', false)
			.order('name')
			.limit(1000)
	);

export async function changeSignup(
	id: string,
	values: { came?: boolean; cancelled?: boolean }
): Promise<void> {
	await ask(getSupabase().from('program_signups').update(values).eq('id', id));
}

export const paySignup = (id: string, method: string) =>
	done(rpc().rpc('pay_signup', { p_id: id, p_method: method }));

// Tasmik ------------------------------------------------------------------------------------

export const tasmikQueue = (reviewed: boolean): Promise<TasmikQueueRow[]> =>
	ask(rpc().rpc('tasmik_queue', { p_done: reviewed }));

export const reviewTasmik = (
	id: string,
	stars: { makhraj: number; tajwid: number; lancar: number },
	feedback: string
) =>
	done(
		rpc().rpc('review_tasmik', {
			p_id: id,
			p_makhraj: stars.makhraj,
			p_tajwid: stars.tajwid,
			p_lancar: stars.lancar,
			p_feedback: feedback
		})
	);

// Social media, e-books -----------------------------------------------------------------------

export const listPosts = (): Promise<PostRow[]> =>
	ask(getSupabase().from('posts').select('*').order('planned_on').order('created_at').limit(300));

export const listEbooks = (): Promise<EbookRow[]> =>
	ask(getSupabase().from('ebooks').select('*').order('created_at', { ascending: false }));

export const listEbookOrders = (): Promise<EbookOrder[]> => ask(rpc().rpc('list_ebook_orders'));

export const payEbookOrder = (id: string, method: string) =>
	done(rpc().rpc('pay_ebook_order', { p_id: id, p_method: method }));

// Lessons ----------------------------------------------------------------------------------------

export type LessonDraft = {
	level_id: string;
	title: string;
	summary: string;
	published: boolean;
	/** The YouTube video id, or empty. */
	video: string;
	quiz: { prompt: string; options: string[]; correct_index: number }[];
};

export type StaffLevel = {
	id: string;
	number: number;
	title: string;
	summary: string;
	plan: PlanId;
	published: boolean;
	lessons: { id: string; position: number; title: string; published: boolean; video: boolean }[];
};

export async function listLevels(): Promise<StaffLevel[]> {
	const supabase = getSupabase();
	const [levels, lessons, media] = await Promise.all([
		ask(supabase.from('levels').select('*').order('number')),
		ask(
			supabase.from('lessons').select('id, level_id, position, title, published').order('position')
		),
		ask(supabase.from('lesson_media').select('lesson_id'))
	]);
	const withVideo = new Set(media.map((row) => row.lesson_id));
	return levels.map((level) => ({
		...level,
		lessons: lessons
			.filter((lesson) => lesson.level_id === level.id)
			.map((lesson) => ({ ...lesson, video: withVideo.has(lesson.id) }))
	}));
}

export async function openLesson(id: string): Promise<LessonDraft> {
	const supabase = getSupabase();
	const [lesson, media, quiz] = await Promise.all([
		ask(supabase.from('lessons').select('*').eq('id', id).single()),
		ask(supabase.from('lesson_media').select('ref').eq('lesson_id', id)),
		ask(supabase.rpc('staff_quiz', { p_lesson: id }))
	]);
	return {
		level_id: lesson.level_id,
		title: lesson.title,
		summary: lesson.summary,
		published: lesson.published,
		video: media[0]?.ref ?? '',
		quiz: quiz.map(({ prompt, options, correct_index }: StaffQuestion) => ({
			prompt,
			options,
			correct_index
		}))
	};
}

export const saveLesson = (id: string | null, draft: LessonDraft): Promise<string> =>
	ask(rpc().rpc('save_lesson', { p_id: id, p: draft }));

// Finance check --------------------------------------------------------------------------------------

export const financeFacts = (): Promise<FinanceFacts> => ask(rpc().rpc('finance_facts'));

export const saveBalance = (day: Day, amountSen: number) =>
	done(rpc().rpc('save_balance', { p_day: day, p_amount_sen: amountSen }));

export { OfficeError };
