export const TEXT_SIZES = ['biasa', 'besar', 'sangat_besar'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

const KEY = 'aqrj.textSize';

/** Staff screens start one step larger. A person's own choice always wins. */
class TextSizeState {
	current = $state<TextSize>('biasa');

	start(fallback: TextSize): void {
		let stored: string | null = null;
		try {
			stored = localStorage.getItem(KEY);
		} catch {
			// Private mode.
		}
		this.#apply(
			(TEXT_SIZES as readonly string[]).includes(stored ?? '') ? (stored as TextSize) : fallback
		);
	}

	choose(size: TextSize): void {
		this.#apply(size);
		try {
			localStorage.setItem(KEY, size);
		} catch {
			// Remembered for this visit only.
		}
	}

	#apply(size: TextSize): void {
		this.current = size;
		// Everything in the app is sized in rem, so this scales the whole screen.
		document.documentElement.dataset.text = size;
	}
}

export const textSize = new TextSizeState();
