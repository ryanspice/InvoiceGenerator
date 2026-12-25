import type { CustomThemeColors } from './store.svelte';

const CACHE_KEY = 'lab_theme_cache';

interface CachedTheme {
	url: string;
	colors: CustomThemeColors;
	timestamp: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function canUseLocalStorage() {
	return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function getCache(): Record<string, CachedTheme> {
	if (!canUseLocalStorage()) return {};
	try {
		const item = window.localStorage.getItem(CACHE_KEY);
		return item ? JSON.parse(item) : {};
	} catch {
		return {};
	}
}

function setCache(cache: Record<string, CachedTheme>) {
	if (!canUseLocalStorage()) return;
	try {
		window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
	} catch {
		return;
	}
}

function stripCommentsAndFixNewlines(input: string) {
	let out = '';
	let inString = false;
	let escaped = false;
	let inLineComment = false;
	let inBlockComment = false;

	for (let i = 0; i < input.length; i++) {
		const c = input[i];
		const n = input[i + 1];

		if (inLineComment) {
			if (c === '\n') {
				inLineComment = false;
				out += '\n';
			}
			continue;
		}

		if (inBlockComment) {
			if (c === '*' && n === '/') {
				inBlockComment = false;
				i++;
			}
			continue;
		}

		if (inString) {
			if (c === '\n') {
				out += '\\n';
				continue;
			}
			if (c === '\r') continue;

			out += c;

			if (escaped) {
				escaped = false;
				continue;
			}
			if (c === '\\') {
				escaped = true;
				continue;
			}
			if (c === '"') {
				inString = false;
			}
			continue;
		}

		if (c === '/' && n === '/') {
			inLineComment = true;
			i++;
			continue;
		}
		if (c === '/' && n === '*') {
			inBlockComment = true;
			i++;
			continue;
		}

		if (c === '"') {
			inString = true;
			out += c;
			continue;
		}

		out += c;
	}

	return out;
}

function removeTrailingCommas(input: string) {
	let out = '';
	let inString = false;
	let escaped = false;

	for (let i = 0; i < input.length; i++) {
		const c = input[i];

		if (inString) {
			out += c;
			if (escaped) {
				escaped = false;
				continue;
			}
			if (c === '\\') {
				escaped = true;
				continue;
			}
			if (c === '"') inString = false;
			continue;
		}

		if (c === '"') {
			inString = true;
			out += c;
			continue;
		}

		if (c === ',') {
			let j = i + 1;
			while (j < input.length && /\s/.test(input[j])) j++;
			const next = input[j];
			if (next === '}' || next === ']') continue;
		}

		out += c;
	}

	return out;
}

function normalizeJsonc(input: string) {
	const withoutComments = stripCommentsAndFixNewlines(input);
	const withoutTrailingCommas = removeTrailingCommas(withoutComments);
	return withoutTrailingCommas.replace(/\t/g, ' ');
}

export async function fetchAndParseTheme(url: string, force = false): Promise<CustomThemeColors> {
	if (!force) {
		const cache = getCache();
		const cached = cache[url];
		if (cached && Date.now() - cached.timestamp < 30 * 24 * 60 * 60 * 1000) {
			return cached.colors;
		}
	}

	const res = await fetch(url);
	if (!res.ok) throw new Error('Failed to fetch theme');

	const text = await res.text();
	const normalized = normalizeJsonc(text);
	if (normalized.trim().startsWith('<')) throw new Error('Failed to fetch theme');

	let json: unknown;
	try {
		json = JSON.parse(normalized) as unknown;
	} catch {
		throw new Error('Invalid JSON format in theme file');
	}

	const colors =
		isRecord(json) && isRecord(json.colors) ? (json.colors as Record<string, unknown>) : {};

	const get = (keys: string[], fallback: string) => {
		for (const key of keys) {
			const value = colors[key];
			if (typeof value === 'string') return value;
		}
		return fallback;
	};

	const parsedColors = {
		bgMain: get(['editor.background'], '#ffffff'),
		bg2: get(
			['sideBar.background', 'activityBar.background', 'editorWidget.background'],
			'#f8fafc'
		),
		textMain: get(['editor.foreground', 'foreground'], '#334155'),
		line: get(['editorGroup.border', 'sideBar.border', 'panel.border', 'tab.border'], '#e2e8f0'),
		accent: get(
			[
				'textLink.activeForeground',
				'button.background',
				'activityBarBadge.background',
				'focusBorder'
			],
			'#3b82f6'
		),
		codeBg: get(['editor.background'], '#f1f5f9')
	};

	const cache = getCache();
	cache[url] = {
		url,
		colors: parsedColors,
		timestamp: Date.now()
	};
	setCache(cache);

	return parsedColors;
}
