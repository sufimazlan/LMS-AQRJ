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
	source: 'taip' | 'imbas' | 'invois';
	receipt_path: string | null;
	document_id: string | null;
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
	kind: 'transaksi' | 'bayaran' | 'invois' | 'ringkasan' | 'jadual' | 'pengumuman' | 'sistem';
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

type ReadOnly<Row> = { Row: Row; Insert: never; Update: never; Relationships: [] };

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
			levels: ReadOnly<LevelRow>;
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
		};
		Enums: {
			user_role: UserRole;
			plan_id: PlanId;
		};
		CompositeTypes: { [_ in never]: never };
	};
};
