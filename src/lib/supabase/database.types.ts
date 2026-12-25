/**
 * Database types for the tables in supabase/migrations.
 *
 * Written by hand for Milestone 0 because no Supabase project existed yet.
 * Once a project is linked, replace this file with the generated output:
 *
 *   npx supabase gen types typescript --linked > src/lib/supabase/database.types.ts
 */

export type UserRole = 'admin' | 'guru' | 'super_admin';
export type Gender = 'L' | 'P';
export type PlanId = 'percuma' | 'asas' | 'penuh';
export type ConsentKind = 'privacy_notice' | 'guardian_consent' | 'recording';

type AccountRow = {
	id: string;
	full_name: string;
	phone: string | null;
	locale: 'ms' | 'en';
	created_at: string;
	updated_at: string;
};

type UserRoleRow = {
	account_id: string;
	role: UserRole;
	granted_at: string;
};

type LearnerRow = {
	id: string;
	account_id: string;
	display_name: string;
	birth_year: number | null;
	gender: Gender | null;
	is_self: boolean;
	created_at: string;
	archived_at: string | null;
};

type ConsentRow = {
	id: string;
	account_id: string;
	learner_id: string | null;
	kind: ConsentKind;
	version: string;
	accepted_at: string;
};

type LevelRow = {
	id: string;
	number: number;
	title: string;
	summary: string;
	plan: PlanId;
	published: boolean;
	created_at: string;
};

type LessonRow = {
	id: string;
	level_id: string;
	position: number;
	title: string;
	summary: string;
	duration_seconds: number | null;
	published: boolean;
	created_at: string;
};

type LessonMediaRow = { lesson_id: string; provider: 'youtube'; ref: string };

/** `correct_index` exists in the table but the browser may not read it. */
type QuizQuestionRow = {
	id: string;
	lesson_id: string;
	position: number;
	prompt: string;
	options: string[];
};

type LessonProgressRow = { learner_id: string; lesson_id: string; completed_at: string };

type QuizAttemptRow = {
	id: string;
	learner_id: string;
	lesson_id: string;
	score: number;
	total: number;
	passed: boolean;
	created_at: string;
};

export type QuizResult = { score: number; total: number; passed: boolean; correct: number[] };

export type UnitId = 'aqrj' | 'cuci';
export type Direction = 'masuk' | 'keluar';
export type DocKind = 'sebut_harga' | 'invois';
export type DocStatus = 'baharu' | 'diterima' | 'dibayar' | 'batal';

export type BusinessUnitRow = {
	id: UnitId;
	name: string;
	short_name: string;
	doc_prefix: string;
	address: string;
	phone: string;
	email: string;
	bank_name: string;
	bank_account_name: string;
	bank_account_no: string;
	quote_terms: string;
	invoice_terms: string;
	sort: number;
	updated_at: string;
};

export type TransactionRow = {
	id: string;
	client_key: string;
	unit_id: UnitId;
	direction: Direction;
	amount_sen: number;
	category: string;
	method: string;
	occurred_on: string;
	party: string;
	ref_no: string;
	note: string;
	source: 'taip' | 'imbas' | 'invois' | 'yuran' | 'program' | 'ebook' | 'pelan';
	receipt_path: string | null;
	document_id: string | null;
	fee_id: string | null;
	created_by: string;
	created_at: string;
	updated_at: string;
	reviewed_by: string | null;
	reviewed_at: string | null;
	voided_by: string | null;
	voided_at: string | null;
	void_reason: string | null;
};

export type DocumentRow = {
	id: string;
	client_key: string;
	kind: DocKind;
	unit_id: UnitId;
	number: string;
	status: DocStatus;
	category: string;
	customer_name: string;
	customer_org: string;
	customer_phone: string;
	customer_email: string;
	customer_address: string;
	issued_on: string;
	due_on: string;
	service_on: string | null;
	service_from: string | null;
	service_to: string | null;
	service_place: string;
	items: { d: string; q: number; u: number }[];
	subtotal_sen: number;
	discount_sen: number;
	total_sen: number;
	paid_sen: number;
	note: string;
	from_id: string | null;
	cancel_reason: string | null;
	created_by: string;
	created_at: string;
	updated_at: string;
};

export type NotificationRow = {
	id: string;
	account_id: string;
	kind:
		| 'transaksi'
		| 'bayaran'
		| 'invois'
		| 'ringkasan'
		| 'jadual'
		| 'pengumuman'
		| 'sistem'
		| 'pertanyaan'
		| 'yuran'
		| 'tasmik'
		| 'program'
		| 'media'
		| 'pelajar'
		| 'hadir'
		| 'kemajuan';
	title: string;
	body: string;
	url: string;
	created_at: string;
	read_at: string | null;
};

export type AnnouncementRow = {
	id: string;
	title: string;
	body: string;
	audience: 'pelajar' | 'staf' | 'semua';
	recipients: number;
	created_by: string;
	created_at: string;
};

export type AuditRow = {
	id: number;
	table_name: string;
	row_id: string;
	action: 'cipta' | 'ubah';
	changes: Record<string, [unknown, unknown]>;
	account_id: string | null;
	at: string;
};

export type DayTotal = {
	day: string;
	unit_id: UnitId;
	masuk_sen: number;
	keluar_sen: number;
	entries: number;
	unchecked: number;
};

export type CategoryTotal = {
	unit_id: UnitId;
	direction: Direction;
	category: string;
	total_sen: number;
	entries: number;
};

export type StaffRow = {
	account_id: string | null;
	email: string;
	full_name: string;
	role: 'admin' | 'super_admin';
	waiting: boolean;
};

// The academy (migration 20261224000000) ---------------------------------------

export type ClassRow = {
	id: string;
	name: string;
	teacher_name: string;
	/** 0 is Sunday. */
	days: number[];
	starts: string;
	ends: string;
	place: string;
	meet_url: string;
	capacity: number;
	fee_sen: number;
	active: boolean;
	created_at: string;
	updated_at: string;
};

export type StudentRow = {
	id: string;
	name: string;
	birth_year: number | null;
	gender: Gender | null;
	guardian_name: string;
	phone: string;
	reached: string;
	note: string;
	active: boolean;
	joined_on: string;
	join_code: string;
	/** On the student's card. Only marks attendance. */
	card_code: string;
	learner_id: string | null;
	created_at: string;
	updated_at: string;
};

export type EnrolmentRow = {
	id: string;
	class_id: string;
	student_id: string;
	started_on: string;
	ended_on: string | null;
};

export type AttendanceStatus = 'hadir' | 'lewat' | 'cuti' | 'tidak';

export type AttendanceRow = {
	class_id: string;
	student_id: string;
	day: string;
	status: AttendanceStatus;
	/** Null when the system filled it in after class. */
	marked_by: string | null;
	marked_at: string;
	arrived_at: string | null;
	via: 'guru' | 'kad' | 'auto';
};

export type ProgressKind = 'iqra' | 'quran' | 'hafazan';
export type ProgressGrade = 'lancar' | 'ulang';

export type ProgressRow = {
	id: string;
	/** Rows with the same key were saved together: one lesson. */
	client_key: string;
	student_id: string;
	day: string;
	kind: ProgressKind;
	book: number | null;
	surah: number | null;
	first: number;
	last: number;
	grade: ProgressGrade | null;
	slips: number | null;
	seconds: number | null;
	/** Filled in by the listener. */
	heard: boolean;
	place: 'kelas' | 'rumah';
	note: string;
	label: string;
	created_at: string;
	voided_at: string | null;
};

export type ProgressDraft = {
	key: string;
	kind: ProgressKind;
	parts: { n: number; first: number; last: number }[];
	grade?: ProgressGrade;
	slips?: number | null;
	seconds?: number | null;
	heard?: boolean;
	note?: string;
};

export type CheckIn = {
	result: 'masuk' | 'sudah' | 'tiada_kelas';
	name: string;
	student_id: string;
	class?: string;
	status?: 'hadir' | 'lewat';
};

export type ProgressOverview = {
	id: string;
	name: string;
	reached: string;
	phone: string;
	last_day: string | null;
	home_days: number;
	repeats: number;
	came: number;
	meetings: number;
	class_id: string | null;
};

export type MyProgress = { card_code: string; name: string; rows: ProgressRow[] };

export type FeeRow = {
	id: string;
	student_id: string;
	class_id: string;
	month: string;
	amount_sen: number;
	paid_sen: number;
	waived_reason: string | null;
	reminded_at: string | null;
	created_at: string;
};

export type EnquiryStatus = 'baharu' | 'dihubungi' | 'cubaan' | 'daftar' | 'tutup';

export type EnquiryRow = {
	id: string;
	name: string;
	phone: string;
	who: 'diri' | 'anak' | 'keluarga';
	age: number | null;
	interest: string;
	source: string;
	status: EnquiryStatus;
	follow_on: string | null;
	note: string;
	student_id: string | null;
	created_at: string;
	updated_at: string;
};

export type ProgramKind = 'kuliah' | 'cuti_sekolah' | 'kem' | 'lain';

export type ProgramRow = {
	id: string;
	title: string;
	kind: ProgramKind;
	about: string;
	speaker: string;
	place: string;
	starts_on: string;
	ends_on: string;
	starts: string;
	ends: string;
	capacity: number;
	fee_sen: number;
	published: boolean;
	cancelled: boolean;
	created_at: string;
	updated_at: string;
};

export type OpenProgram = Pick<
	ProgramRow,
	| 'id'
	| 'title'
	| 'kind'
	| 'about'
	| 'speaker'
	| 'place'
	| 'starts_on'
	| 'ends_on'
	| 'starts'
	| 'ends'
	| 'fee_sen'
> & { seats_left: number; joined: boolean };

export type SignupRow = {
	id: string;
	program_id: string;
	name: string;
	phone: string;
	people: number;
	account_id: string | null;
	came: boolean;
	cancelled: boolean;
	transaction_id: string | null;
	created_at: string;
};

export type TasmikRow = {
	id: string;
	learner_id: string;
	title: string;
	audio_path: string;
	seconds: number;
	created_at: string;
	makhraj: number | null;
	tajwid: number | null;
	lancar: number | null;
	feedback: string;
	reviewed_by: string | null;
	reviewed_at: string | null;
};

export type TasmikQueueRow = Omit<TasmikRow, 'learner_id' | 'reviewed_by'> & {
	learner_name: string;
	birth_year: number | null;
};

export type PostStatus = 'idea' | 'semak' | 'lulus' | 'siar';

export type PostRow = {
	id: string;
	title: string;
	topic: 'tajwid' | 'sirah' | 'feqah' | 'kuliah' | 'promosi';
	platforms: string[];
	caption: string;
	video_url: string;
	planned_on: string | null;
	status: PostStatus;
	remark: string;
	views: number;
	approved_by: string | null;
	created_at: string;
	updated_at: string;
};

export type EbookRow = {
	id: string;
	title: string;
	about: string;
	price_sen: number;
	file_url: string;
	published: boolean;
	created_at: string;
};

export type MyEbook = {
	id: string;
	title: string;
	about: string;
	price_sen: number;
	state: 'buka' | 'menunggu' | 'jual';
	file_url: string;
};

export type EbookOrder = {
	id: string;
	title: string;
	price_sen: number;
	buyer: string;
	phone: string;
	paid: boolean;
	created_at: string;
};

export type PassRequest = {
	id: string;
	buyer: string;
	plan: PlanId;
	price_sen: number;
	reference: string;
	created_at: string;
};

export type MyPlan = { plan: PlanId; ends_on: string | null; waiting: PlanId | null };

export type PayInfo = {
	phone: string;
	bank_name: string;
	bank_account_name: string;
	bank_account_no: string;
};

/** What a family sees about its own student. */
export type MyAcademy = {
	name: string;
	reached: string;
	classes: Pick<
		ClassRow,
		'id' | 'name' | 'teacher_name' | 'days' | 'starts' | 'ends' | 'place' | 'meet_url'
	>[];
	attendance: { day: string; status: AttendanceStatus; class: string }[];
	fees: {
		id: string;
		month: string;
		class: string;
		amount_sen: number;
		paid_sen: number;
		waived: boolean;
	}[];
};

export type OfficeToday = {
	classes: {
		id: string;
		name: string;
		starts: string;
		ends: string;
		place: string;
		teacher_name: string;
		students: number;
		marked: boolean;
	}[];
	fees_open: number;
	fees_open_sen: number;
	enquiries: number;
	tasmik: number;
	posts: number;
	passes: number;
	orders: number;
	students: number;
	program: {
		id: string;
		title: string;
		starts_on: string;
		starts: string;
		taken: number;
		capacity: number;
	} | null;
};

export type FinanceFacts = {
	day: string;
	billed_sen: number;
	collected_sen: number;
	old_fees_sen: number;
	late_invoices_sen: number;
	late_invoices: number;
	months: { month: string; masuk_sen: number; keluar_sen: number }[];
	this_month: { masuk_sen: number; keluar_sen: number };
	balance: { day: string; amount_sen: number } | null;
	classes: { id: string; name: string; capacity: number; students: number }[];
	new_students: number;
	ads_sen: number;
	average_fee_sen: number;
};

export type StaffQuestion = {
	id: string;
	position: number;
	prompt: string;
	options: string[];
	correct_index: number;
};

type ReadOnly<Row> = { Row: Row; Insert: never; Update: never; Relationships: [] };

/** Tables that staff write directly. The database refuses columns outside `Fields`. */
type StaffEdited<Row, Fields extends keyof Row, Later extends keyof Row = Fields> = {
	Row: Row;
	Insert: Partial<Pick<Row, Fields>>;
	Update: Partial<Pick<Row, Fields | Later>>;
	Relationships: [];
};

export type Database = {
	public: {
		Tables: {
			accounts: {
				Row: AccountRow;
				Insert: never;
				Update: Partial<Pick<AccountRow, 'full_name' | 'phone' | 'locale'>>;
				Relationships: [];
			};
			user_roles: {
				Row: UserRoleRow;
				Insert: never;
				Update: never;
				Relationships: [];
			};
			learners: {
				Row: LearnerRow;
				/** Learners are created through the `create_learner` function, never by direct insert. */
				Insert: never;
				Update: Partial<Pick<LearnerRow, 'display_name' | 'birth_year' | 'gender' | 'archived_at'>>;
				Relationships: [];
			};
			consents: {
				Row: ConsentRow;
				Insert: never;
				Update: never;
				Relationships: [];
			};
			levels: StaffEdited<LevelRow, 'number' | 'title' | 'summary' | 'plan' | 'published'>;
			lessons: ReadOnly<LessonRow>;
			lesson_media: ReadOnly<LessonMediaRow>;
			quiz_questions: ReadOnly<QuizQuestionRow>;
			/** Written only by `complete_lesson` and `submit_quiz`. */
			lesson_progress: ReadOnly<LessonProgressRow>;
			quiz_attempts: ReadOnly<QuizAttemptRow>;
			business_units: {
				Row: BusinessUnitRow;
				Insert: never;
				Update: Partial<
					Omit<BusinessUnitRow, 'id' | 'short_name' | 'doc_prefix' | 'sort' | 'updated_at'>
				>;
				Relationships: [];
			};
			/** Money and documents are written only through the functions below. */
			transactions: ReadOnly<TransactionRow>;
			documents: ReadOnly<DocumentRow>;
			announcements: ReadOnly<AnnouncementRow>;
			audit_log: ReadOnly<AuditRow>;
			classes: StaffEdited<
				ClassRow,
				| 'name'
				| 'teacher_name'
				| 'days'
				| 'starts'
				| 'ends'
				| 'place'
				| 'meet_url'
				| 'capacity'
				| 'fee_sen',
				'active'
			>;
			students: StaffEdited<
				StudentRow,
				'name' | 'birth_year' | 'gender' | 'guardian_name' | 'phone' | 'reached' | 'note',
				'active'
			>;
			enrolments: ReadOnly<EnrolmentRow>;
			attendance: ReadOnly<AttendanceRow>;
			progress: ReadOnly<ProgressRow>;
			fees: ReadOnly<FeeRow>;
			enquiries: StaffEdited<
				EnquiryRow,
				'name' | 'phone' | 'who' | 'age' | 'interest' | 'source' | 'status' | 'follow_on' | 'note'
			>;
			programs: StaffEdited<
				ProgramRow,
				Exclude<keyof ProgramRow, 'id' | 'cancelled' | 'created_at' | 'updated_at'>,
				'cancelled'
			>;
			program_signups: {
				Row: SignupRow;
				Insert: never;
				Update: { came?: boolean; cancelled?: boolean };
				Relationships: [];
			};
			tasmik: ReadOnly<TasmikRow>;
			posts: StaffEdited<
				PostRow,
				'title' | 'topic' | 'platforms' | 'caption' | 'video_url' | 'planned_on',
				'status' | 'remark' | 'views'
			>;
			ebooks: StaffEdited<EbookRow, Exclude<keyof EbookRow, 'id' | 'created_at'>>;
			notifications: {
				Row: NotificationRow;
				Insert: never;
				Update: { read_at: string };
				Relationships: [];
			};
		};
		Views: { [_ in never]: never };
		Functions: {
			create_learner: {
				Args: {
					p_display_name: string;
					p_is_self: boolean;
					p_birth_year?: number | null;
					p_gender?: Gender | null;
					p_privacy_version: string;
					p_guardian_confirmed?: boolean;
				};
				Returns: LearnerRow;
			};
			complete_lesson: {
				Args: { p_learner: string; p_lesson: string };
				Returns: undefined;
			};
			submit_quiz: {
				Args: { p_learner: string; p_lesson: string; p_answers: number[] };
				Returns: QuizResult;
			};
			my_access: { Args: Record<never, never>; Returns: UserRole | null };
			list_staff: { Args: Record<never, never>; Returns: StaffRow[] };
			set_staff: {
				Args: { p_email: string; p_role: 'admin' | 'super_admin' };
				Returns: 'aktif' | 'dijemput';
			};
			remove_staff: { Args: { p_email: string }; Returns: undefined };
			record_transaction: { Args: { p: object }; Returns: TransactionRow };
			update_transaction: { Args: { p_id: string; p: object }; Returns: TransactionRow };
			void_transaction: { Args: { p_id: string; p_reason: string }; Returns: undefined };
			review_transactions: { Args: { p_ids: string[]; p_checked: boolean }; Returns: number };
			day_totals: { Args: { p_from: string; p_to: string }; Returns: DayTotal[] };
			category_totals: { Args: { p_from: string; p_to: string }; Returns: CategoryTotal[] };
			save_document: { Args: { p_id: string | null; p: object }; Returns: DocumentRow };
			quote_to_invoice: { Args: { p_id: string; p_due_on: string }; Returns: DocumentRow };
			pay_invoice: {
				Args: {
					p_id: string;
					p_amount_sen: number;
					p_method: string;
					p_on: string;
					p_key: string;
				};
				Returns: DocumentRow;
			};
			cancel_document: { Args: { p_id: string; p_reason: string }; Returns: undefined };
			save_push_subscription: {
				Args: { p_endpoint: string; p_p256dh: string; p_auth: string };
				Returns: undefined;
			};
			remove_push_subscription: { Args: { p_endpoint: string }; Returns: undefined };
			send_announcement: {
				Args: { p_title: string; p_body: string; p_audience: string };
				Returns: number;
			};
			send_test_notification: { Args: Record<never, never>; Returns: boolean };
			enrol: { Args: { p_class: string; p_student: string }; Returns: undefined };
			leave_class: { Args: { p_class: string; p_student: string }; Returns: undefined };
			save_attendance: {
				Args: { p_class: string; p_day: string; p_rows: Record<string, AttendanceStatus> };
				Returns: number;
			};
			make_fees: { Args: { p_month: string }; Returns: number };
			pay_fee: {
				Args: {
					p_id: string;
					p_amount_sen: number;
					p_method: string;
					p_on: string;
					p_key: string;
				};
				Returns: undefined;
			};
			waive_fee: { Args: { p_id: string; p_reason: string }; Returns: undefined };
			remind_fee: { Args: { p_id: string }; Returns: undefined };
			submit_enquiry: { Args: { p: object }; Returns: undefined };
			enquiry_to_student: { Args: { p_id: string }; Returns: string };
			open_programs: { Args: Record<never, never>; Returns: OpenProgram[] };
			join_program: {
				Args: { p_program: string; p_name: string; p_phone: string; p_people: number };
				Returns: undefined;
			};
			pay_signup: { Args: { p_id: string; p_method: string }; Returns: undefined };
			link_student: { Args: { p_learner: string; p_code: string }; Returns: string };
			check_in: { Args: { p_code: string }; Returns: CheckIn };
			check_in_by_name: { Args: { p_student: string }; Returns: CheckIn };
			new_card: { Args: { p_student: string }; Returns: string };
			save_progress: {
				Args: { p_student: string; p: ProgressDraft; p_label: string };
				Returns: undefined;
			};
			save_practice: { Args: { p_learner: string; p: ProgressDraft }; Returns: undefined };
			void_progress: { Args: { p_key: string }; Returns: undefined };
			my_progress: { Args: { p_learner: string }; Returns: MyProgress | null };
			progress_overview: { Args: Record<never, never>; Returns: ProgressOverview[] };
			my_academy: { Args: { p_learner: string }; Returns: MyAcademy | null };
			pay_info: { Args: Record<never, never>; Returns: PayInfo | null };
			submit_tasmik: {
				Args: {
					p_learner: string;
					p_title: string;
					p_path: string;
					p_seconds: number;
					p_consent_version: string | null;
				};
				Returns: string;
			};
			review_tasmik: {
				Args: {
					p_id: string;
					p_makhraj: number;
					p_tajwid: number;
					p_lancar: number;
					p_feedback: string;
				};
				Returns: undefined;
			};
			tasmik_queue: { Args: { p_done?: boolean }; Returns: TasmikQueueRow[] };
			my_ebooks: { Args: Record<never, never>; Returns: MyEbook[] };
			order_ebook: { Args: { p_ebook: string; p_phone: string }; Returns: undefined };
			pay_ebook_order: { Args: { p_id: string; p_method: string }; Returns: undefined };
			list_ebook_orders: { Args: Record<never, never>; Returns: EbookOrder[] };
			my_plan: { Args: Record<never, never>; Returns: MyPlan };
			request_pass: { Args: { p_plan: PlanId; p_reference: string }; Returns: undefined };
			list_passes: { Args: Record<never, never>; Returns: PassRequest[] };
			settle_pass: { Args: { p_id: string; p_method: string | null }; Returns: undefined };
			staff_quiz: { Args: { p_lesson: string }; Returns: StaffQuestion[] };
			save_lesson: { Args: { p_id: string | null; p: object }; Returns: string };
			office_today: { Args: Record<never, never>; Returns: OfficeToday };
			finance_facts: { Args: Record<never, never>; Returns: FinanceFacts };
			save_balance: { Args: { p_day: string; p_amount_sen: number }; Returns: undefined };
		};
		Enums: {
			user_role: UserRole;
			plan_id: PlanId;
		};
		CompositeTypes: { [_ in never]: never };
	};
};
