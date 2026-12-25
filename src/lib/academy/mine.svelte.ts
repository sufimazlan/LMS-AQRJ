import type { MyAcademy } from '#lib/supabase/database.types.js';
import { myAcademy } from './mine.js';

/** Classes, attendance and fees of whoever is learning now, shared by the learner's screens. */
class MineState {
	/** undefined while loading, null when the family has not typed its code yet. */
	data = $state<MyAcademy | null | undefined>(undefined);
	failed = $state(false);
	#learnerId: string | null = null;

	async load(learnerId: string, force = false): Promise<void> {
		if (this.#learnerId === learnerId && !force && !this.failed) return;
		if (this.#learnerId !== learnerId) this.data = undefined;
		this.#learnerId = learnerId;
		this.failed = false;
		try {
			const data = await myAcademy(learnerId);
			if (this.#learnerId === learnerId) this.data = data;
		} catch {
			if (this.#learnerId === learnerId) this.failed = true;
		}
	}

	reset(): void {
		this.data = undefined;
		this.failed = false;
		this.#learnerId = null;
	}
}

export const mine = new MineState();
