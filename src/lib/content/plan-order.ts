// Which plan includes which. Apart from plans.ts: every app page needs this, few need the prices.

/** What a learner needs to open a level. Each plan includes the ones before it. */
export type PlanId = 'percuma' | 'asas' | 'penuh';

export const PLAN_ORDER: readonly PlanId[] = ['percuma', 'asas', 'penuh'];

/** True when `owned` opens a level that needs `needed`. */
export function planIncludes(owned: PlanId, needed: PlanId): boolean {
	return PLAN_ORDER.indexOf(owned) >= PLAN_ORDER.indexOf(needed);
}
