<script lang="ts">
	import {
		getTemplates,
		setTemplates,
		RESERVED,
		setCurrentTemplateId,
		getCurrentTemplateId
	} from '$lib/invoice/storage';
	import { money, totals } from '$lib/invoice/invoice.js';
	import type { HistoryEntry, TemplateMap } from '$lib/invoice/types';
	import { getPendingChanges } from '$lib/invoice/diff';
	import { onMount } from 'svelte';
	import { goto, preloadData } from '$app/navigation';
	import { resolve } from '$app/paths';
	import HistoryRevision from './HistoryRevision.svelte';
	import Popover from './Popover.svelte';
	import PopoverRoot from './PopoverRoot.svelte';
	import { slide } from 'svelte/transition';

	let templates: TemplateMap = $state({});
	let expandedName: string | null = $state(null);
	let selectedVersions: Record<string, string> = $state({}); // map name -> id
	let draggingName: string | null = $state(null);
	let isLoading = $state(true);
	let isLoadingHistory = $state(false);
	let historyError = $state<string | null>(null);
	let isPreviewExpanded = $state(false);
	let currentAppTemplateId = $state('');
	let versionPopoverGroup: string | null = $state(null);

	// Reset preview expansion when expanded group changes
	$effect(() => {
		if (expandedName) {
			isPreviewExpanded = false;
			versionPopoverGroup = null;
		}
	});

	function toggleVersionPopover(name: string, event: Event) {
		event.stopPropagation();
		versionPopoverGroup = versionPopoverGroup === name ? null : name;
	}

	function selectVersion(groupName: string, id: string) {
		selectedVersions[groupName] = id;
		versionPopoverGroup = null;
	}

	// Action to handle conditional rendering based on iframe status
	function inIframe(node: HTMLElement) {
		const isInIframe = window.self !== window.top;
		if (!isInIframe) {
			node.remove();
		}
	}

	function openNewTab() {
		const url = new URL(window.location.href);
		if (expandedName) {
			url.searchParams.set('expanded', expandedName);
		}
		if (Object.keys(selectedVersions).length > 0) {
			url.searchParams.set('versions', JSON.stringify(selectedVersions));
		}
		window.open(url.toString(), '_blank');
	}

	onMount(() => {
		// Restore state from URL if present
		const url = new URL(window.location.href);
		const expanded = url.searchParams.get('expanded');
		if (expanded) expandedName = expanded;

		const versions = url.searchParams.get('versions');
		if (versions) {
			try {
				const parsed = JSON.parse(versions);
				selectedVersions = { ...selectedVersions, ...parsed };
			} catch (e) {
				console.error('Failed to parse versions from URL', e);
			}
		}

		loadTemplates();

		// Listen for messages from parent
		window.addEventListener('message', handleMessage);
		return () => window.removeEventListener('message', handleMessage);
	});

	function handleMessage(event: MessageEvent) {
		if (event.origin !== location.origin) return;
		if (event.data?.type === 'REFRESH_TEMPLATES') {
			loadTemplates();
		}
		if (event.data?.type === 'TEMPLATE_CHANGED') {
			currentAppTemplateId = event.data.id || getCurrentTemplateId();
		}
	}

	function notifyChange() {
		// Notify parent to refresh its template list
		if (window.parent && window.parent !== window) {
			window.parent.postMessage({ type: 'TEMPLATES_UPDATED' }, location.origin);
		}
	}

	async function activateTemplate(id: string) {
		currentAppTemplateId = id;
		if (window.parent && window.parent !== window) {
			window.parent.postMessage({ type: 'SELECT_TEMPLATE', id }, location.origin);
		} else {
			setCurrentTemplateId(id);
		}
		// Preload the invoice route for faster navigation
		await preloadData(resolve('/invoice'));
	}

	async function loadTemplate(id: string) {
		await activateTemplate(id);
		if (!window.parent || window.parent === window) {
			goto(resolve('/invoice'));
		}
	}

	async function loadTemplates() {
		isLoading = true;
		currentAppTemplateId = getCurrentTemplateId();
		try {
			templates = await getTemplates();

			// Ensure reserved templates have no history initially if they are defaults
			Object.values(RESERVED).forEach((id) => {
				if (templates[id] && !templates[id].updatedAt) {
					templates[id].history = [];
				}
			});

			// Initialize selected versions
			groupedTemplates.forEach((group) => {
				if (!selectedVersions[group.name] && group.versions.length > 0) {
					// Prefer active template if in this group
					const activeInGroup = group.versions.find((v) => v.id === currentAppTemplateId);
					selectedVersions[group.name] = activeInGroup ? activeInGroup.id : group.versions[0].id;
				}
			});
		} finally {
			isLoading = false;
		}
	}

	async function save() {
		await setTemplates(templates);
		notifyChange();
	}

	function toggleExpand(name: string) {
		expandedName = expandedName === name ? null : name;
	}

	function rename(id: string) {
		const newName = prompt('Rename template:', templates[id].name);
		if (newName && newName !== templates[id].name) {
			templates[id].name = newName;
			templates[id].updatedAt = Date.now();
			save();
		}
	}

	function deleteTemplate(id: string) {
		if (Object.values(RESERVED).includes(id)) return;
		if (confirm(`Delete "${templates[id].name}"?`)) {
			delete templates[id];
			save();
		}
	}

	function restoreVersion(id: string, version: HistoryEntry) {
		if (confirm('Restore this version? Current state will be moved to history.')) {
			const entry = templates[id];
			if (!entry.history) entry.history = [];

			// Use the sophisticated diff tool
			const changes = getPendingChanges(entry.state, entry.profile, version.state);

			// Determine overall change type based on changes
			let changeType: 'addition' | 'deletion' | 'modification' = 'modification';
			const addedCount = changes.filter((c) => !c.oldValue || c.oldValue === '').length;
			const removedCount = changes.filter((c) => !c.newValue || c.newValue === '').length;

			if (addedCount > 0 && removedCount === 0 && changes.length === addedCount) {
				changeType = 'addition';
			} else if (removedCount > 0 && addedCount === 0 && changes.length === removedCount) {
				changeType = 'deletion';
			}

			// Save current to history
			entry.history.push({
				timestamp: entry.updatedAt || Date.now(),
				state: JSON.parse(JSON.stringify(entry.state)),
				profile: JSON.parse(JSON.stringify(entry.profile)),
				author: entry.profile.name || 'Anonymous',
				changeType,
				linesChanged: changes.length,
				fieldsModified: changes.map((c) => c.field),
				detailedChanges: changes
			});

			// Restore
			entry.state = $state.snapshot(version.state);
			entry.profile = $state.snapshot(version.profile);
			entry.snapshot = $state.snapshot(version.state);
			entry.updatedAt = Date.now();
			save();
		}
	}

	function deleteHistory(id: string) {
		if (
			confirm(
				`Are you sure you want to delete all revision history for "${templates[id].name}"? This cannot be undone.`
			)
		) {
			templates[id].history = [];
			save();
		}
	}

	function canMove(name: string, direction: 'up' | 'down') {
		const groups = groupedTemplates;
		const idx = groups.findIndex((g) => g.name === name);
		if (idx === -1) return false;

		let swapIdx = direction === 'up' ? idx - 1 : idx + 1;

		// Find the next non-locked item
		while (swapIdx >= 0 && swapIdx < groups.length) {
			if (!groups[swapIdx].isLocked) {
				return true; // Found a valid target
			}
			swapIdx = direction === 'up' ? swapIdx - 1 : swapIdx + 1;
		}

		return false;
	}

	function move(name: string, direction: 'up' | 'down') {
		if (!canMove(name, direction)) return;

		const groups = groupedTemplates;
		const idx = groups.findIndex((g) => g.name === name);

		let swapIdx = direction === 'up' ? idx - 1 : idx + 1;

		// Find the next non-locked item
		while (swapIdx >= 0 && swapIdx < groups.length) {
			if (!groups[swapIdx].isLocked) {
				break;
			}
			swapIdx = direction === 'up' ? swapIdx - 1 : swapIdx + 1;
		}

		const targetGroup = groups[idx];
		const swapGroup = groups[swapIdx];

		// Swap order values for ALL templates in both groups
		const currentOrder = targetGroup.order;
		const swapOrder = swapGroup.order;

		// Update all items in target group to swapOrder
		targetGroup.versions.forEach((v) => {
			templates[v.id].order = swapOrder;
		});

		// Update all items in swap group to currentOrder
		swapGroup.versions.forEach((v) => {
			templates[v.id].order = currentOrder;
		});

		save();
	}

	function toggleLock(name: string) {
		const group = groupedTemplates.find((g) => g.name === name);
		if (!group) return;

		const newLockState = !group.isLocked;

		// Update all versions in the group to match the new lock state
		group.versions.forEach((v) => {
			if (templates[v.id]) {
				templates[v.id].locked = newLockState;
			}
		});

		save();
	}

	function onDragStart(e: DragEvent, name: string) {
		const group = groupedTemplates.find((g) => g.name === name);
		if (!group || group.isLocked) {
			e.preventDefault();
			return;
		}

		draggingName = name;
		if (e.dataTransfer) {
			e.dataTransfer.effectAllowed = 'move';
			e.dataTransfer.dropEffect = 'move';

			// Create drag image
			const dragImage = document.createElement('div');
			dragImage.className = 'drag-image';
			dragImage.textContent = name;
			document.body.appendChild(dragImage);
			e.dataTransfer.setDragImage(dragImage, 0, 0);

			// Cleanup after a short delay
			setTimeout(() => {
				document.body.removeChild(dragImage);
			}, 0);
		}
	}

	function onDragEnd() {
		draggingName = null;
		dropTargetIndex = null;
	}

	let dropTargetIndex: number | null = $state(null);

	function onDragOver(e: DragEvent, index: number) {
		e.preventDefault(); // Necessary to allow dropping
		if (!draggingName) return;

		const targetGroup = groupedTemplates[index];

		// If dragging over a locked item, show "no-drop" cursor
		// But if we are reordering, we might drag *past* a locked item.
		// The requirement is: "up and down arrow should not move it inbetween locked rows but around them"
		// For drag and drop, standard behavior is usually insertion point.
		// If we drop ON a locked item, we probably want to insert before or after it, depending on where we came from?
		// Or maybe we treat locked items as immovable obstacles that we can only place *around*?
		// If the user says "cursor make sure we're not showing the cannot do icon unless its over a locked item",
		// it implies we CANNOT drop ON a locked item.
		// So if `targetGroup.isLocked`, we show no-drop.

		if (targetGroup.isLocked) {
			if (e.dataTransfer) {
				e.dataTransfer.dropEffect = 'none';
			}
			dropTargetIndex = null;
			return;
		}

		if (e.dataTransfer) {
			e.dataTransfer.dropEffect = 'move';
		}

		dropTargetIndex = index;
	}

	function onDrop(e: DragEvent, targetName: string) {
		e.preventDefault();
		dropTargetIndex = null;

		if (!draggingName || draggingName === targetName) return;

		const groups = groupedTemplates;
		const fromIdx = groups.findIndex((g) => g.name === draggingName);
		const toIdx = groups.findIndex((g) => g.name === targetName);

		if (fromIdx === -1 || toIdx === -1) return;

		const targetGroup = groups[toIdx];
		if (targetGroup.isLocked) return; // Cannot drop onto/around a locked item if that's the rule

		// Reorder logic: insert dragging item before or after target
		// For simplicity, we'll just swap orders if adjacent, or re-index everything if far

		const newGroups = [...groups];
		const [moved] = newGroups.splice(fromIdx, 1);
		newGroups.splice(toIdx, 0, moved);

		// Re-assign order to everything based on new array position
		newGroups.forEach((group, idx) => {
			group.versions.forEach((v) => {
				templates[v.id].order = idx;
			});
		});

		save();
		draggingName = null;
	}

	let groupedTemplates = $derived.by(() => {
		const groups: Record<
			string,
			{
				name: string;
				order: number;
				isLocked: boolean;
				versions: { id: string; updatedAt: number; isReserved: boolean }[];
			}
		> = {};

		Object.entries(templates).forEach(([id, t]) => {
			if (!groups[t.name]) {
				groups[t.name] = {
					name: t.name,
					order: t.order ?? Number.MAX_SAFE_INTEGER,
					isLocked: t.locked ?? false,
					versions: []
				};
			}
			// Update group order if we find a smaller (higher priority) order in the group
			// actually we should probably take the min order found
			if ((t.order ?? Number.MAX_SAFE_INTEGER) < groups[t.name].order) {
				groups[t.name].order = t.order!;
			}

			// If any version is locked, consider the group locked (or just take the first one found)
			if (t.locked) groups[t.name].isLocked = true;

			groups[t.name].versions.push({
				id,
				updatedAt: t.updatedAt || 0,
				isReserved: Object.values(RESERVED).includes(id)
			});
		});

		// Sort versions within groups (newest first)
		Object.values(groups).forEach((g) => {
			g.versions.sort((a, b) => b.updatedAt - a.updatedAt);
		});

		// Convert to array and sort groups by order
		return Object.values(groups).sort((a, b) => {
			if (a.order !== b.order) return a.order - b.order;
			// If orders equal, sort by latest update in group
			const latestA = a.versions[0]?.updatedAt || 0;
			const latestB = b.versions[0]?.updatedAt || 0;
			return latestB - latestA;
		});
	});
</script>

<div class="manage-page">
	<div class="page-header" use:inIframe>
		<h1 class="page-title">Templates</h1>
		<button class="icon-btn popout-btn" onclick={openNewTab} title="Open in New Tab">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
				<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
				<polyline points="15 3 21 3 21 9" />
				<line x1="10" y1="14" x2="21" y2="3" />
			</svg>
		</button>
	</div>

	<div class="template-list">
		{#if isLoading}
			{#each [1, 2, 3] as n (n)}
				<div class="skeleton-row">
					<div class="skeleton-drag"></div>
					<div class="skeleton-content">
						<div class="skeleton-title"></div>
						<div class="skeleton-meta"></div>
					</div>
					<div class="skeleton-actions"></div>
				</div>
			{/each}
		{:else}
			{#each groupedTemplates as group, idx (group.name)}
				{@const activeId = selectedVersions[group.name] || group.versions[0].id}
				{@const activeTpl = templates[activeId]}

				<div
					class="template-wrapper"
					ondragover={(e) => onDragOver(e, idx)}
					ondrop={(e) => onDrop(e, group.name)}
					role="listitem"
				>
					{#if dropTargetIndex === idx && draggingName !== group.name}
						<div class="drop-placeholder"></div>
					{/if}

					<div
						class="template-item {expandedName === group.name ? 'expanded' : ''} {draggingName ===
						group.name
							? 'dragging'
							: ''} {group.isLocked ? 'locked' : ''}"
						draggable={!group.isLocked}
						ondragstart={(e) => onDragStart(e, group.name)}
						ondragend={onDragEnd}
					>
						<div class="item-row">
							{#if !group.isLocked}
								<div class="drag-handle" title="Drag to reorder">
									<svg
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										class="h-4 w-4 text-gray-400"><path d="M8 6h8M8 12h8M8 18h8" /></svg
									>
								</div>

								<div class="move-actions">
									{#if canMove(group.name, 'up')}
										<button
											class="icon-btn move-btn"
											onclick={(e) => {
												e.stopPropagation();
												move(group.name, 'up');
											}}
											title="Move Up"
										>
											<svg
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												stroke-width="2"
												class="h-4 w-4"
											>
												<path d="M18 15l-6-6-6 6" />
											</svg>
										</button>
									{/if}
									{#if canMove(group.name, 'down')}
										<button
											class="icon-btn move-btn"
											onclick={(e) => {
												e.stopPropagation();
												move(group.name, 'down');
											}}
											title="Move Down"
										>
											<svg
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												stroke-width="2"
												class="h-4 w-4"
											>
												<path d="M6 9l6 6 6-6" />
											</svg>
										</button>
									{/if}
								</div>
							{:else}
								<div class="lock-indicator" title="Template is locked">
									<svg
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										class="h-4 w-4 text-gray-400"
									>
										<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
										<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
									</svg>
								</div>
							{/if}

							<button class="item-header" onclick={() => toggleExpand(group.name)}>
								<div class="header-main">
									<span class="name">{group.name}</span>
									{#if group.versions.length > 1}
										<div
											class="version-chip-container"
											role="presentation"
											onclick={(e) => e.stopPropagation()}
										>
											<Popover
												open={versionPopoverGroup === group.name}
												onClose={() => (versionPopoverGroup = null)}
												placement="bottom-start"
												offset={4}
											>
												{#snippet trigger()}
													<button
														class="version-chip {activeId !== group.versions[0].id
															? 'selected'
															: ''}"
														onclick={(e) => toggleVersionPopover(group.name, e)}
														title="Click to select version"
													>
														<span class="chip-text">{group.versions.length} versions</span>
														<span
															class="status-dot {activeId === currentAppTemplateId
																? 'green'
																: 'red'}"
															title={activeId === currentAppTemplateId
																? 'Active Version'
																: 'Inactive (Previewing)'}
														></span>
													</button>
												{/snippet}

												<div class="version-popover-content">
													{#each group.versions as v (v.id)}
														<button
															class="popover-item {v.id === activeId ? 'active' : ''}"
															onclick={() => selectVersion(group.name, v.id)}
														>
															<div class="popover-item-content">
																<span class="version-date"
																	>{new Date(v.updatedAt).toLocaleString()}</span
																>
																{#if v.id === currentAppTemplateId}
																	<span class="current-badge">Active</span>
																{/if}
															</div>
														</button>
													{/each}
												</div>
											</Popover>
										</div>
									{/if}
									{#if Object.values(RESERVED).includes(activeId)}
										<span class="reserved-badge">System</span>
									{/if}
								</div>
								<div class="header-meta">
									<span class="date"
										>{activeTpl.updatedAt
											? new Date(activeTpl.updatedAt).toLocaleDateString()
											: 'Default'}</span
									>
									<svg
										class="chevron"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg
									>
								</div>
							</button>

							<div class="quick-actions">
								<button
									class="icon-btn lock-btn"
									onclick={(e) => {
										e.stopPropagation();
										toggleLock(group.name);
									}}
									title={group.isLocked ? 'Unlock template' : 'Lock template'}
								>
									{#if group.isLocked}
										<svg
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											class="h-4 w-4"
										>
											<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
											<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
										</svg>
									{:else}
										<svg
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											class="h-4 w-4"
										>
											<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
											<path d="M7 11V7a5 5 0 0 1 9.9-1"></path>
										</svg>
									{/if}
								</button>

								<button
									class="icon-btn select-btn"
									title="Load this template"
									onclick={(e) => {
										e.stopPropagation();
										loadTemplate(activeId);
									}}
								>
									<svg
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										class="h-4 w-4"><path d="M5 12h14M12 5l7 7-7 7" /></svg
									>
								</button>
							</div>
						</div>

						{#if expandedName === group.name}
							<div class="item-details" transition:slide={{ duration: 200 }}>
								{#if group.versions.length > 1 && selectedVersions[group.name] && activeTpl}
									<div class="version-preview-container">
										<div
											class="json-preview {isPreviewExpanded ? 'expanded' : ''}"
											onclick={() => (isPreviewExpanded = !isPreviewExpanded)}
											role="button"
											tabindex="0"
											onkeydown={(e) =>
												e.key === 'Enter' && (isPreviewExpanded = !isPreviewExpanded)}
											title="Click to expand/collapse JSON"
										>
											<pre>{JSON.stringify(activeTpl.state, null, 2)}</pre>
											{#if !isPreviewExpanded}
												<div class="fade-overlay"></div>
											{/if}
											<div class="preview-hint">
												{isPreviewExpanded ? 'Click to collapse' : 'Click to expand JSON'}
											</div>
										</div>

										{#if activeId !== currentAppTemplateId}
											<div class="activation-bar">
												<button
													class="btn primary activate-btn"
													onclick={() => activateTemplate(activeId)}
												>
													Activate This Version
												</button>
											</div>
										{/if}
									</div>
								{/if}

								<div class="actions">
									<button class="btn" onclick={() => rename(activeId)}>Rename</button>
									{#if !Object.values(RESERVED).includes(activeId)}
										<button class="btn danger" onclick={() => deleteTemplate(activeId)}
											>Delete</button
										>
									{/if}
									{#if activeTpl.history && activeTpl.history.length > 0}
										<button class="btn danger" onclick={() => deleteHistory(activeId)}
											>Clear History</button
										>
									{/if}
								</div>

								<div class="stats">
									<div class="stat">
										<span>Items:</span>
										<span>{activeTpl.state.items.length}</span>
									</div>
									<div class="stat">
										<span>Total:</span>
										<span>
											{money(totals(activeTpl.state).due, activeTpl.state.currency)}
										</span>
									</div>
								</div>

								{#if activeTpl.history && activeTpl.history.length > 0}
									<div class="history-section">
										<HistoryRevision
											history={activeTpl.history}
											onRestore={(entry) => restoreVersion(activeId, entry)}
											isLoading={isLoadingHistory}
											error={historyError}
										/>
									</div>
								{/if}
							</div>
						{/if}
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

<PopoverRoot />

<style>
	:global(body) {
		margin: 0;
		padding: 0;
	}

	.manage-page {
		padding: 1.5rem;
		width: 100%;
		max-width: none;
		margin: 0;
		min-height: 100vh;
		box-sizing: border-box;
		background: var(--bg-2, #f8fafc);
		color: var(--text-main, #1e293b);
	}

	.page-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 1.5rem;
		padding: 0 0.5rem;
	}

	.page-title {
		font-size: 1.5rem;
		font-weight: 600;
		color: var(--text-main, #1e293b);
		margin: 0;
	}

	.popout-btn {
		color: var(--text-secondary, #64748b);
		padding: 0.5rem;
		border-radius: 0.375rem;
		transition: all 0.2s ease;
	}

	.popout-btn:hover {
		background: var(--line, #e2e8f0);
		color: var(--text-main, #1e293b);
	}

	.template-list {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.template-wrapper {
		position: relative;
	}

	.drop-placeholder {
		height: 60px;
		background: color-mix(in srgb, var(--accent, #3b82f6) 5%, transparent);
		border: 2px dashed var(--accent, #3b82f6);
		border-radius: 0.5rem;
		margin-bottom: 1rem;
		animation: fade-in 0.2s ease;
		box-shadow: inset 0 2px 4px 0 rgba(0, 0, 0, 0.06);
	}

	@keyframes fade-in {
		from {
			opacity: 0;
			height: 0;
			margin: 0;
		}
		to {
			opacity: 1;
			height: 60px;
			margin-bottom: 1rem;
		}
	}

	.template-item {
		background: var(--bg-main, white);
		border-radius: 0.5rem;
		box-shadow:
			0 1px 3px 0 rgba(0, 0, 0, 0.1),
			0 1px 2px -1px rgba(0, 0, 0, 0.1);
		overflow: hidden;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
		border: 1px solid var(--line, transparent);
	}

	.template-item.locked {
		border-color: var(--line, #e2e8f0);
		background: var(--bg-2, #f8fafc);
	}

	.template-item.locked:hover {
		box-shadow: none;
		transform: none;
	}

	.template-item:hover {
		box-shadow:
			0 4px 6px -1px rgba(0, 0, 0, 0.1),
			0 2px 4px -1px rgba(0, 0, 0, 0.06);
		transform: translateY(-1px);
	}

	.template-item.dragging {
		opacity: 0.4;
		border: 2px dashed var(--accent, #3b82f6);
		box-shadow: none;
		background: var(--bg-2, #f8fafc);
		transform: scale(0.98);
	}

	.item-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding-right: 1rem;
		min-height: 3.5rem;
	}

	.drag-handle {
		padding: 1rem 0.75rem;
		cursor: grab;
		color: var(--line, #cbd5e1);
		display: flex;
		align-items: center;
		transition: color 0.2s;
	}

	.lock-indicator {
		padding: 1rem 0.75rem;
		color: var(--line, #cbd5e1);
		display: flex;
		align-items: center;
		cursor: not-allowed;
	}

	.template-item:hover .drag-handle {
		color: var(--text-muted, #94a3b8);
	}

	.drag-handle:active {
		cursor: grabbing;
	}

	.item-header {
		flex: 1;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.75rem 0;
		background: none;
		border: none;
		cursor: pointer;
		text-align: left;
	}

	.header-main {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.name {
		font-size: 1rem;
		font-weight: 600;
		color: var(--text-main, #1e293b);
	}

	.template-item.locked .name {
		color: var(--text-secondary, #64748b);
	}

	/* Version Chip & Popover */
	.version-chip-container {
		position: relative;
		display: inline-block;
	}

	.version-chip {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		background: var(--bg-2, #f1f5f9);
		color: var(--text-secondary, #64748b);
		padding: 0.25rem 0.75rem;
		border-radius: 9999px;
		font-size: 0.75rem;
		font-weight: 500;
		border: 1px solid transparent;
		cursor: pointer;
		transition: all 0.2s;
	}

	.version-chip:hover {
		background: var(--line, #e2e8f0);
		color: var(--text-main, #334155);
	}

	.version-chip.selected {
		background: color-mix(in srgb, var(--accent) 15%, transparent);
		color: var(--accent);
		border-color: color-mix(in srgb, var(--accent) 30%, transparent);
	}

	.status-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		display: inline-block;
	}

	.status-dot.green {
		background-color: #10b981;
		box-shadow: 0 0 0 2px #d1fae5;
	}

	.status-dot.red {
		background-color: #ef4444;
		box-shadow: 0 0 0 2px #fee2e2;
	}

	.version-popover-content {
		/* Removed absolute positioning since PopoverRoot handles it */
		/* background, border, shadow are handled by PopoverRoot content style if desired,
		   but PopoverRoot style is generic. We might want to customize or let PopoverRoot be the container.
		   PopoverRoot has styles for .popover-root-content which provides bg, border, shadow.
		   So we just need width/height management here. */
		width: 280px;
		max-height: 300px;
		overflow-y: auto;
	}

	/* Keeping animation for inner content if desired, but PopoverRoot has fly/fade. */
	/* We can remove the old version-popover class entirely */

	.popover-item {
		width: 100%;
		text-align: left;
		padding: 0.75rem 1rem;
		background: none;
		border: none;
		border-bottom: 1px solid var(--line, #f1f5f9);
		cursor: pointer;
		transition: background 0.15s;
		font-size: 0.875rem;
		color: var(--text-main, #334155);
	}

	.popover-item:last-child {
		border-bottom: none;
	}

	.popover-item:hover {
		background: var(--bg-2, #f8fafc);
	}

	.popover-item.active {
		background: color-mix(in srgb, var(--accent) 10%, transparent);
		color: var(--accent);
	}

	.popover-item-content {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.current-badge {
		font-size: 0.65rem;
		background: #d1fae5;
		color: #065f46;
		padding: 0.125rem 0.375rem;
		border-radius: 0.25rem;
		font-weight: 600;
	}

	/* Updated Version Preview */
	.version-preview-container {
		margin-top: 1rem;
		border: 1px solid var(--line, #e2e8f0);
		border-radius: 0.375rem;
		background: var(--bg-2, #f8fafc);
		overflow: hidden;
	}

	.json-preview {
		position: relative;
		max-height: 120px;
		overflow: hidden;
		background: #1e293b; /* Keep dark for code */
		color: #e2e8f0;
		padding: 1rem;
		font-family: 'Menlo', 'Monaco', 'Courier New', monospace;
		font-size: 0.75rem;
		transition: all 0.3s ease;
		cursor: pointer;
	}

	.json-preview:hover {
		background: #0f172a;
	}

	.json-preview.expanded {
		max-height: 500px;
		overflow-y: auto;
	}

	.preview-hint {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		font-size: 0.65rem;
		color: #94a3b8;
		background: rgba(15, 23, 42, 0.8);
		padding: 0.125rem 0.375rem;
		border-radius: 0.25rem;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.2s;
	}

	.json-preview:hover .preview-hint {
		opacity: 1;
	}

	.activation-bar {
		padding: 0.75rem;
		background: var(--bg-main, white);
		border-top: 1px solid var(--line, #e2e8f0);
		display: flex;
		justify-content: flex-end;
	}

	/* Existing Styles... */
	.reserved-badge {
		font-size: 0.65rem;
		background: var(--bg-2, #f8fafc);
		border: 1px solid var(--line, #e2e8f0);
		color: var(--text-secondary, #64748b);
		padding: 0.125rem 0.375rem;
		border-radius: 0.25rem;
		text-transform: uppercase;
		font-weight: 600;
		letter-spacing: 0.025em;
	}

	.header-meta {
		display: flex;
		align-items: center;
		gap: 1.5rem;
	}

	.date {
		font-size: 0.875rem;
		color: #94a3b8;
		display: none;
	}

	@media (min-width: 600px) {
		.date {
			display: block;
		}
	}

	.chevron {
		width: 1.25rem;
		height: 1.25rem;
		color: #94a3b8;
		transition: transform 0.2s;
	}

	.expanded .chevron {
		transform: rotate(180deg);
	}

	.item-details {
		padding: 0 1.5rem 1.5rem;
		background: var(--bg-main, #ffffff);
		border-top: 1px solid var(--line, #f1f5f9);
		margin-top: -1px; /* Align with border */
	}

	.actions {
		display: flex;
		gap: 0.75rem;
		margin-top: 1.5rem;
		padding-top: 1.5rem;
		border-top: 1px solid var(--line, #f1f5f9);
	}

	.quick-actions {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}

	.move-actions {
		display: flex;
		flex-direction: column;
		gap: 2px;
		opacity: 0;
		transform: translateX(10px);
		transition: all 0.2s;
	}

	.move-btn {
		padding: 2px;
		width: 1.75rem;
		height: 1.25rem;
	}

	.move-btn svg {
		width: 14px;
		height: 14px;
	}

	.template-item:hover .move-actions,
	.template-item:focus-within .move-actions {
		opacity: 1;
		transform: translateX(0);
	}

	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem;
		border: none;
		background: transparent;
		color: var(--text-secondary, #94a3b8);
		cursor: pointer;
		border-radius: 0.375rem;
		transition: all 0.2s;
	}

	.icon-btn:hover:not(:disabled) {
		background: var(--bg-2, #f1f5f9);
		color: var(--text-main, #1e293b);
	}

	.icon-btn:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}

	.lock-btn {
		opacity: 0;
		transform: translateX(10px);
	}

	.template-item:hover .lock-btn,
	.template-item.locked .lock-btn {
		opacity: 1;
		transform: translateX(0);
	}

	.select-btn {
		color: #3b82f6;
		opacity: 0;
		transform: translateX(-10px);
	}

	.template-item:hover .select-btn {
		opacity: 1;
		transform: translateX(0);
	}

	.select-btn:hover {
		background: #eff6ff;
		color: #2563eb;
	}

	.btn {
		padding: 0.5rem 1rem;
		border-radius: 0.375rem;
		border: 1px solid var(--line, #e2e8f0);
		background: var(--bg-main, white);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		color: var(--text-secondary, #475569);
		transition: all 0.2s;
	}

	.btn:hover {
		background: var(--bg-2, #f8fafc);
		border-color: var(--line, #cbd5e1);
		color: var(--text-main, #1e293b);
	}

	.btn.danger {
		color: #dc2626;
		border-color: #fecaca;
	}

	.btn.danger:hover {
		background: #fef2f2;
		border-color: #fca5a5;
		color: #b91c1c;
	}

	/* Custom drag image style */
	:global(.drag-image) {
		position: absolute;
		top: -1000px;
		background: var(--bg-main, white);
		padding: 1rem;
		border-radius: 0.5rem;
		box-shadow:
			0 20px 25px -5px rgba(0, 0, 0, 0.1),
			0 10px 10px -5px rgba(0, 0, 0, 0.04);
		border: 1px solid var(--accent, #3b82f6);
		font-weight: 600;
		color: var(--text-main, #1e293b);
		width: 300px;
		pointer-events: none;
		z-index: 9999;
		opacity: 0.95;
		transform: scale(1.02);
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 1.5rem;
		margin-top: 1.5rem;
		padding: 1rem;
		background: var(--bg-2, #f8fafc);
		border-radius: 0.375rem;
	}

	.stat span:first-child {
		display: block;
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--text-secondary, #94a3b8);
		margin-bottom: 0.25rem;
	}

	.stat span {
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--text-main, #334155);
	}

	.history-section {
		margin-top: 2rem;
		padding-top: 2rem;
		border-top: 1px solid var(--line, #e2e8f0);
	}

	.w-4 {
		width: 1rem;
	}
	.h-4 {
		height: 1rem;
	}
	.w-5 {
		width: 1.25rem;
	}
	.h-5 {
		height: 1.25rem;
	}
	.text-gray-400 {
		color: var(--text-secondary, #94a3b8);
	}

	/* Skeleton Loading */
	.skeleton-row {
		display: flex;
		align-items: center;
		padding: 0.75rem;
		background: var(--bg-main, white);
		border-radius: 0.5rem;
		box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
		height: 3.5rem;
		gap: 1rem;
		animation: pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite;
		border: 1px solid var(--line, transparent);
	}

	.skeleton-drag {
		width: 1rem;
		height: 1rem;
		background: var(--bg-2, #f1f5f9);
		border-radius: 0.25rem;
	}

	.skeleton-content {
		flex: 1;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.skeleton-title {
		width: 150px;
		height: 1rem;
		background: var(--bg-2, #f1f5f9);
		border-radius: 0.25rem;
	}

	.skeleton-meta {
		width: 80px;
		height: 0.875rem;
		background: var(--bg-2, #f1f5f9);
		border-radius: 0.25rem;
	}

	.skeleton-actions {
		width: 60px;
		height: 1.5rem;
		background: var(--bg-2, #f1f5f9);
		border-radius: 0.375rem;
	}

	@keyframes pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.5;
		}
	}

	/* Version Preview */
	.version-preview-container {
		margin-top: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.375rem;
		background: #f8fafc;
		overflow: hidden;
	}

	.json-preview {
		position: relative;
		max-height: 120px;
		overflow: hidden;
		background: #1e293b;
		color: #e2e8f0;
		padding: 1rem;
		font-family: 'Menlo', 'Monaco', 'Courier New', monospace;
		font-size: 0.75rem;
		transition: max-height 0.3s ease;
	}

	.json-preview.expanded {
		max-height: 500px;
		overflow-y: auto;
	}

	.json-preview pre {
		margin: 0;
		white-space: pre-wrap;
		word-break: break-all;
	}

	.fade-overlay {
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		height: 60px;
		background: linear-gradient(to bottom, transparent, #1e293b);
		pointer-events: none;
	}

	.activate-btn {
		width: 100%;
		border-radius: 0;
		border: none;
		border-top: 1px solid #e2e8f0;
		padding: 0.75rem;
		background: #3b82f6;
		color: white;
		font-weight: 600;
	}

	.activate-btn:hover {
		background: #2563eb;
	}
</style>
