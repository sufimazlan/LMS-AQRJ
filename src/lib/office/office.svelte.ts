import { getSupabase } from '#lib/supabase/client.js';
import type { BusinessUnitRow, UnitId } from '#lib/supabase/database.types.js';

export type StaffRole = 'admin' | 'super_admin';
export type UnitFilter = UnitId | 'semua';

const ROLE_KEY = 'aqrj.staffRole';
const FILTER_KEY = 'aqrj.unitFilter';

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string | null): void {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Private mode: remembered for this visit only.
	}
}

const asRole = (value: string | null): StaffRole | null =>
	value === 'admin' || value === 'super_admin' ? value : null;

/**
 * The signed-in person's staff role, and the businesses they look after. The
 * role here only decides which screens to show. The database decides what
 * anyone may read or change.
 */
class OfficeState {
	/** undefined while it is not known yet. */
	role = $state<StaffRole | null | undefined>(undefined);
	units = $state<BusinessUnitRow[]>([]);
	filter = $state<UnitFilter>('semua');
	#loading: Promise<void> | null = null;

	get isStaff(): boolean {
		return this.role === 'admin' || this.role === 'super_admin';
	}

	get isSuper(): boolean {
		return this.role === 'super_admin';
	}

	unit(id: UnitId): BusinessUnitRow | undefined {
		return this.units.find((unit) => unit.id === id);
	}

	matches(id: UnitId): boolean {
		return this.filter === 'semua' || this.filter === id;
	}

	choose(filter: UnitFilter): void {
		this.filter = filter;
		write(FILTER_KEY, filter);
	}

	load(force = false): Promise<void> {
		if (this.#loading && !force) return this.#loading;

		this.#loading = (async () => {
			const stored = read(FILTER_KEY);
			if (stored === 'aqrj' || stored === 'cuci') this.filter = stored;

			const { data, error } = await getSupabase().rpc('my_access');
			if (error) {
				// Offline: trust the last known role, so the screens still open.
				this.role = asRole(read(ROLE_KEY));
				this.#loading = null;
				return;
			}
			this.role = asRole(data);
			write(ROLE_KEY, this.role);
			if (this.isStaff) await this.loadUnits();
		})();

		return this.#loading;
	}

	async loadUnits(): Promise<void> {
		// Asked here and not through api.ts, which learners' pages do not need.
		const { data } = await getSupabase().from('business_units').select('*').order('sort');
		if (data) this.units = data;
	}

	/** Called on sign-out so the next account starts clean. */
	reset(): void {
		this.role = undefined;
		this.units = [];
		this.filter = 'semua';
		this.#loading = null;
		write(ROLE_KEY, null);
		write(FILTER_KEY, null);
	}
}

export const office = new OfficeState();
