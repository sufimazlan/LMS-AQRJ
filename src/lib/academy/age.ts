import { today } from '#lib/office/dates.js';

// Apart from labels.ts: every learner's page needs it, and few need the labels.
export const ageOf = (birthYear: number | null): number | null =>
	birthYear === null ? null : Number(today().slice(0, 4)) - birthYear;
