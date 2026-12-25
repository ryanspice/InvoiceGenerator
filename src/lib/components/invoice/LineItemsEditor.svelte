<script lang="ts">
	import { PLACEHOLDERS } from '$lib/invoice/invoice.js';
	import type { InvoiceState, InvoiceItem, ItemType } from '$lib/invoice/types';

	interface Props {
		items: InvoiceState['items'];
		credits: InvoiceState['credits'];
	}

	let { items = $bindable(), credits = $bindable() }: Props = $props();
	let draggingIdx: number | null = $state(null);

	function addItem(type: ItemType) {
		const newItem: InvoiceItem = { type, hidden: false };

		if (type === 'item') {
			newItem.description = '';
			newItem.qty = 1;
			newItem.rate = 0;
		} else if (type === 'title') {
			newItem.label = '';
		} else if (type === 'note') {
			newItem.label = '';
		} else if (type === 'subtotal') {
			newItem.label = 'Subtotal';
		} else if (type === 'discount') {
			newItem.label = 'Discount';
			newItem.amount = 0;
		}

		items.push(newItem);
	}

	function removeItem(idx: number) {
		items.splice(idx, 1);
	}

	function move(idx: number, direction: 'up' | 'down') {
		const newIdx = direction === 'up' ? idx - 1 : idx + 1;
		if (newIdx < 0 || newIdx >= items.length) return;
		const [moved] = items.splice(idx, 1);
		items.splice(newIdx, 0, moved);
	}

	function toggleHidden(idx: number) {
		items[idx].hidden = !items[idx].hidden;
	}

	// Drag and drop
	function onDragStart(e: DragEvent, idx: number) {
		draggingIdx = idx;
		if (e.dataTransfer) {
			e.dataTransfer.effectAllowed = 'move';
		}
	}

	function onDragOver(e: DragEvent) {
		e.preventDefault();
		if (e.dataTransfer) {
			e.dataTransfer.dropEffect = 'move';
		}
	}

	function onDrop(e: DragEvent, targetIdx: number) {
		e.preventDefault();
		if (draggingIdx === null || draggingIdx === targetIdx) return;
		const [moved] = items.splice(draggingIdx, 1);
		items.splice(targetIdx, 0, moved);
		draggingIdx = null;
	}
</script>

<div class="line-items-manager">
	<div class="items-list" role="list">
		{#each items as item, idx (idx)}
			<div
				role="listitem"
				class="item-row {item.hidden ? 'hidden' : ''} {draggingIdx === idx ? 'dragging' : ''}"
				draggable="true"
				ondragstart={(e) => onDragStart(e, idx)}
				ondragover={onDragOver}
				ondrop={(e) => onDrop(e, idx)}
			>
				<div class="drag-handle">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon">
						<path d="M8 6h8M8 12h8M8 18h8" />
					</svg>
				</div>

				<div class="show-toggle">
					<label for="item-show-{idx}" class="small-label">Show</label>
					<input
						id="item-show-{idx}"
						type="checkbox"
						checked={!item.hidden}
						onchange={() => toggleHidden(idx)}
					/>
				</div>

				<div class="item-content">
					<div class="type-badge {item.type || 'item'}">{item.type || 'item'}</div>

					{#if !item.type || item.type === 'item'}
						<div class="fields item-fields">
							<div class="field desc">
								<label for="item-description-{idx}">Description</label>
								<input id="item-description-{idx}" type="text" bind:value={item.description} />
							</div>
							<div class="field qty">
								<label for="item-qty-{idx}">Qty</label>
								<input id="item-qty-{idx}" type="number" bind:value={item.qty} />
							</div>
							<div class="field rate">
								<label for="item-rate-{idx}">Rate</label>
								<input id="item-rate-{idx}" type="number" bind:value={item.rate} />
							</div>
						</div>
					{:else if item.type === 'title' || item.type === 'note' || item.type === 'subtotal'}
						<div class="fields single-field">
							<div class="field full">
								<label for="item-label-{idx}"
									>{item.type === 'title'
										? 'Title'
										: item.type === 'note'
											? 'Note'
											: 'Label'}</label
								>
								<input
									id="item-label-{idx}"
									type="text"
									bind:value={item.label}
									placeholder={item.type === 'title'
										? PLACEHOLDERS.title
										: item.type === 'note'
											? PLACEHOLDERS.note
											: 'Subtotal'}
								/>
							</div>
						</div>
					{:else if item.type === 'discount'}
						<div class="fields discount-fields">
							<div class="field label-field">
								<label for="item-discount-{idx}">Label</label>
								<input id="item-discount-{idx}" type="text" bind:value={item.label} />
							</div>
							<div class="field amount-field">
								<label for="item-amount-{idx}">Amount</label>
								<input id="item-amount-{idx}" type="number" bind:value={item.amount} />
							</div>
						</div>
					{:else if item.type === 'divider'}
						<div class="divider-preview">
							<hr />
						</div>
					{/if}
				</div>

				<div class="item-actions">
					<button
						class="icon-btn"
						onclick={() => move(idx, 'up')}
						disabled={idx === 0}
						title="Move up"
					>
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							class="icon"
						>
							<path d="M18 15l-6-6-6 6" />
						</svg>
					</button>
					<button
						class="icon-btn"
						onclick={() => move(idx, 'down')}
						disabled={idx === items.length - 1}
						title="Move down"
					>
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							class="icon"
						>
							<path d="M6 9l6 6 6-6" />
						</svg>
					</button>
					<button class="icon-btn danger" onclick={() => removeItem(idx)} title="Remove">
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							class="icon"
						>
							<path d="M18 6L6 18M6 6l12 12" />
						</svg>
					</button>
				</div>
			</div>
		{/each}
	</div>

	<div class="add-buttons">
		<button class="btn" onclick={() => addItem('item')}>+ Add item</button>
		<button class="btn" onclick={() => addItem('title')}>+ Add title row</button>
		<button class="btn" onclick={() => addItem('note')}>+ Add note</button>
		<button class="btn" onclick={() => addItem('divider')}>+ Add divider</button>
		<button class="btn" onclick={() => addItem('subtotal')}>+ Add subtotal</button>
		<button class="btn" onclick={() => addItem('discount')}>+ Add discount (before tax)</button>
	</div>

	<div class="credits">
		<h3>Deposits and payments received (taken off after tax)</h3>
		{#each credits as credit, idx (idx)}
			<div class="item-row">
				<div class="fields discount-fields">
					<div class="field label-field">
						<label for="credit-{idx}">Description</label>
						<input id="credit-{idx}" type="text" bind:value={credit.description} />
					</div>
					<div class="field amount-field">
						<label for="credit-amount-{idx}">Amount</label>
						<input
							id="credit-amount-{idx}"
							type="number"
							min="0"
							step="0.01"
							bind:value={credit.amount}
						/>
					</div>
				</div>
				<button class="btn" onclick={() => credits.splice(idx, 1)}>Remove</button>
			</div>
		{/each}
		<button class="btn" onclick={() => credits.push({ description: 'Deposit paid', amount: 0 })}
			>+ Add deposit or payment</button
		>
	</div>
</div>

<style>
	.line-items-manager {
		padding: 1rem;
		max-width: 1000px;
		margin: 0 auto;
		min-height: 100%;
		background: var(--bg-2, #f8fafc);
		color: var(--text-main, #334155);
	}

	.items-list {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin-bottom: 1.5rem;
	}

	.item-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		background: var(--bg-main, white);
		border: 1px solid var(--line, #e2e8f0);
		border-radius: 0.5rem;
		padding: 0.5rem;
		transition: all 0.2s;
	}

	.item-row:hover {
		border-color: var(--line, #cbd5e1);
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
	}

	.item-row.hidden {
		opacity: 0.6;
		background: var(--bg-2, #f1f5f9);
	}

	.item-row.dragging {
		opacity: 0.5;
		border-style: dashed;
		background: var(--bg-2, #f1f5f9);
	}

	.drag-handle {
		cursor: grab;
		color: var(--text-muted, #94a3b8);
		padding: 0.25rem;
	}

	.drag-handle:active {
		cursor: grabbing;
	}

	.show-toggle {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		padding: 0 0.5rem;
		border-right: 1px solid var(--line, #f1f5f9);
	}

	.small-label {
		font-size: 0.7rem;
		color: var(--text-secondary, #64748b);
		text-transform: uppercase;
		font-weight: 600;
	}

	.item-content {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 1rem;
		min-width: 0;
	}

	.type-badge {
		font-size: 0.7rem;
		font-weight: bold;
		text-transform: uppercase;
		padding: 0.15rem 0.4rem;
		border-radius: 0.25rem;
		min-width: 60px;
		text-align: center;
	}

	.type-badge.item {
		background: #e0f2fe;
		color: #0369a1;
	}
	.type-badge.title {
		background: #fef3c7;
		color: #92400e;
	}
	.type-badge.note {
		background: #f3f4f6;
		color: #4b5563;
	}
	.type-badge.divider {
		background: var(--bg-2, #f1f5f9);
		color: var(--text-secondary, #64748b);
	}
	.type-badge.subtotal {
		background: #dcfce7;
		color: #166534;
	}
	.type-badge.discount {
		background: #fee2e2;
		color: #991b1b;
	}

	.fields {
		flex: 1;
		display: flex;
		gap: 0.75rem;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.field label {
		font-size: 0.75rem;
		color: var(--text-secondary, #64748b);
		margin-left: 0.25rem;
	}

	.field input {
		padding: 0.35rem 0.5rem;
		border: 1px solid var(--line, #e2e8f0);
		border-radius: 0.375rem;
		font-size: 0.9rem;
		width: 100%;
		background: var(--bg-main, white);
		color: var(--text-main, #334155);
	}

	.field input:focus {
		outline: none;
		border-color: var(--accent, #3b82f6);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent, #3b82f6) 10%, transparent);
	}

	.desc {
		flex: 3;
	}
	.qty {
		flex: 0.5;
		min-width: 60px;
	}
	.rate {
		flex: 1;
		min-width: 80px;
	}
	.full {
		flex: 1;
	}
	.label-field {
		flex: 3;
	}
	.amount-field {
		flex: 1;
		min-width: 100px;
	}

	.divider-preview {
		flex: 1;
		padding: 0 1rem;
	}

	.divider-preview hr {
		border: none;
		border-top: 2px dashed var(--line, #e2e8f0);
		margin: 0;
	}

	.item-actions {
		display: flex;
		gap: 0.25rem;
	}

	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 1px solid var(--line, #e2e8f0);
		background: var(--bg-main, white);
		color: var(--text-secondary, #64748b);
		cursor: pointer;
		border-radius: 0.375rem;
		transition: all 0.2s;
	}

	.icon-btn:hover:not(:disabled) {
		background: var(--bg-2, #f8fafc);
		color: var(--text-main, #1e293b);
		border-color: var(--line, #cbd5e1);
	}

	.icon-btn:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}

	.icon-btn.danger:hover {
		background: #fef2f2;
		color: #ef4444;
		border-color: #fecaca;
	}

	.icon {
		width: 1rem;
		height: 1rem;
	}

	.add-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		padding: 1rem;
		background: var(--bg-main, white);
		border: 1px solid var(--line, #e2e8f0);
		border-radius: 0.5rem;
		position: sticky;
		bottom: 1rem;
		box-shadow: 0 -4px 6px -1px rgba(0, 0, 0, 0.05);
	}

	.btn {
		display: inline-flex;
		align-items: center;
		padding: 0.4rem 0.75rem;
		border: 1px solid var(--line, #e2e8f0);
		background: var(--bg-main, white);
		border-radius: 0.375rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-main, #334155);
		cursor: pointer;
		transition: all 0.2s;
	}

	.btn:hover {
		background: var(--bg-2, #f8fafc);
		border-color: var(--line, #cbd5e1);
		color: var(--text-main, #1e293b);
	}
	.credits {
		margin-top: 1.5rem;
		padding-top: 1rem;
		border-top: 1px solid var(--line, #e2e8f0);
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
	}

	.credits h3 {
		font-weight: 600;
	}

	.credits .item-row {
		width: 100%;
		align-items: flex-end;
	}

	.credits .fields {
		flex: 1;
	}
</style>
