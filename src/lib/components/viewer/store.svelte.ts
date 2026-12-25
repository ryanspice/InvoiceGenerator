export interface CustomThemeColors {
	bgMain: string;
	bg2: string;
	textMain: string;
	line: string;
	accent: string;
	codeBg: string;
}

export interface ViewerSettings {
	fontFamily: 'sans' | 'serif' | 'dyslexic';
	fontSize: number;
	lineHeight: number;
	theme: 'default' | 'sepia' | 'high-contrast' | 'dark' | 'custom';
	customTheme?: CustomThemeColors;
	focusMode: boolean;
	ttsEnabled: boolean;
	applyToInvoice: boolean;
}

export const defaultSettings: ViewerSettings = {
	fontFamily: 'sans',
	fontSize: 16,
	lineHeight: 1.6,
	theme: 'default',
	focusMode: false,
	ttsEnabled: false,
	applyToInvoice: false
};

const SETTINGS_KEY = 'viewer_settings';

class ViewerStore {
	settings = $state<ViewerSettings>({ ...defaultSettings });

	constructor() {
		if (typeof localStorage !== 'undefined') {
			try {
				const stored = localStorage.getItem(SETTINGS_KEY);
				if (stored) {
					const parsed = JSON.parse(stored);
					this.settings = { ...defaultSettings, ...parsed };
				}
			} catch (e) {
				console.warn('Failed to load viewer settings', e);
			}

			// Listen for changes from other windows/iframes
			window.addEventListener('storage', (e) => {
				if (e.key === SETTINGS_KEY && e.newValue) {
					try {
						const parsed = JSON.parse(e.newValue);
						this.settings = { ...defaultSettings, ...parsed };
					} catch (err) {
						console.warn('Failed to sync viewer settings', err);
					}
				}
			});
		}
	}

	update(newSettings: Partial<ViewerSettings>) {
		this.settings = { ...this.settings, ...newSettings };
		if (typeof localStorage !== 'undefined') {
			try {
				localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
			} catch (e) {
				console.warn('Failed to save viewer settings', e);
			}
		}
	}

	reset() {
		this.settings = { ...defaultSettings };
		if (typeof localStorage !== 'undefined') {
			localStorage.removeItem(SETTINGS_KEY);
		}
	}
}

export const viewerState = new ViewerStore();
