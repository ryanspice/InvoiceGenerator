import type { InvoiceState, Profile } from './types';

export interface ChangeItem {
	section: string;
	field: string;
	oldValue: unknown;
	newValue: unknown;
	path: string;
}

function isObject(val: unknown): val is Record<string, unknown> {
	return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function normalize(val: unknown): string {
	if (val === undefined || val === null) return '';
	return JSON.stringify(val);
}

function getReadableFieldName(path: string): string {
	const parts = path.split('.');
	const last = parts[parts.length - 1];

	const map: Record<string, string> = {
		company: 'Company Name',
		corpNo: 'Corporation #',
		name: 'Contact Name',
		taxNumber: 'Tax Number',
		email: 'Email',
		phone: 'Phone',
		street: 'Street Address',
		city: 'City',
		prov: 'Province/State',
		postal: 'Postal Code',
		markText: 'Brand Mark Text',
		markSize: 'Brand Mark Size',
		subtitle: 'Subtitle',
		invoiceTitle: 'Invoice Title',
		payment: 'Payment Label',
		invNumber: 'Invoice #',
		poRef: 'PO Reference',
		invDate: 'Invoice Date',
		dueDate: 'Due Date',
		dueEnabled: 'Show Due Date',
		panelW: 'Panel Width',
		rate: 'Tax Rate',
		label: 'Tax Label',
		enabled: 'Enabled',
		currency: 'Currency Symbol',
		logoData: 'Logo Image',
		footerLogoData: 'Footer Logo'
	};

	return map[last] || last.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());
}

export function getPendingChanges(
	current: InvoiceState,
	profile: Profile,
	snapshot: InvoiceState
): ChangeItem[] {
	const changes: ChangeItem[] = [];

	// 1. Compare Brand
	compareObject(current.brand, snapshot.brand, 'Brand', 'brand', changes);

	// 2. Compare Profile (mapped to snapshot.seller)
	compareObject(profile, snapshot.seller, 'Profile', 'profile', changes);

	// 3. Compare Settings Sections
	compareObject(current.labels, snapshot.labels, 'Labels', 'labels', changes);
	compareObject(current.meta, snapshot.meta, 'Meta', 'meta', changes);
	compareObject(current.ui, snapshot.ui, 'UI Settings', 'ui', changes);
	compareObject(current.tax, snapshot.tax, 'Tax', 'tax', changes);
	compareObject(current.buyer, snapshot.buyer, 'Buyer Info', 'buyer', changes);
	compareObject(current.texts, snapshot.texts, 'Texts', 'texts', changes);

	// 4. Items (Special handling for array)
	if (normalize(current.items) !== normalize(snapshot.items)) {
		const oldLen = snapshot.items.length;
		const newLen = current.items.length;

		if (oldLen !== newLen) {
			changes.push({
				section: 'Line Items',
				field: 'Item Count',
				oldValue: oldLen,
				newValue: newLen,
				path: 'items.length'
			});
		} else {
			// Deep compare items
			changes.push({
				section: 'Line Items',
				field: 'Item Details',
				oldValue: 'Original Items',
				newValue: 'Modified Items',
				path: 'items'
			});
		}
	}

	if (normalize(current.credits) !== normalize(snapshot.credits)) {
		changes.push({
			section: 'Line Items',
			field: 'Deposits and payments',
			oldValue: snapshot.credits.length,
			newValue: current.credits.length,
			path: 'credits'
		});
	}

	// Currency
	if (current.currency !== snapshot.currency) {
		changes.push({
			section: 'Settings',
			field: 'Currency',
			oldValue: snapshot.currency,
			newValue: current.currency,
			path: 'currency'
		});
	}

	return changes;
}

function compareObject(
	currObj: object | undefined,
	snapObj: object | undefined,
	sectionName: string,
	basePath: string,
	changes: ChangeItem[]
) {
	if (!currObj || !snapObj) return;

	const curr = currObj as Record<string, unknown>;
	const snap = snapObj as Record<string, unknown>;

	Object.keys(curr).forEach((key) => {
		const p = `${basePath}.${key}`;
		const v1 = curr[key];
		const v2 = snap[key];

		if (key === 'logoData' || key === 'footerLogoData') {
			// Special check for large data strings
			if (v1 !== v2) {
				changes.push({
					section: sectionName,
					field: getReadableFieldName(key),
					oldValue: v2 ? '(Image)' : '(Empty)',
					newValue: v1 ? '(New Image)' : '(Removed)',
					path: p
				});
			}
			return;
		}

		if (isObject(v1) && isObject(v2)) {
			compareObject(v1, v2, sectionName, p, changes);
		} else if (normalize(v1) !== normalize(v2)) {
			changes.push({
				section: sectionName,
				field: getReadableFieldName(key),
				oldValue: v2,
				newValue: v1,
				path: p
			});
		}
	});
}
