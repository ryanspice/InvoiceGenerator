import { THEME } from './invoice.js';
import type { Theme } from './types';

export const THEME_PRESETS: Record<string, Theme> = {
	'Default (purple)': THEME,
	Monochrome: {
		accent: '#111827',
		accent2: '#334155',
		payment: '#0f172a',
		link: '#111827',
		bg1: '#ffffff',
		bg2: '#f8fafc'
	},
	Forest: {
		accent: '#166534',
		accent2: '#22c55e',
		payment: '#14532d',
		link: '#166534',
		bg1: '#ecfdf5',
		bg2: '#d1fae5'
	},
	Ocean: {
		accent: '#0e7490',
		accent2: '#06b6d4',
		payment: '#164e63',
		link: '#0e7490',
		bg1: '#e0f2fe',
		bg2: '#cffafe'
	},
	Midnight: {
		accent: '#6b21a8',
		accent2: '#a855f7',
		payment: '#4c1d95',
		link: '#6b21a8',
		bg1: '#eef2ff',
		bg2: '#f5f3ff'
	}
};

export function applyThemeToElement(root: HTMLElement, theme: Theme) {
	if (!theme) return;
	root.style.setProperty('--accent', theme.accent);
	root.style.setProperty('--accent-2', theme.accent2);
	root.style.setProperty('--payment-accent', theme.payment);
	root.style.setProperty('--link-color', theme.link);
	root.style.setProperty('--bg-main', theme.bg1);
	root.style.setProperty('--bg-2', theme.bg2);
	// Maintain compatibility if these are used elsewhere
	root.style.setProperty('--bg-grad-1', theme.bg1);
	root.style.setProperty('--bg-grad-2', theme.bg2);
}

export function applyTheme(theme: Theme) {
	if (typeof document === 'undefined' || !theme) return;
	applyThemeToElement(document.documentElement, theme);
}
