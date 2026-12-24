// What a student's card says. The word in front keeps other QR codes, such as a payment
// code on the same wall, from being taken for a card.
const MARK = 'AQRJ:';

export const cardText = (code: string): string => MARK + code;

/** The code on a card, or null when it is some other QR code. */
export const cardCode = (text: string): string | null =>
	/^AQRJ:[A-Z0-9]{8}$/.test(text) ? text.slice(MARK.length) : null;
