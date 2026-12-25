<script lang="ts">
	import { POPULAR_THEMES, type ThemeOption } from './popularThemes';
	import { fetchAndParseTheme } from './themeUtils';
	import { viewerState } from './store.svelte';

	let { onClose }: { onClose: () => void } = $props();

	let searchQuery = $state('');
	let isLoading = $state(false);
	let customUrl = $state('');

	let filteredThemes = $derived(
		POPULAR_THEMES.filter((t) => t.name.toLowerCase().includes(searchQuery.toLowerCase()))
	);

	async function selectTheme(theme: ThemeOption) {
		isLoading = true;
		try {
			const colors = await fetchAndParseTheme(theme.url);
			viewerState.update({ customTheme: colors, theme: 'custom' });
			onClose();
		} catch (e: unknown) {
			const message = e instanceof Error ? e.message : String(e);
			alert('Failed to load theme: ' + message);
		} finally {
			isLoading = false;
		}
	}

	async function loadCustomUrl() {
		if (!customUrl) return;
		isLoading = true;
		try {
			const colors = await fetchAndParseTheme(customUrl);
			viewerState.update({ customTheme: colors, theme: 'custom' });
			onClose();
		} catch (e: unknown) {
			const message = e instanceof Error ? e.message : String(e);
			alert('Failed to load theme: ' + message);
		} finally {
			isLoading = false;
		}
	}
</script>

<div class="theme-picker">
	<div class="header">
		<h3>Select Theme</h3>
		<button class="close-btn" onclick={onClose}>×</button>
	</div>

	<div class="search-box">
		<input type="text" placeholder="Search themes..." bind:value={searchQuery} />
	</div>

	<div class="theme-list">
		{#if isLoading}
			<div class="loading">Loading theme...</div>
		{:else}
			{#each filteredThemes as theme (theme.url)}
				<button class="theme-item" onclick={() => selectTheme(theme)}>
					<span class="name">{theme.name}</span>
				</button>
			{/each}
			{#if filteredThemes.length === 0}
				<div class="empty">No popular themes found matching "{searchQuery}"</div>
			{/if}
		{/if}
	</div>

	<div class="custom-url">
		<div class="divider"><span>OR</span></div>
		<div class="input-group">
			<input
				type="text"
				placeholder="Paste VS Code Theme JSON URL"
				bind:value={customUrl}
				onkeydown={(e) => e.key === 'Enter' && loadCustomUrl()}
			/>
			<button onclick={loadCustomUrl} disabled={!customUrl || isLoading}>Go</button>
		</div>
	</div>
</div>

<style>
	.theme-picker {
		position: absolute;
		top: 100%;
		right: 0;
		width: 300px;
		background: #fff;
		border: 1px solid var(--line, #e2e8f0);
		border-radius: 8px;
		box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
		z-index: 100;
		display: flex;
		flex-direction: column;
		max-height: 400px;
		overflow: hidden;
		color: #333;
	}

	.header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.75rem 1rem;
		border-bottom: 1px solid #eee;
		background: #f8fafc;
	}

	h3 {
		margin: 0;
		font-size: 0.95rem;
		font-weight: 600;
	}

	.close-btn {
		background: none;
		border: none;
		font-size: 1.2rem;
		cursor: pointer;
		padding: 0;
		line-height: 1;
		color: #666;
	}

	.search-box {
		padding: 0.75rem;
		border-bottom: 1px solid #eee;
	}

	.search-box input {
		width: 100%;
		padding: 0.5rem;
		border: 1px solid #ddd;
		border-radius: 4px;
		font-size: 0.9rem;
	}

	.theme-list {
		flex: 1;
		overflow-y: auto;
		padding: 0.5rem 0;
	}

	.theme-item {
		display: block;
		width: 100%;
		text-align: left;
		padding: 0.6rem 1rem;
		border: none;
		background: none;
		cursor: pointer;
		font-size: 0.9rem;
		transition: background 0.1s;
	}

	.theme-item:hover {
		background: #f1f5f9;
	}

	.loading,
	.empty {
		padding: 2rem;
		text-align: center;
		color: #666;
		font-size: 0.9rem;
	}

	.custom-url {
		padding: 0.75rem;
		background: #f8fafc;
		border-top: 1px solid #eee;
	}

	.divider {
		display: flex;
		align-items: center;
		text-align: center;
		color: #999;
		font-size: 0.75rem;
		margin-bottom: 0.75rem;
	}
	.divider::before,
	.divider::after {
		content: '';
		flex: 1;
		border-bottom: 1px solid #e2e8f0;
	}
	.divider span {
		padding: 0 0.5rem;
	}

	.input-group {
		display: flex;
		gap: 0.5rem;
	}

	.input-group input {
		flex: 1;
		padding: 0.4rem;
		border: 1px solid #ddd;
		border-radius: 4px;
		font-size: 0.85rem;
		min-width: 0;
	}

	.input-group button {
		padding: 0.4rem 0.8rem;
		background: #3b82f6;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
		font-size: 0.85rem;
	}
	.input-group button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
