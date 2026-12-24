import { problemText } from './problem.js';

/** One place for "working…", "that failed" and "that worked" on a screen. */
export class Act {
	busy = $state(false);
	failure = $state<string | null>(null);
	message = $state<string | null>(null);

	/** Runs the work and explains a failure. Returns true when it worked. */
	async run(work: () => Promise<unknown>, message: string | null = null): Promise<boolean> {
		this.busy = true;
		this.failure = this.message = null;
		try {
			await work();
			this.message = message;
			return true;
		} catch (error) {
			this.failure = problemText(error);
			return false;
		} finally {
			this.busy = false;
		}
	}
}
