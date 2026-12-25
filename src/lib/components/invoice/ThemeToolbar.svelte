<script lang="ts">
	import { viewerState, type ViewerSettings } from '$lib/components/viewer/store.svelte';
	import ThemePicker from '$lib/components/viewer/ThemePicker.svelte';

	let showThemePicker = $state(false);

	function toggleFont() {
		const fonts = ['sans', 'serif', 'dyslexic'] as const;
		const idx = fonts.indexOf(viewerState.settings.fontFamily);
		viewerState.update({ fontFamily: fonts[(idx + 1) % fonts.length] });
	}

	function toggleTheme() {
		const themes: ViewerSettings['theme'][] = ['default', 'sepia', 'high-contrast', 'dark'];
		if (viewerState.settings.customTheme) {
			themes.push('custom');
		}
		const idx = themes.indexOf(viewerState.settings.theme);
		viewerState.update({ theme: themes[(idx + 1) % themes.length] });
	}
	function resetDefaults() {
		viewerState.reset();
	}
</script>

<div class="theme-toolbar">
	<div class="group">
		<span class="label-text">App Theme:</span>
		<button class="control-btn" onclick={toggleTheme} title="Change Theme">
			🎨 {viewerState.settings.theme}
		</button>
		<button
			class="control-btn"
			class:active={showThemePicker}
			onclick={() => (showThemePicker = !showThemePicker)}
			title="Import / Select Theme"
		>
			🌐
		</button>

		{#if showThemePicker}
			<ThemePicker onClose={() => (showThemePicker = false)} />
		{/if}
	</div>

	<div class="group">
		<button class="control-btn" onclick={toggleFont} title="Change Font">
			<span class="icon">Aa</span>
			<span class="label">{viewerState.settings.fontFamily}</span>
		</button>

		<div class="size-controls">
			<button
				class="control-btn small"
				onclick={() =>
					viewerState.update({ fontSize: Math.max(12, viewerState.settings.fontSize - 1) })}
				>-</button
			>
			<span class="size-label">{viewerState.settings.fontSize}px</span>
			<button
				class="control-btn small"
				onclick={() =>
					viewerState.update({ fontSize: Math.min(32, viewerState.settings.fontSize + 1) })}
				>+</button
			>
		</div>
	</div>

	<div class="group">
		<label
			class="toggle-label"
			title="Apply the App Theme background/text colors to the invoice preview"
		>
			<input
				type="checkbox"
				checked={viewerState.settings.applyToInvoice}
				onchange={(e) => viewerState.update({ applyToInvoice: e.currentTarget.checked })}
			/>
			<span>Apply to Invoice</span>
		</label>
	</div>

	<div class="group">
		<button
			class="control-btn"
			onclick={resetDefaults}
			title="Reset all display settings to default"
		>
			<span class="icon">↺</span>
			<span class="label">Reset</span>
		</button>
	</div>
</div>

<style>
	@media print {
		.theme-toolbar {
			display: none !important;
		}
	}

	.theme-toolbar {
		display: flex;
		gap: 1.5rem;
		padding: 0.5rem 1rem;
		background: var(--bg-2, #f8fafc);
		border-bottom: 1px solid var(--line, #e2e8f0);
		align-items: center;
		flex-wrap: wrap;
		font-size: 0.85rem;
	}

	.group {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		position: relative;
	}

	.label-text {
		color: var(--text-secondary, #64748b);
		font-weight: 500;
	}

	.control-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--line, #e2e8f0);
		background: var(--bg-main, white);
		color: var(--text-main, #1e293b);
		border-radius: 0.375rem;
		cursor: pointer;
		font-size: 0.85rem;
		transition: all 0.2s;
	}

	.control-btn:hover {
		background: var(--bg-2, #f8fafc);
		color: var(--accent);
		border-color: var(--accent);
	}

	.control-btn.active {
		background: white;
		color: var(--accent);
		border-color: white;
	}

	.control-btn.small {
		padding: 0.1rem 0.5rem;
		min-width: 1.5rem;
		justify-content: center;
	}

	.size-controls {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		background: var(--bg-main, white);
		padding: 0.1rem;
		border-radius: 0.375rem;
		border: 1px solid var(--line, #e2e8f0);
	}

	.size-controls .control-btn {
		border: none;
		background: transparent;
	}

	.size-controls .control-btn:hover {
		background: var(--bg-2, #f8fafc);
	}

	.size-label {
		font-variant-numeric: tabular-nums;
		min-width: 2.5rem;
		text-align: center;
		color: var(--text-main, #334155);
	}

	.toggle-label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		cursor: pointer;
		color: var(--text-main, #334155);
		user-select: none;
	}

	.toggle-label input {
		accent-color: var(--accent);
	}
</style>
