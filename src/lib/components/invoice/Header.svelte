<script lang="ts">
	import type { TemplateMap } from '$lib/invoice/types';
	import HoverActionButton from './HoverActionButton.svelte';
	import { onMount } from 'svelte';

	export type ViewMode = 'wide' | 'print' | 'receipt';

	interface Props {
		templates: TemplateMap;
		currentId: string;
		isFsMode: boolean;
		viewMode: ViewMode;
		onSelectTemplate: (id: string) => void;
		onPrint: () => void;
		onOpenPreview: (type: 'html' | 'json') => void;
		onLoadJSON: (file: File) => void;
		onDownloadDirect: (type: 'html' | 'json') => void;
		onOpenManager: () => void;
		onRenameTemplate: (id: string, newName: string) => void;
		onOpenSettings: () => void;
		onOpenLab: () => void;
	}

	let {
		templates,
		currentId,
		isFsMode,
		viewMode = $bindable(),
		onSelectTemplate,
		onPrint,
		onLoadJSON,
		onOpenPreview,
		onDownloadDirect,
		onOpenManager,
		onRenameTemplate,
		onOpenSettings,
		onOpenLab
	}: Props = $props();

	let fileInput: HTMLInputElement | undefined = $state();

	// Template sorting logic (from Toolbar)
	let templateIds = $derived([
		...Object.keys(templates).sort((a, b) => {
			const orderA = templates[a].order ?? Number.MAX_SAFE_INTEGER;
			const orderB = templates[b].order ?? Number.MAX_SAFE_INTEGER;
			if (orderA !== orderB) return orderA - orderB;
			const tA = templates[a].updatedAt || 0;
			const tB = templates[b].updatedAt || 0;
			return tB - tA;
		})
	]);

	let filteredTemplateIds = $derived(
		templateIds.filter((id) => {
			const name = templates[id].name;
			const sameName = templateIds.filter((tid) => templates[tid].name === name);
			if (sameName.length <= 1) return true;
			return sameName[0] === id;
		})
	);

	function getTemplateLabel(id: string) {
		const tpl = templates[id];
		if (!tpl) return id;
		const name = tpl.name;
		const sameNameCount = Object.values(templates).filter((t) => t.name === name).length;
		if (sameNameCount > 1) {
			const meta = tpl.state?.meta;
			const seller = tpl.profile?.company || tpl.profile?.name || 'No Profile';
			const date = meta?.invDate ? ` • ${meta.invDate}` : '';
			return `${name} (${seller}${date})`;
		}
		return name;
	}

	function handleRename() {
		const tpl = templates[currentId];
		if (!tpl) return;
		const name = prompt('Rename template to:', tpl.name);
		if (name && name !== tpl.name) {
			onRenameTemplate(currentId, name);
		}
	}

	function setView(mode: ViewMode) {
		viewMode = mode;
		localStorage.setItem('invoice_view_mode', viewMode);
	}

	onMount(() => {
		const saved = localStorage.getItem('invoice_view_mode') as ViewMode;
		if (saved && ['wide', 'print', 'receipt'].includes(saved)) {
			viewMode = saved;
		}
	});

	// Tooltips for view modes
	const viewTooltips = {
		wide: 'Wide View: Full width',
		print: 'Print View: 8.5" x 11"',
		receipt: 'Receipt View: Mobile narrow'
	};
</script>

<header class="header">
	<div class="left-section">
		<button
			class="btn icon-btn {isFsMode ? 'active-fs' : ''}"
			onclick={onOpenLab}
			title={isFsMode ? 'Local folder connected - Open Storage Explorer' : 'Open Storage Explorer'}
		>
			{#if isFsMode}
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="h-4 w-4"
				>
					<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
					></path>
					<polyline points="9 14 11 16 15 11"></polyline>
				</svg>
			{:else}
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="mr-1 h-4 w-4"
				>
					<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
					></path>
				</svg>
				<span class="btn-text">Storage</span>
			{/if}
		</button>

		<button class="btn btn-label" onclick={onOpenManager}>Template</button>
		<div class="select-group">
			<select
				id="templateSelect"
				class="select"
				value={currentId}
				onchange={(e) => onSelectTemplate(e.currentTarget.value)}
			>
				{#each filteredTemplateIds as id (id)}
					<option value={id}>{getTemplateLabel(id)}</option>
				{/each}
				<option value="__new__">+ New template...</option>
			</select>

			<button class="btn icon-btn" onclick={handleRename} title="Rename current template">
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="h-4 w-4"
				>
					<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
					<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
				</svg>
			</button>
		</div>
	</div>

	<div class="center-section">
		<div class="view-toggle">
			{#each ['wide', 'print', 'receipt'] as mode (mode)}
				<button
					class="toggle-option {viewMode === mode ? 'active' : ''}"
					onclick={() => setView(mode as ViewMode)}
					title={viewTooltips[mode as ViewMode]}
				>
					{#if mode === 'wide'}
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line
								x1="8"
								y1="21"
								x2="16"
								y2="21"
							></line><line x1="12" y1="17" x2="12" y2="21"></line></svg
						>
					{:else if mode === 'print'}
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							><path d="M6 9V2h12v7"></path><path
								d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"
							></path><rect x="6" y="14" width="12" height="8"></rect></svg
						>
					{:else}
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line
								x1="12"
								y1="18"
								x2="12.01"
								y2="18"
							></line></svg
						>
					{/if}
				</button>
			{/each}
		</div>
	</div>

	<div class="right-section">
		<button class="btn primary" onclick={onPrint} title="Print, or choose Save as PDF">
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				class="mr-1 h-4 w-4"
			>
				<polyline points="6 9 6 2 18 2 18 9"></polyline>
				<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
				<rect x="6" y="14" width="12" height="8"></rect>
			</svg>
			<span class="btn-text">Print / PDF</span>
		</button>

		<button class="btn" onclick={() => fileInput?.click()} title="Open an invoice from a JSON file">
			Load JSON
		</button>
		<input
			bind:this={fileInput}
			type="file"
			accept=".json,application/json"
			hidden
			aria-label="Invoice JSON file"
			onchange={(e) => {
				const file = e.currentTarget.files?.[0];
				e.currentTarget.value = '';
				if (file) onLoadJSON(file);
			}}
		/>

		<HoverActionButton
			label="HTML"
			downloadLabel=".html"
			onMainClick={() => onOpenPreview('html')}
			onDownloadClick={(e) => {
				e.stopPropagation();
				onDownloadDirect('html');
			}}
		>
			{#snippet icon()}
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="h-4 w-4"
				>
					<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2 2v-4"></path>
					<polyline points="7 10 12 15 17 10"></polyline>
					<line x1="12" y1="15" x2="12" y2="3"></line>
				</svg>
			{/snippet}
		</HoverActionButton>

		<HoverActionButton
			label="JSON"
			downloadLabel=".json"
			onMainClick={() => onOpenPreview('json')}
			onDownloadClick={(e) => {
				e.stopPropagation();
				onDownloadDirect('json');
			}}
		>
			{#snippet icon()}
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="h-4 w-4"
				>
					<path
						d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9"
					></path>
				</svg>
			{/snippet}
		</HoverActionButton>

		<button class="btn icon-btn" onclick={onOpenSettings} title="Settings">
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				class="h-4 w-4"
			>
				<circle cx="12" cy="12" r="3"></circle>
				<path
					d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06A2 2 0 1 1 3.21 17l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H2a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06A2 2 0 1 1 5.04 3.2l.06.06a1.65 1.65 0 0 0 1.82.33h0A1.65 1.65 0 0 0 8.43 2H8.5a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82h0c.2.37.31.79.31 1.22s-.11.85-.31 1.22a1.65 1.65 0 0 0 .33 1.82z"
				></path>
			</svg>
		</button>
	</div>
</header>

<style>
	.header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.75rem 1.5rem;
		background: var(--bg-main, white);
		border-bottom: 1px solid var(--line, #e2e8f0);
		gap: 1rem;
		position: sticky;
		top: 0;
		z-index: 100;
	}

	.left-section,
	.center-section,
	.right-section {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.center-section {
		flex: 1;
		justify-content: center;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		padding: 0.5rem 0.75rem;
		border-radius: 0.375rem;
		border: 1px solid var(--line, #e2e8f0);
		background: var(--bg-main, white);
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-main, #1e293b);
		cursor: pointer;
		transition: all 0.2s;
		white-space: nowrap;
		height: 38px;
	}

	.btn:hover {
		background: var(--bg-2, #f8fafc);
		color: var(--accent);
		border-color: var(--accent);
	}

	.btn.primary {
		background: var(--accent, #111827);
		color: white;
		border: 1px solid var(--accent, #111827);
	}

	.btn.primary:hover {
		background: color-mix(in srgb, var(--accent) 90%, black);
		color: white;
	}

	.btn-label {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text-secondary, #64748b);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		background: var(--bg-2, #f1f5f9);
		border: none;
	}

	.select {
		padding: 0.4rem 0.75rem;
		border-radius: 0.375rem;
		border: 1px solid var(--line, #e2e8f0);
		background: var(--bg-main, white);
		font-size: 0.875rem;
		color: var(--text-main, #1e293b);
		outline: none;
		min-width: 150px;
		height: 38px;
	}

	.select-group {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}

	.active-fs {
		background: var(--accent, #10b981);
		border-color: var(--accent, #10b981);
		color: white;
	}

	/* View Toggle */
	.view-toggle {
		display: flex;
		align-items: center;
		padding: 0.25rem;
		background: var(--bg-2, #f1f5f9);
		border-radius: 999px;
		gap: 0.25rem;
		border: 1px solid var(--line, #e2e8f0);
	}

	.toggle-option {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: none;
		background: transparent;
		color: var(--text-muted, #94a3b8);
		cursor: pointer;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
		position: relative;
	}

	.toggle-option:hover {
		color: var(--text-secondary, #64748b);
		background: var(--bg-main, rgba(255, 255, 255, 0.5));
	}

	.toggle-option.active {
		background: var(--accent, #0f172a);
		color: white;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
		transform: scale(1.1);
	}

	.toggle-option svg {
		width: 16px;
		height: 16px;
	}

	.mr-1 {
		margin-right: 0.25rem;
	}
	.h-4 {
		height: 1rem;
	}
	.w-4 {
		width: 1rem;
	}

	.icon-btn {
		padding: 0.5rem;
		min-width: 38px;
		justify-content: center;
	}

	@media (max-width: 1024px) {
		.btn-text {
			display: none;
		}
	}

	@media (max-width: 768px) {
		.header {
			flex-direction: column;
			align-items: stretch;
			gap: 0.75rem;
			padding: 0.75rem;
		}

		.left-section {
			justify-content: space-between;
			flex-wrap: wrap;
		}

		.center-section {
			order: 3; /* Move view toggle to bottom on mobile or handle differently */
			justify-content: center;
		}

		.right-section {
			justify-content: space-between;
			flex-wrap: wrap;
			gap: 0.5rem;
		}

		.select {
			flex: 1;
			min-width: 0;
		}
	}

	@media print {
		.header {
			display: none;
		}
	}
</style>
