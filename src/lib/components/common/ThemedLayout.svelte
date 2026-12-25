<script lang="ts">
	import { viewerState } from '$lib/components/viewer/store.svelte';

	let { children } = $props();

	let customStyle = $derived(
		viewerState.settings.theme === 'custom' && viewerState.settings.customTheme
			? `--bg-main: ${viewerState.settings.customTheme.bgMain}; --bg-2: ${viewerState.settings.customTheme.bg2}; --text-main: ${viewerState.settings.customTheme.textMain}; --text-secondary: ${viewerState.settings.customTheme.textMain}aa; --text-muted: ${viewerState.settings.customTheme.textMain}80; --line: ${viewerState.settings.customTheme.line}; --code-bg: ${viewerState.settings.customTheme.codeBg};`
			: ''
	);
</script>

<div
	class="app-theme-root theme-{viewerState.settings.theme} font-{viewerState.settings.fontFamily}"
	style="--base-size: {viewerState.settings.fontSize}px; --line-height: {viewerState.settings
		.lineHeight}; {customStyle}"
>
	{@render children?.()}
</div>

<style>
	.app-theme-root {
		display: contents; /* Allow children to manage layout, but apply vars */
		background: var(--bg-main, #fff);
		color: var(--text-main, #334155);
		font-size: var(--base-size, 16px);
		line-height: var(--line-height, 1.6);
	}

	/* Themes */
	:global(.theme-default) {
		--bg-main: #ffffff;
		--bg-2: #f8fafc;
		--text-main: #334155;
		--text-secondary: #64748b;
		--text-muted: #94a3b8;
		--line: #e2e8f0;
		--code-bg: #f1f5f9;
	}

	:global(.theme-sepia) {
		--bg-main: #f4ecd8;
		--bg-2: #e9e1cc;
		--text-main: #5b4636;
		--text-secondary: #8c735e;
		--text-muted: #b09b85;
		--line: #d3c8b4;
		--code-bg: #e9e1cc;
	}

	:global(.theme-dark) {
		--bg-main: #0f172a;
		--bg-2: #1e293b;
		--text-main: #e2e8f0;
		--text-secondary: #94a3b8;
		--text-muted: #64748b;
		--line: #334155;
		--code-bg: #1e293b;
	}

	:global(.theme-high-contrast) {
		--bg-main: #000000;
		--bg-2: #000000;
		--text-main: #ffff00;
		--text-secondary: #00ff00;
		--text-muted: #00ff00;
		--line: #ffffff;
		--code-bg: #111111;
	}

	/* Fonts */
	:global(.font-sans) {
		font-family:
			system-ui,
			-apple-system,
			sans-serif;
	}
	:global(.font-serif) {
		font-family: Georgia, Cambria, 'Times New Roman', Times, serif;
	}
	:global(.font-dyslexic) {
		font-family: 'OpenDyslexic', 'Comic Sans MS', 'Chalkboard SE', sans-serif;
	}
</style>
