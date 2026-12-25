import { baseState, emptyState, myDetails } from './defaults';
import { invoice } from './invoice.js';
import type { TemplateEntry, TemplateMap, Theme } from './types';
import * as fs from './fileSystem';

export const KEY_TEMPLATES = 'invoiceTemplates_whitelabel_v22';
export const KEY_CURRENT_TPL = 'invoiceCurrentTemplate_whitelabel_v22';
export const RESERVED: Record<string, string> = { BASE: 'base', EMPTY: 'empty' };

let currentMode: 'local' | 'fs' = 'local';

export function getStorageMode() {
	return currentMode;
}

export async function setStorageMode(mode: 'local' | 'fs') {
	currentMode = mode;
	if (mode === 'fs') {
		// Try restoring first, then connect new
		let connected = await fs.restoreConnection();
		if (!connected) {
			connected = await fs.connectLocalFolder();
		}
		if (!connected) currentMode = 'local'; // Revert if failed
	} else {
		// If switching to local, disconnect fs
		await fs.disconnect();
	}
	return currentMode;
}

export function getCurrentTemplateId(): string {
	if (typeof localStorage === 'undefined') return RESERVED.BASE;
	return localStorage.getItem(KEY_CURRENT_TPL) || RESERVED.BASE;
}

export function getCachedTheme(): Theme | null {
	if (typeof localStorage === 'undefined') return null;
	try {
		const id = getCurrentTemplateId();
		const raw = localStorage.getItem(KEY_TEMPLATES);
		if (!raw) return null;
		const data = JSON.parse(raw);
		return data[id]?.state?.ui?.theme || null;
	} catch {
		return null;
	}
}

export async function initStorage() {
	// Auto-restore fs mode if possible
	if (await fs.restoreConnection()) {
		currentMode = 'fs';
	} else {
		currentMode = 'local';
	}
	return currentMode;
}

export async function getTemplates(): Promise<TemplateMap> {
	let localRaw: string | null = null;
	let fsRaw: string | null = null;

	// Always try reading local storage
	if (typeof localStorage !== 'undefined') {
		localRaw = localStorage.getItem(KEY_TEMPLATES);
	}

	// Try reading FS if connected
	if (fs.isConnected()) {
		fsRaw = await fs.readTextFile('templates.json');
	}

	const localData = parseTemplates(localRaw);
	const fsData = parseTemplates(fsRaw);

	// Get defaults
	const defaults = getDefaults();

	// Merge logic: FS + Local + Defaults
	// Priority:
	// 1. If key exists in both FS and Local, take the one with later updatedAt
	// 2. If key exists in only one, take it
	// 3. Defaults are merged in but marked as virtual (no updatedAt unless modified)

	const merged: TemplateMap = { ...defaults };

	// Merge Local
	Object.entries(localData).forEach(([id, entry]) => {
		if (!merged[id] || (entry.updatedAt || 0) > (merged[id].updatedAt || 0)) {
			merged[id] = entry;
		}
	});

	// Merge FS
	Object.entries(fsData).forEach(([id, entry]) => {
		if (!merged[id] || (entry.updatedAt || 0) > (merged[id].updatedAt || 0)) {
			merged[id] = entry;
		}
	});

	return merged;
}

function getDefaults(): TemplateMap {
	const entry = (name: string, state = baseState()): TemplateEntry => ({
		name,
		deletable: false,
		state,
		profile: structuredClone(state.seller),
		snapshot: structuredClone(state)
	});
	return {
		[RESERVED.BASE]: entry('Base (White-Label)'),
		[RESERVED.EMPTY]: entry('Empty', emptyState())
	};
}

/** Bring a saved template up to date, whichever version of the editor saved it. */
export function upgrade(entry: TemplateEntry): TemplateEntry {
	const profile = entry.profile && Object.keys(entry.profile).length ? entry.profile : undefined;
	const state = invoice({ state: entry.state ?? {}, profile }, myDetails);
	return {
		...entry,
		state,
		profile: structuredClone(state.seller),
		snapshot: entry.snapshot ? invoice(entry.snapshot, myDetails) : structuredClone(state),
		history: entry.history?.map((h) => {
			const old = invoice({ state: h.state, profile: h.profile }, myDetails);
			return { ...h, state: old, profile: structuredClone(old.seller) };
		})
	};
}

function parseTemplates(raw: string | null): TemplateMap {
	if (!raw) return {};
	const data = JSON.parse(raw) as TemplateMap;
	return Object.fromEntries(
		Object.entries(data)
			.filter(([, entry]) => entry?.state)
			.map(([id, entry]) => [
				id,
				{ ...upgrade(entry), deletable: !Object.values(RESERVED).includes(id) }
			])
	);
}

export async function setTemplates(templates: TemplateMap) {
	// Filter out virtual defaults that haven't been modified
	const toSave: TemplateMap = {};

	Object.entries(templates).forEach(([id, entry]) => {
		// Only save if it's not a reserved template OR if it has an updatedAt (meaning it was modified)
		// Or if it's a user-created template
		const isReserved = Object.values(RESERVED).includes(id);
		if (!isReserved || entry.updatedAt) {
			toSave[id] = entry;
		}
	});

	if (typeof localStorage !== 'undefined') {
		localStorage.setItem(KEY_TEMPLATES, JSON.stringify(toSave));
	}
	if (fs.isConnected()) {
		await fs.saveTextFile('templates.json', JSON.stringify(toSave, null, 2));
	}
}

export const KEY_UI_SETTINGS = 'invoiceUiSettings_whitelabel_v22';

export interface ModalState {
	x: number;
	y: number;
	w: number | string;
	h: number | string;
	isMaximized: boolean;
	isPinned: boolean;
}

export interface UiSettings {
	modals: Record<string, ModalState>;
}

export async function getUiSettings(): Promise<UiSettings> {
	let localRaw: string | null = null;
	let fsRaw: string | null = null;

	if (typeof localStorage !== 'undefined') {
		localRaw = localStorage.getItem(KEY_UI_SETTINGS);
	}

	if (fs.isConnected()) {
		fsRaw = await fs.readTextFile('ui.json');
	}

	const localData: UiSettings = localRaw ? JSON.parse(localRaw) : { modals: {} };
	const fsData: UiSettings = fsRaw ? JSON.parse(fsRaw) : { modals: {} };

	// Merge, preferring local (most recent interaction) for UI state
	// but fill gaps from FS
	return {
		modals: { ...fsData.modals, ...localData.modals }
	};
}

export async function saveUiSettings(settings: UiSettings) {
	if (typeof localStorage !== 'undefined') {
		localStorage.setItem(KEY_UI_SETTINGS, JSON.stringify(settings));
	}
	if (fs.isConnected()) {
		await fs.saveTextFile('ui.json', JSON.stringify(settings, null, 2));
	}
}

export function generateId() {
	return crypto.randomUUID();
}

export function setCurrentTemplateId(id: string) {
	if (typeof localStorage === 'undefined') return;
	localStorage.setItem(KEY_CURRENT_TPL, id);
}
