import { invoice, today, type Details } from './invoice.js';
import type { InvoiceState } from './types';

/**
 * Your details from my-details.json, if there is one. Only while running the editor on your own
 * computer: a published build must not contain them.
 */
export const myDetails: Details = import.meta.env.DEV
	? (Object.values(
			import.meta.glob<Details>('/my-details.json', { eager: true, import: 'default' })
		)[0] ?? {})
	: {};

const invNumber = () => `INV-${today().replaceAll('-', '')}-001`;

/** What the editor starts from: your details with tax on. */
export function baseState(): InvoiceState {
	return invoice(
		{
			meta: { invNumber: invNumber(), dueDate: today(30) },
			tax: { enabled: true },
			items: [{ description: 'Website design', qty: 1, rate: 100 }]
		},
		myDetails
	);
}

export function emptyState(): InvoiceState {
	return invoice({
		meta: { invNumber: invNumber(), dueDate: today(30) },
		tax: { label: 'Tax', rate: 0 },
		texts: { payment: '', smallSupplier: '' }
	});
}
