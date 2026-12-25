<script lang="ts">
	import type { ChangeItem } from '$lib/invoice/diff';
	import Modal from '../common/Modal.svelte';

	interface Props {
		show: boolean;
		changes: ChangeItem[];
		onSave: () => void;
	}

	let { show = $bindable(), changes, onSave }: Props = $props();

	function groupChanges(items: ChangeItem[]) {
		const grouped: Record<string, ChangeItem[]> = {};
		for (const c of items) {
			if (!grouped[c.section]) grouped[c.section] = [];
			grouped[c.section].push(c);
		}
		return grouped;
	}

	const grouped = $derived(groupChanges(changes));
</script>

<Modal bind:isOpen={show} id="changes" title="Unsaved Changes" width="min(600px, 96vw)">
	<div class="changes-list">
		{#if changes.length === 0}
			<div class="empty-state">No pending changes.</div>
		{:else}
			{#each Object.entries(grouped) as [section, items] (section)}
				<div class="section">
					<h3>{section}</h3>
					<ul>
						{#each items as item (item.path)}
							<li>
								<span class="field-name">{item.field}</span>
								<div class="values">
									<span class="old">{String(item.oldValue)}</span>
									<span class="arrow">→</span>
									<span class="new">{String(item.newValue)}</span>
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		{/if}
	</div>

	{#snippet footer()}
		<div class="footer-inner">
			<button class="btn secondary" onclick={() => (show = false)}>Keep Editing</button>
			<button
				class="btn primary"
				disabled={changes.length === 0}
				onclick={() => {
					onSave();
					show = false;
				}}
			>
				Save {changes.length} Changes
			</button>
		</div>
	{/snippet}
</Modal>

<style>
	.changes-list {
		padding: 1rem;
		max-height: 60vh;
		overflow-y: auto;
	}
	.empty-state {
		text-align: center;
		color: #6b7280;
		padding: 2rem;
	}
	.section {
		margin-bottom: 1.5rem;
	}
	.section h3 {
		font-size: 1rem;
		font-weight: 600;
		color: #111827;
		margin-bottom: 0.5rem;
		border-bottom: 1px solid #e5e7eb;
		padding-bottom: 0.25rem;
	}
	ul {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5rem 0;
		border-bottom: 1px dashed #f3f4f6;
		font-size: 0.9rem;
	}
	li:last-child {
		border-bottom: none;
	}
	.field-name {
		font-weight: 500;
		color: #374151;
	}
	.values {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-family: monospace;
		font-size: 0.85rem;
	}
	.old {
		color: #ef4444;
		text-decoration: line-through;
		opacity: 0.7;
		max-width: 120px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.new {
		color: #16a34a;
		font-weight: 600;
		max-width: 120px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.arrow {
		color: #9ca3af;
	}
	.footer-inner {
		display: flex;
		justify-content: flex-end;
		gap: 1rem;
		width: 100%;
	}
	.btn {
		padding: 0.5rem 1rem;
		border-radius: 0.375rem;
		font-weight: 500;
		cursor: pointer;
		border: none;
	}
	.btn.primary {
		background: #2563eb;
		color: white;
	}
	.btn.primary:hover {
		background: #1d4ed8;
	}
	.btn.secondary {
		background: #e5e7eb;
		color: #374151;
	}
	.btn.secondary:hover {
		background: #d1d5db;
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
