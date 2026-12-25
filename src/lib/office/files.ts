export function download(blob: Blob, name: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** True on phones that can hand a file straight to WhatsApp. */
export function canShareFile(file: File): boolean {
	return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

/** Opens the phone's share sheet. Returns false when the person closes it. */
export async function shareFile(file: File, title: string): Promise<boolean> {
	try {
		await navigator.share({ files: [file], title });
		return true;
	} catch {
		return false;
	}
}

/** A Malaysian number as WhatsApp wants it, or null when it does not look like one. */
export function whatsappNumber(phone: string): string | null {
	const digits = phone.replace(/\D/g, '');
	if (/^60\d{8,10}$/.test(digits)) return digits;
	if (/^0\d{8,10}$/.test(digits)) return `6${digits}`;
	return null;
}
