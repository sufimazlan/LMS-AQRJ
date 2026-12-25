import { m } from '#lib/paraglide/messages.js';
import {
	CLEANING,
	CLEANING_TASKS,
	rentalPrice,
	type CleaningTask,
	type DocItem
} from './pricing.js';

/** Turns a few choices into the lines of a quotation, using AQRJ's price lists. */

// The words on a document are always Malay, whatever language the app is in.
const ms = { locale: 'ms' } as const;

type Label = (inputs?: Record<string, never>, options?: { locale: 'ms' | 'en' }) => string;

const TASK: Record<CleaningTask, Label> = {
	tandas: m.urus_task_tandas,
	kipas: m.urus_task_kipas,
	lantai: m.urus_task_lantai,
	perabot: m.urus_task_perabot,
	kain: m.urus_task_kain,
	longkang: m.urus_task_longkang
};

export const taskLabel = (task: CleaningTask): string => TASK[task]();

export function rentalItems(hours: number, weekend: boolean): DocItem[] {
	const length = hours === 8 ? 'sehari (8 jam)' : `${hours} jam`;
	const rate = weekend ? 'hujung minggu / cuti umum' : 'hari biasa';
	return [
		{
			d: `Sewa kelas ${length}, ${rate}. Termasuk meja, kerusi, projektor dan sistem bunyi.`,
			q: 1,
			u: rentalPrice(hours, weekend)
		}
	];
}

export function cleaningItems(
	hours: number,
	tasks: CleaningTask[],
	waterJetSen: number | null
): DocItem[] {
	const list = CLEANING_TASKS.filter((task) => tasks.includes(task)).map((task) =>
		TASK[task]({}, ms).toLowerCase()
	);
	const items: DocItem[] = [
		{
			d: `Servis cuci rumah, kadar sejam${list.length > 0 ? `: ${list.join(', ')}` : ''}`,
			q: hours,
			u: CLEANING.perHour
		}
	];
	if (waterJetSen !== null)
		items.push({ d: 'Water jet (mengikut keluasan)', q: 1, u: waterJetSen });
	return items;
}
