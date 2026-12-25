<script lang="ts">
	import { money, totals } from '$lib/invoice/invoice.js';
	import { inDateRange } from '$lib/invoice/dates';
	import type { HistoryEntry } from '$lib/invoice/types';
	import { getPendingChanges, type ChangeItem } from '$lib/invoice/diff';
	import { SvelteSet } from 'svelte/reactivity';
	import { slide } from 'svelte/transition';

	interface Props {
		history: HistoryEntry[];
		onRestore: (entry: HistoryEntry) => void;
		class?: string;
		isLoading?: boolean;
		error?: string | null;
	}

	let {
		history = [],
		onRestore,
		class: className = '',
		isLoading = false,
		error = null
	}: Props = $props();

	// State management
	let expandedEntries = new SvelteSet<number>();
	let showFilters = $state(false);
	let filterDateRange = $state<{ start: string; end: string }>({
		start: '',
		end: ''
	});
	let filterAuthor = $state<string>('');
	let filterChangeType = $state<string>('all');
	let sortBy = $state<'date' | 'author' | 'changeType'>('date');
	let sortOrder = $state<'asc' | 'desc'>('desc');

	// Pagination state
	let currentPage = $state(1);
	let itemsPerPage = $state(10);

	// Derived state for filtered and sorted history
	let enrichedHistory = $derived.by(() => {
		// Sort by timestamp descending to find previous versions easily
		// Actually, the raw history is likely push-order (ascending).
		// Let's copy and sort ascending to process chronologically
		const sorted = [...history].sort((a, b) => a.timestamp - b.timestamp);

		return sorted.map((entry, index) => {
			// If we already have the data, return it
			if (entry.changeType && entry.linesChanged !== undefined && entry.detailedChanges) {
				return entry;
			}

			// Otherwise, calculate it
			const previousEntry = index > 0 ? sorted[index - 1] : null;
			const previousState = previousEntry ? previousEntry.state : null;
			// For the first entry, we can treat it as all additions relative to empty,
			// or just accept what's there.
			// getPendingChanges handles null snapshot by treating everything as new?
			// Let's check getPendingChanges implementation or assume standard behavior.
			// Actually getPendingChanges expects objects.

			let detailed: ChangeItem[] = [];

			if (previousState) {
				detailed = getPendingChanges(entry.state, entry.profile, previousState);
			} else {
				// Initial entry - everything is new?
				// For now, let's just assume no diff if no previous state,
				// or maybe we don't want to show 100 additions for the first import.
				// But user asked for "Unknown" fix.
			}

			// Determine change type
			let changeType: 'addition' | 'deletion' | 'modification' = 'modification';

			if (detailed.length > 0) {
				const addedCount = detailed.filter((c) => !c.oldValue || c.oldValue === '').length;
				const removedCount = detailed.filter((c) => !c.newValue || c.newValue === '').length;

				if (addedCount > 0 && removedCount === 0 && detailed.length === addedCount) {
					changeType = 'addition';
				} else if (removedCount > 0 && addedCount === 0 && detailed.length === removedCount) {
					changeType = 'deletion';
				}
			} else {
				// If no detailed changes but we have fieldsModified (legacy), guess?
				// Or if it's the first entry, maybe call it 'addition' (creation)
				if (index === 0) changeType = 'addition';
			}

			// Override if the entry had some data but not all
			return {
				...entry,
				changeType: entry.changeType || changeType,
				linesChanged: entry.linesChanged ?? detailed.length,
				fieldsModified: entry.fieldsModified || detailed.map((c) => c.field),
				detailedChanges: entry.detailedChanges || detailed
			};
		});
	});

	let filteredHistory = $derived.by(() => {
		let filtered = [...enrichedHistory];

		// Filter by date range
		if (filterDateRange.start || filterDateRange.end) {
			filtered = filtered.filter((entry) =>
				inDateRange(entry.timestamp, filterDateRange.start, filterDateRange.end)
			);
		}

		// Filter by author
		if (filterAuthor) {
			filtered = filtered.filter((entry) =>
				entry.author?.toLowerCase().includes(filterAuthor.toLowerCase())
			);
		}

		// Filter by change type
		if (filterChangeType !== 'all') {
			filtered = filtered.filter((entry) => entry.changeType === filterChangeType);
		}

		// Sort
		filtered.sort((a, b) => {
			let comparison = 0;
			switch (sortBy) {
				case 'date':
					comparison = a.timestamp - b.timestamp;
					break;
				case 'author':
					comparison = (a.author || '').localeCompare(b.author || '');
					break;
				case 'changeType':
					comparison = (a.changeType || '').localeCompare(b.changeType || '');
					break;
			}
			return sortOrder === 'asc' ? comparison : -comparison;
		});

		return filtered;
	});

	// Derived state for pagination
	let totalPages = $derived(Math.ceil(filteredHistory.length / itemsPerPage));
	let paginatedHistory = $derived(
		filteredHistory.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
	);

	// Reset page when filters change
	$effect(() => {
		// Use the derived value to trigger reset, but don't cause infinite loop
		// We just want to reset to page 1 if the filtered list changes significantly
		// For now, we'll just let the user navigate manually or reset if page > totalPages
		if (currentPage > totalPages && totalPages > 0) {
			currentPage = 1;
		}
	});

	// Statistics
	let statistics = $derived.by(() => {
		const totalRevisions = enrichedHistory.length;
		const additions = enrichedHistory.reduce(
			(sum, h) => sum + (h.changeType === 'addition' ? 1 : 0),
			0
		);
		const deletions = enrichedHistory.reduce(
			(sum, h) => sum + (h.changeType === 'deletion' ? 1 : 0),
			0
		);
		const modifications = enrichedHistory.reduce(
			(sum, h) => sum + (h.changeType === 'modification' ? 1 : 0),
			0
		);

		// Also calculate total lines changed across all revisions
		const totalLinesChanged = enrichedHistory.reduce((sum, h) => sum + (h.linesChanged || 0), 0);
		const uniqueAuthors = new Set(enrichedHistory.map((h) => h.author).filter(Boolean)).size;

		return {
			totalRevisions,
			additions,
			deletions,
			modifications,
			totalLinesChanged,
			uniqueAuthors
		};
	});

	function toggleExpanded(index: number) {
		if (!expandedEntries.delete(index)) expandedEntries.add(index);
	}

	function expandAll() {
		filteredHistory.forEach((_, i) => expandedEntries.add(i));
	}

	function collapseAll() {
		expandedEntries.clear();
	}

	function clearFilters() {
		filterDateRange = { start: '', end: '' };
		filterAuthor = '';
		filterChangeType = 'all';
		currentPage = 1;
	}

	function goToPage(page: number) {
		if (page >= 1 && page <= totalPages) {
			currentPage = page;
			collapseAll(); // Collapse entries when changing pages for cleaner UI
		}
	}

	function getChangeTypeColor(changeType?: string): string {
		switch (changeType) {
			case 'addition':
				return 'var(--color-addition, #22c55e)';
			case 'deletion':
				return 'var(--color-deletion, #ef4444)';
			case 'modification':
				return 'var(--color-modification, #f59e0b)';
			default:
				return 'var(--color-default, #6b7280)';
		}
	}

	function getChangeTypeIcon(changeType?: string): string {
		switch (changeType) {
			case 'addition':
				return 'M12 4v16m8-8H4';
			case 'deletion':
				return 'M20 12H4';
			case 'modification':
				return 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z';
			default:
				return 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z';
		}
	}

	function calculateEntryDiff(entry: HistoryEntry, index: number) {
		// Use the already calculated detailed changes if available
		if (entry.detailedChanges && entry.detailedChanges.length > 0) {
			return {
				added: entry.detailedChanges
					.filter((c) => !c.oldValue || c.oldValue === '')
					.map((c) => c.field),
				removed: entry.detailedChanges
					.filter((c) => !c.newValue || c.newValue === '')
					.map((c) => c.field),
				modified: entry.detailedChanges.filter((c) => c.oldValue && c.newValue).map((c) => c.field),
				detailed: entry.detailedChanges
			};
		}

		// Fallback for legacy entries without detailedChanges
		// This should theoretically not be hit often as we enrich history
		const previousEntry = filteredHistory[index + 1];
		const previousState = previousEntry ? previousEntry.state : null;
		const previousProfile = previousEntry ? previousEntry.profile : null;

		if (!previousState || !previousProfile) {
			return {
				added: entry.fieldsModified || [],
				removed: [],
				modified: [],
				detailed: []
			};
		}

		const detailed = getPendingChanges(entry.state, entry.profile, previousState);

		const added: string[] = [];
		const removed: string[] = [];
		const modified: string[] = [];

		detailed.forEach((change) => {
			if (change.oldValue === undefined || change.oldValue === null || change.oldValue === '') {
				added.push(change.field);
			} else if (
				change.newValue === undefined ||
				change.newValue === null ||
				change.newValue === ''
			) {
				removed.push(change.field);
			} else {
				modified.push(change.field);
			}
		});

		return { added, removed, modified, detailed };
	}

	function formatTimestamp(timestamp: number): string {
		const date = new Date(timestamp);
		const now = new Date();
		const diffMs = now.getTime() - date.getTime();
		const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

		if (diffDays === 0) {
			return `Today at ${date.toLocaleTimeString()}`;
		} else if (diffDays === 1) {
			return `Yesterday at ${date.toLocaleTimeString()}`;
		} else if (diffDays < 7) {
			return `${diffDays} days ago`;
		} else {
			return date.toLocaleDateString();
		}
	}

	function handleKeydown(event: KeyboardEvent, index: number) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			toggleExpanded(index);
		}
	}

	// Accessibility: announce changes to screen readers
	let announcements = $state<string[]>([]);

	$effect(() => {
		if (filteredHistory.length !== history.length) {
			const message = `Filtered to show ${filteredHistory.length} of ${history.length} revisions`;
			announcements = [...announcements, message];
			setTimeout(() => {
				announcements = announcements.filter((m) => m !== message);
			}, 3000);
		}
	});
</script>

<div class="history-revision {className}" role="region" aria-label="Template History Revisions">
	<!-- Screen reader announcements -->
	<div class="sr-only" aria-live="polite" aria-atomic="true">
		{#each announcements as announcement, i (i)}
			{announcement}
		{/each}
	</div>

	<!-- Header with statistics and controls -->
	<div class="history-header">
		<div class="header-title">
			<h2>Revision History</h2>
			<span class="revision-count">{statistics.totalRevisions} revisions</span>
		</div>

		<div class="header-controls">
			<button
				class="btn btn-secondary"
				onclick={expandAll}
				aria-label="Expand all revision details"
			>
				Expand All
			</button>
			<button
				class="btn btn-secondary"
				onclick={collapseAll}
				aria-label="Collapse all revision details"
			>
				Collapse All
			</button>
		</div>
	</div>

	<!-- Statistics -->
	<div class="statistics" role="group" aria-label="Revision statistics">
		<div class="stat-item">
			<span class="stat-value" style="color: {getChangeTypeColor('addition')}"
				>{statistics.additions}</span
			>
			<span class="stat-label">Additions</span>
		</div>
		<div class="stat-item">
			<span class="stat-value" style="color: {getChangeTypeColor('deletion')}"
				>{statistics.deletions}</span
			>
			<span class="stat-label">Deletions</span>
		</div>
		<div class="stat-item">
			<span class="stat-value" style="color: {getChangeTypeColor('modification')}"
				>{statistics.modifications}</span
			>
			<span class="stat-label">Modifications</span>
		</div>
		<div class="stat-item">
			<span class="stat-value">{statistics.totalLinesChanged}</span>
			<span class="stat-label">Fields Changed</span>
		</div>
		<div class="stat-item">
			<span class="stat-value">{statistics.uniqueAuthors}</span>
			<span class="stat-label">Contributors</span>
		</div>
	</div>

	<!-- Filters -->
	<div class="filters-section" role="search" aria-label="Filter revisions">
		<button
			class="btn btn-secondary toggle-filters"
			onclick={() => (showFilters = !showFilters)}
			aria-expanded={showFilters}
			aria-controls="filters-content"
		>
			<svg
				class="chevron {showFilters ? 'expanded' : ''}"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				width="16"
				height="16"
			>
				<path d="m6 9 6 6 6-6" />
			</svg>
			{showFilters ? 'Hide Filters' : 'Show Filters'}
		</button>

		{#if showFilters}
			<div id="filters-content" class="filters" transition:slide={{ duration: 200 }}>
				<div class="filter-row">
					<div class="filter-group">
						<label for="author-filter">Author:</label>
						<input
							id="author-filter"
							type="text"
							placeholder="Filter by author..."
							bind:value={filterAuthor}
							aria-describedby="author-filter-help"
						/>
						<div id="author-filter-help" class="sr-only">Enter author name to filter revisions</div>
					</div>

					<div class="filter-group">
						<label for="date-start">From:</label>
						<input
							id="date-start"
							type="date"
							bind:value={filterDateRange.start}
							aria-label="Filter from date"
						/>
					</div>

					<div class="filter-group">
						<label for="date-end">To:</label>
						<input
							id="date-end"
							type="date"
							bind:value={filterDateRange.end}
							aria-label="Filter to date"
						/>
					</div>

					<div class="filter-group">
						<label for="change-type-filter">Change Type:</label>
						<select
							id="change-type-filter"
							bind:value={filterChangeType}
							aria-describedby="change-type-filter-help"
						>
							<option value="all">All Changes</option>
							<option value="addition">Additions</option>
							<option value="deletion">Deletions</option>
							<option value="modification">Modifications</option>
						</select>
						<div id="change-type-filter-help" class="sr-only">
							Select type of changes to display
						</div>
					</div>

					<div class="filter-group">
						<label for="sort-by">Sort By:</label>
						<select id="sort-by" bind:value={sortBy} aria-describedby="sort-by-help">
							<option value="date">Date</option>
							<option value="author">Author</option>
							<option value="changeType">Change Type</option>
						</select>
						<div id="sort-by-help" class="sr-only">Choose how to sort the revisions</div>
					</div>

					<button
						class="btn btn-secondary clear-filters"
						onclick={clearFilters}
						aria-label="Clear all filters"
					>
						Clear Filters
					</button>
				</div>
			</div>
		{/if}
	</div>

	<!-- History List -->
	<div class="history-list" role="list" aria-label="Revision entries">
		{#if isLoading}
			<div class="loading-state" role="status" aria-live="polite">
				<div class="spinner"></div>
				<p>Loading revision history...</p>
			</div>
		{:else if error}
			<div class="error-state" role="alert">
				<svg class="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
					<path
						d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
						stroke-width="2"
						stroke-linecap="round"
					/>
				</svg>
				<p>{error}</p>
				<button class="btn btn-primary" onclick={() => (error = null)}> Dismiss </button>
			</div>
		{:else if filteredHistory.length === 0}
			<div class="empty-state">
				<p>No revisions match the current filters.</p>
				<button class="btn btn-primary" onclick={clearFilters}> Clear Filters </button>
			</div>
		{:else}
			{#each paginatedHistory as entry, index (entry.timestamp)}
				{@const isExpanded = expandedEntries.has(index)}
				{@const changeColor = getChangeTypeColor(entry.changeType)}
				{@const changeIcon = getChangeTypeIcon(entry.changeType)}

				<article class="history-entry">
					<div class="entry-header">
						<button
							class="entry-toggle"
							onclick={() => toggleExpanded(index)}
							onkeydown={(e) => handleKeydown(e, index)}
							aria-expanded={isExpanded}
							aria-controls="entry-details-{index}"
							tabindex="0"
						>
							<svg
								class="chevron {isExpanded ? 'expanded' : ''}"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
							>
								<path d="m9 18 6-6-6-6" />
							</svg>

							<div class="entry-summary">
								<div class="entry-meta">
									<span class="timestamp">{formatTimestamp(entry.timestamp)}</span>
									{#if entry.author}
										<span class="author">by {entry.author}</span>
									{/if}
								</div>

								<div class="entry-changes">
									<div
										class="change-indicator"
										style="color: {changeColor}"
										role="img"
										aria-label="{entry.changeType || 'unknown'} change"
									>
										<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" class="change-icon">
											<path d={changeIcon} />
										</svg>
										<span class="change-type">{entry.changeType || 'unknown'}</span>
									</div>

									{#if entry.linesChanged}
										<span class="lines-changed">{entry.linesChanged} lines</span>
									{/if}
								</div>
							</div>
						</button>

						<div class="entry-actions">
							<button
								class="btn btn-primary btn-sm"
								onclick={() => onRestore(entry)}
								aria-label="Restore revision from {formatTimestamp(entry.timestamp)}"
							>
								Restore
							</button>
						</div>
					</div>

					{#if isExpanded}
						{@const diff = calculateEntryDiff(entry, index)}
						<div
							id="entry-details-{index}"
							class="entry-details"
							role="region"
							aria-label="Details for revision from {formatTimestamp(entry.timestamp)}"
						>
							{#if diff.detailed && diff.detailed.length > 0}
								<div class="detailed-changes">
									<h4>Detailed Changes</h4>
									<div class="changes-table-container">
										<table class="changes-table">
											<thead>
												<tr>
													<th>Section</th>
													<th>Field</th>
													<th>Original</th>
													<th>New</th>
												</tr>
											</thead>
											<tbody>
												{#each diff.detailed as change (change.path)}
													{@const isAddition = !change.oldValue || change.oldValue === ''}
													{@const isDeletion = !change.newValue || change.newValue === ''}
													<tr
														class={isAddition
															? 'row-addition'
															: isDeletion
																? 'row-deletion'
																: 'row-modification'}
													>
														<td class="cell-section">{change.section}</td>
														<td class="cell-field">{change.field}</td>
														<td class="cell-old">
															{#if isAddition}
																<span class="empty-val">(empty)</span>
															{:else}
																<span class="val-text">{change.oldValue}</span>
															{/if}
														</td>
														<td class="cell-new">
															{#if isDeletion}
																<span class="empty-val">(removed)</span>
															{:else}
																<span class="val-text">{change.newValue}</span>
															{/if}
														</td>
													</tr>
												{/each}
											</tbody>
										</table>
									</div>
								</div>
							{:else if entry.fieldsModified && entry.fieldsModified.length > 0}
								<div class="modified-fields">
									<h4>Modified Fields</h4>
									<ul role="list">
										{#each entry.fieldsModified as field, i (i)}
											<li class="field-item">{field}</li>
										{/each}
									</ul>
								</div>
							{/if}

							<div class="state-comparison">
								<h4>Preview</h4>
								<div class="comparison-grid">
									<div class="comparison-section">
										<h5>Invoice Items ({entry.state.items.length})</h5>
										<div class="items-preview">
											{#each entry.state.items.slice(0, 3) as item, i (i)}
												<div class="item-preview">
													<span class="item-desc"
														>{item.description || item.label || item.type || 'No description'}</span
													>
													<span class="item-amount">
														{money(totals(entry.state).lines[i] ?? 0, entry.state.currency)}
													</span>
												</div>
											{/each}
											{#if entry.state.items.length > 3}
												<div class="item-preview more-items">
													+{entry.state.items.length - 3} more items
												</div>
											{/if}
										</div>
									</div>

									<div class="comparison-section">
										<h5>Profile Info</h5>
										<div class="profile-preview">
											<div class="profile-field">
												<span class="profile-label">Company:</span>
												<span>{entry.profile.company || 'N/A'}</span>
											</div>
											<div class="profile-field">
												<span class="profile-label">Name:</span>
												<span>{entry.profile.name || 'N/A'}</span>
											</div>
											<div class="profile-field">
												<span class="profile-label">Email:</span>
												<span>{entry.profile.email || 'N/A'}</span>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>
					{/if}
				</article>
			{/each}

			<!-- Pagination Controls -->
			{#if totalPages > 1}
				<nav class="pagination" aria-label="History pagination">
					<button
						class="btn btn-secondary"
						disabled={currentPage === 1}
						onclick={() => goToPage(currentPage - 1)}
						aria-label="Previous page"
					>
						Previous
					</button>

					<div class="page-info">
						<span>Page {currentPage} of {totalPages}</span>
						<span class="total-items">({filteredHistory.length} total)</span>
					</div>

					<button
						class="btn btn-secondary"
						disabled={currentPage === totalPages}
						onclick={() => goToPage(currentPage + 1)}
						aria-label="Next page"
					>
						Next
					</button>
				</nav>
			{/if}
		{/if}
	</div>
</div>

<style>
	/* CSS Custom Properties for theming */
	.history-revision {
		--color-addition: #22c55e;
		--color-addition-bg: #f0fdf4;
		--color-deletion: #ef4444;
		--color-deletion-bg: #fef2f2;
		--color-modification: #f59e0b;
		--color-modification-bg: #fffbeb;
		--color-default: #6b7280;
		--border-radius: 0.5rem;
		--spacing-xs: 0.25rem;
		--spacing-sm: 0.5rem;
		--spacing-md: 1rem;
		--spacing-lg: 1.5rem;
		font-family:
			system-ui,
			-apple-system,
			sans-serif;
	}

	/* Detailed Changes Table */
	.detailed-changes {
		margin-bottom: var(--spacing-lg);
	}

	.detailed-changes h4 {
		font-size: 1rem;
		font-weight: 600;
		margin-bottom: var(--spacing-sm);
		color: var(--text-main, #374151);
	}

	.changes-table-container {
		overflow-x: auto;
		border: 1px solid var(--line, #e5e7eb);
		border-radius: 0.375rem;
		background: var(--bg-main, #ffffff);
	}

	.changes-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
		text-align: left;
	}

	.changes-table th {
		background: var(--bg-2, #f9fafb);
		padding: 0.75rem;
		font-weight: 600;
		color: var(--text-secondary, #4b5563);
		border-bottom: 1px solid var(--line, #e5e7eb);
	}

	.changes-table td {
		padding: 0.75rem;
		border-bottom: 1px solid var(--line, #f3f4f6);
		vertical-align: top;
	}

	.cell-section {
		color: var(--text-secondary, #6b7280);
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.025em;
		width: 100px;
	}

	.cell-field {
		font-weight: 500;
		color: var(--text-main, #111827);
		width: 150px;
	}

	.val-text {
		word-break: break-all;
		color: var(--text-main, #1f2937);
	}

	.empty-val {
		color: var(--text-muted, #9ca3af);
		font-style: italic;
	}

	.row-addition {
		background-color: var(--color-addition-bg);
	}

	.row-addition td:last-child {
		color: #166534;
		font-weight: 500;
	}

	.row-deletion {
		background-color: var(--color-deletion-bg);
	}

	.row-deletion td:nth-last-child(2) {
		color: #991b1b;
		text-decoration: line-through;
	}

	.row-modification .cell-new {
		color: #111827;
		font-weight: 500;
	}

	@media (max-width: 640px) {
		.changes-table th:nth-child(1),
		.changes-table td:nth-child(1) {
			display: none;
		}
	}

	/* Screen reader only content */
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	/* Loading and Error States */
	.loading-state,
	.error-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: var(--spacing-lg);
		text-align: center;
		background: var(--bg-2, #f9fafb);
		border-radius: var(--border-radius);
		border: 1px dashed var(--line, #d1d5db);
		min-height: 200px;
	}

	.spinner {
		width: 40px;
		height: 40px;
		border: 3px solid var(--line, #f3f3f3);
		border-top: 3px solid var(--accent, #3b82f6);
		border-radius: 50%;
		animation: spin 1s linear infinite;
		margin-bottom: var(--spacing-md);
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}

	.error-icon {
		width: 48px;
		height: 48px;
		color: #ef4444;
		margin-bottom: var(--spacing-md);
	}

	.error-state p {
		color: #ef4444;
		font-weight: 500;
		margin-bottom: var(--spacing-md);
	}

	/* Pagination */
	.pagination {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--spacing-md);
		background: var(--bg-2, #f9fafb);
		border: 1px solid var(--line, #e5e7eb);
		border-radius: var(--border-radius);
		margin-top: var(--spacing-md);
	}

	.page-info {
		display: flex;
		flex-direction: column;
		align-items: center;
		font-size: 0.875rem;
		color: var(--text-main, #374151);
	}

	.total-items {
		font-size: 0.75rem;
		color: var(--text-secondary, #6b7280);
	}

	/* Header */
	.history-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: var(--spacing-lg);
		flex-wrap: wrap;
		gap: var(--spacing-md);
	}

	.header-title {
		display: flex;
		align-items: center;
		gap: var(--spacing-md);
	}

	.header-title h2 {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 600;
		color: var(--text-main, #1f2937);
	}

	.revision-count {
		font-size: 0.875rem;
		color: var(--text-secondary, #6b7280);
		background: var(--bg-2, #f3f4f6);
		padding: 0.25rem 0.75rem;
		border-radius: 9999px;
	}

	.header-controls {
		display: flex;
		gap: var(--spacing-sm);
	}

	/* Statistics */
	.statistics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		gap: var(--spacing-md);
		margin-bottom: var(--spacing-lg);
		padding: var(--spacing-md);
		background: var(--bg-2, #f9fafb);
		border-radius: var(--border-radius);
		border: 1px solid var(--line, #e5e7eb);
	}

	.stat-item {
		text-align: center;
		padding: var(--spacing-sm);
	}

	.stat-value {
		display: block;
		font-size: 1.5rem;
		font-weight: 700;
		margin-bottom: 0.25rem;
		color: var(--text-main, #111827);
	}

	.stat-label {
		font-size: 0.75rem;
		color: var(--text-secondary, #6b7280);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.filters-section {
		margin-bottom: var(--spacing-lg);
	}

	.toggle-filters {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: var(--spacing-sm);
		font-weight: 500;
	}

	.filters {
		padding: var(--spacing-md);
		background: var(--bg-main, #ffffff);
		border-radius: var(--border-radius);
		border: 1px solid var(--line, #e5e7eb);
	}

	.filter-row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: var(--spacing-md);
		align-items: end;
	}

	.filter-group {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-xs);
	}

	.filter-group label {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-main, #374151);
	}

	.filter-group input,
	.filter-group select {
		padding: 0.5rem;
		border: 1px solid var(--line, #d1d5db);
		border-radius: 0.375rem;
		font-size: 0.875rem;
		background: var(--bg-main, #ffffff);
		color: var(--text-main, #111827);
	}

	.filter-group input:focus,
	.filter-group select:focus {
		outline: none;
		border-color: var(--accent, #3b82f6);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #3b82f6) 10%, transparent);
	}

	.clear-filters {
		align-self: end;
	}

	/* History List */
	.history-list {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-sm);
	}

	.empty-state {
		text-align: center;
		padding: var(--spacing-lg);
		color: var(--text-secondary, #6b7280);
	}

	.empty-state p {
		margin-bottom: var(--spacing-md);
	}

	/* History Entry */
	.history-entry {
		background: var(--bg-main, #ffffff);
		border-radius: var(--border-radius);
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
		overflow: hidden;
		transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
		border: 1px solid transparent;
	}

	.history-entry:hover {
		box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
		transform: translateY(-1px);
	}

	.history-entry:focus-within {
		outline: 2px solid var(--accent, #3b82f6);
		outline-offset: 2px;
	}

	.entry-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--spacing-md);
		background: var(--bg-main, #ffffff);
	}

	.entry-toggle {
		display: flex;
		align-items: center;
		gap: var(--spacing-md);
		background: none;
		border: none;
		cursor: pointer;
		padding: 0;
		font: inherit;
		color: inherit;
		flex: 1;
		text-align: left;
	}

	.entry-toggle:hover {
		background: var(--bg-2, rgba(0, 0, 0, 0.02));
	}

	.entry-toggle:focus {
		outline: 2px solid var(--accent, #3b82f6);
		outline-offset: 2px;
		border-radius: 0.25rem;
	}

	.chevron {
		width: 1.25rem;
		height: 1.25rem;
		color: var(--text-secondary, #94a3b8);
		transition: transform 0.2s ease;
		flex-shrink: 0;
	}

	.chevron.expanded {
		transform: rotate(90deg);
	}

	.entry-summary {
		flex: 1;
		min-width: 0;
	}

	.entry-meta {
		display: flex;
		align-items: center;
		gap: var(--spacing-sm);
		margin-bottom: 0.25rem;
		flex-wrap: wrap;
	}

	.timestamp {
		font-weight: 600;
		color: var(--text-main, #1e293b);
		font-size: 0.875rem;
	}

	.author {
		font-size: 0.75rem;
		color: var(--text-secondary, #64748b);
	}

	.entry-changes {
		display: flex;
		align-items: center;
		gap: var(--spacing-sm);
		flex-wrap: wrap;
	}

	.change-indicator {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
		font-weight: 500;
	}

	.change-icon {
		width: 1rem;
		height: 1rem;
	}

	.change-type {
		text-transform: capitalize;
	}

	.lines-changed {
		font-size: 0.75rem;
		color: var(--text-secondary, #64748b);
		background: var(--bg-2, #f1f5f9);
		padding: 0.125rem 0.5rem;
		border-radius: 9999px;
	}

	.entry-actions {
		display: flex;
		gap: var(--spacing-sm);
	}

	/* Entry Details */
	.entry-details {
		padding: var(--spacing-md);
		background: var(--bg-2, #f8fafc);
		border-top: 1px solid var(--line, #f1f5f9);
	}

	.modified-fields {
		margin-bottom: var(--spacing-md);
	}

	.modified-fields h4 {
		margin: 0 0 var(--spacing-sm) 0;
		font-size: 1rem;
		font-weight: 600;
		color: var(--text-main, #374151);
	}

	.modified-fields ul {
		margin: 0;
		padding-left: var(--spacing-md);
		list-style-type: disc;
	}

	.field-item {
		margin-bottom: 0.25rem;
		color: var(--text-secondary, #6b7280);
	}

	.state-comparison h4 {
		margin: 0 0 var(--spacing-sm) 0;
		font-size: 1rem;
		font-weight: 600;
		color: var(--text-main, #374151);
	}

	.comparison-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: var(--spacing-md);
	}

	.comparison-section {
		padding: var(--spacing-md);
		background: var(--bg-2, #f9fafb);
		border-radius: 0.375rem;
		border: 1px solid var(--line, #e5e7eb);
	}

	.comparison-section h5 {
		margin: 0 0 var(--spacing-sm) 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text-main, #374151);
	}

	.items-preview {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.item-preview {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5rem;
		background: var(--bg-main, #ffffff);
		border-radius: 0.25rem;
		border: 1px solid var(--line, #e5e7eb);
		font-size: 0.875rem;
	}

	.item-desc {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-main, inherit);
	}

	.item-amount {
		font-weight: 500;
		color: var(--text-main, #111827);
		margin-left: var(--spacing-sm);
	}

	.more-items {
		font-style: italic;
		color: var(--text-secondary, #6b7280);
		text-align: center;
	}

	.profile-preview {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.profile-field {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.375rem 0;
		border-bottom: 1px solid var(--line, #e5e7eb);
	}

	.profile-field:last-child {
		border-bottom: none;
	}

	.profile-label {
		font-size: 0.75rem;
		color: var(--text-secondary, #6b7280);
		font-weight: 500;
	}

	.profile-field span {
		font-size: 0.875rem;
		color: var(--text-main, #374151);
		font-weight: 500;
	}

	/* Buttons */
	.btn {
		padding: 0.5rem 1rem;
		border-radius: 0.375rem;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: all 0.2s ease;
		border: 1px solid transparent;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}

	.btn:focus {
		outline: none;
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #3b82f6) 10%, transparent);
	}

	.btn-primary {
		background: var(--accent, #3b82f6);
		color: white;
		border-color: var(--accent, #3b82f6);
	}

	.btn-primary:hover {
		background: color-mix(in srgb, var(--accent, #3b82f6) 90%, black);
		border-color: color-mix(in srgb, var(--accent, #3b82f6) 90%, black);
	}

	.btn-secondary {
		background: var(--bg-main, #ffffff);
		color: var(--text-main, #374151);
		border-color: var(--line, #d1d5db);
	}

	.btn-secondary:hover {
		background: var(--bg-2, #f9fafb);
		border-color: var(--text-muted, #9ca3af);
	}

	.btn-sm {
		padding: 0.375rem 0.75rem;
		font-size: 0.75rem;
	}

	/* Responsive Design */
	@media (max-width: 768px) {
		.history-header {
			flex-direction: column;
			align-items: stretch;
		}

		.header-controls {
			justify-content: center;
		}

		.statistics {
			grid-template-columns: repeat(2, 1fr);
		}

		.filter-row {
			grid-template-columns: 1fr;
		}

		.entry-header {
			flex-direction: column;
			align-items: stretch;
			gap: var(--spacing-md);
		}

		.entry-actions {
			justify-content: center;
		}

		.comparison-grid {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 480px) {
		.statistics {
			grid-template-columns: 1fr;
		}

		.entry-meta {
			flex-direction: column;
			align-items: flex-start;
		}

		.entry-changes {
			flex-direction: column;
			align-items: flex-start;
		}
	}

	/* High contrast mode support */
	@media (prefers-contrast: high) {
		.history-entry {
			border-width: 2px;
		}

		.btn:focus {
			outline-width: 3px;
		}
	}

	/* Reduced motion support */
	@media (prefers-reduced-motion: reduce) {
		.history-entry,
		.btn,
		.chevron {
			transition: none;
		}
	}
</style>
