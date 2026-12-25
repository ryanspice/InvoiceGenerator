import type { Invoice, Item, Seller, Theme } from './invoice.js';

export type { Theme };
export type InvoiceItem = Item;
export type ItemType = NonNullable<Item['type']>;
export type Profile = Seller;
export type InvoiceState = Invoice;

export interface HistoryEntry {
	timestamp: number;
	state: InvoiceState;
	profile: Profile;
	author?: string;
	changeType?: 'addition' | 'deletion' | 'modification';
	linesChanged?: number;
	fieldsModified?: string[];
	detailedChanges?: import('./diff').ChangeItem[];
}

export interface TemplateEntry {
	name: string;
	deletable: boolean;
	state: InvoiceState;
	profile: Profile;
	snapshot: InvoiceState | null;
	updatedAt?: number;
	order?: number;
	locked?: boolean;
	history?: HistoryEntry[];
}

export type TemplateMap = Record<string, TemplateEntry>;
