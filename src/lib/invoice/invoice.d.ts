export type Seller = Record<
	| 'company'
	| 'name'
	| 'email'
	| 'phone'
	| 'street'
	| 'city'
	| 'prov'
	| 'postal'
	| 'corpNo'
	| 'taxNumber',
	string
>;
export type Theme = Record<'accent' | 'accent2' | 'payment' | 'link' | 'bg1' | 'bg2', string>;
/** A priced line, or a heading, note, divider, running subtotal or pre-tax discount. */
export type Item = {
	type?: 'item' | 'title' | 'note' | 'divider' | 'subtotal' | 'discount';
	description?: string;
	qty?: number;
	rate?: number;
	label?: string;
	amount?: number;
	hidden?: boolean;
};
export type Credit = { description: string; amount: number };
export type Invoice = {
	labels: { invoiceTitle: string; payment: string };
	meta: { invNumber: string; poRef: string; invDate: string; dueDate: string };
	ui: {
		dueEnabled: boolean;
		showSmallSupplier: boolean;
		showQuestions: boolean;
		panelW: number;
		theme: Theme;
	};
	brand: {
		company: string;
		subtitle: string;
		autoMark: boolean;
		markText: string;
		markSize: number;
		logoData: string | null;
		footerLogoData: string | null;
	};
	seller: Seller;
	buyer: Record<'org' | 'dept' | 'addr1' | 'city' | 'prov' | 'postal' | 'ap', string>;
	tax: { enabled: boolean; label: string; rate: number };
	currency: string;
	items: Item[];
	credits: Credit[];
	texts: Record<'payment' | 'notes' | 'smallSupplier' | 'questions', string>;
};
type Partly<T> = T extends (infer U)[]
	? U[]
	: T extends object
		? { [K in keyof T]?: Partly<T[K]> }
		: T;

export const THEME: Theme;
export const PLACEHOLDERS: { title: string; note: string };
export function today(addDays?: number): string;
export function markText(company: string): string;
/** Any part of an invoice, used where the invoice itself says nothing. */
export type Details = Partly<Invoice>;
export function invoice(
	data?: Partly<Invoice> | { state: Partly<Invoice>; profile?: Partly<Seller> },
	own?: Details
): Invoice;
export function totals(inv: Invoice): {
	/** Amount in cents per item; null for headings, notes and dividers. */
	lines: (number | null)[];
	subtotal: number;
	tax: number;
	credits: number[];
	due: number;
};
export function money(cents: number, currency?: string): string;
export function problems(inv: Invoice): string[];
export function render(inv: Invoice): string;
export function page(inv: Invoice, css: string): string;
