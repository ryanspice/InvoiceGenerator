<script lang="ts">
	import type { InvoiceState } from '$lib/invoice/types';
	import Modal from '../common/Modal.svelte';

	interface Props {
		show: boolean;
		invoiceState: InvoiceState | null;
		snapshot: InvoiceState | null;
		onSave: () => void;
	}

	let { show = $bindable(), invoiceState = $bindable(), snapshot, onSave }: Props = $props();

	function saveAndClose() {
		onSave();
		show = false;
	}

	function setPanelW(w: number) {
		if (invoiceState) invoiceState.ui.panelW = w;
	}

	function isRecord(value: unknown): value is Record<string, unknown> {
		return typeof value === 'object' && value !== null;
	}

	function getByPath(obj: unknown, path: string) {
		try {
			const segs = path.split('.');
			let k: unknown = obj;
			for (const s of segs) {
				if (!isRecord(k)) return undefined;
				k = k[s];
			}
			return k;
		} catch {
			return undefined;
		}
	}

	function getIsDirty(path: string) {
		if (!invoiceState || !snapshot) return false;
		const cur = getByPath(invoiceState, path);
		const snap = getByPath(snapshot, path);
		return JSON.stringify(cur) !== JSON.stringify(snap);
	}
</script>

<Modal bind:isOpen={show} title="Invoice Settings" width="600px">
	{#if invoiceState}
		<div class="settings-form">
			<div class="section-title">General</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('labels.invoiceTitle')}>
					<label for="f_invoiceTitle">Invoice title label</label>
					<input
						id="f_invoiceTitle"
						type="text"
						bind:value={invoiceState.labels.invoiceTitle}
						placeholder="INVOICE"
					/>
				</div>
				<div class="field" data-dirty={getIsDirty('labels.payment')}>
					<label for="f_labelPayment">Payment section label</label>
					<input
						id="f_labelPayment"
						type="text"
						bind:value={invoiceState.labels.payment}
						placeholder="Payment Instructions"
					/>
				</div>
			</div>

			<hr class="separator" />

			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('meta.invNumber')}>
					<label for="f_invNumber">Invoice #</label>
					<input id="f_invNumber" type="text" bind:value={invoiceState.meta.invNumber} />
				</div>
				<div class="field" data-dirty={getIsDirty('meta.poRef')}>
					<label for="f_poRef">PO / Ref #</label>
					<input id="f_poRef" type="text" bind:value={invoiceState.meta.poRef} />
				</div>
			</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('meta.invDate')}>
					<label for="f_invDate">Invoice date</label>
					<input id="f_invDate" type="date" bind:value={invoiceState.meta.invDate} />
				</div>
				<div class="field" data-dirty={getIsDirty('ui.dueEnabled') || getIsDirty('meta.dueDate')}>
					<label class="switch"
						><input type="checkbox" bind:checked={invoiceState.ui.dueEnabled} /> Show due date</label
					>
					<input
						id="f_dueDate"
						type="date"
						bind:value={invoiceState.meta.dueDate}
						disabled={!invoiceState.ui.dueEnabled}
					/>
				</div>
			</div>

			<div class="section-title">Bill To</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('buyer.org')}>
					<label for="f_buyerOrg">Organization/Dept</label>
					<input id="f_buyerOrg" type="text" bind:value={invoiceState.buyer.org} />
				</div>
				<div class="field" data-dirty={getIsDirty('buyer.dept')}>
					<label for="f_buyerDept">Attn / Building</label>
					<input id="f_buyerDept" type="text" bind:value={invoiceState.buyer.dept} />
				</div>
			</div>
			<div class="field" data-dirty={getIsDirty('buyer.addr1')}>
				<label for="f_buyerAddr1">Address</label>
				<input id="f_buyerAddr1" type="text" bind:value={invoiceState.buyer.addr1} />
			</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('buyer.city')}>
					<label for="f_buyerCity">City</label>
					<input id="f_buyerCity" type="text" bind:value={invoiceState.buyer.city} />
				</div>
				<div class="field" data-dirty={getIsDirty('buyer.prov')}>
					<label for="f_buyerProv">Province</label>
					<input id="f_buyerProv" type="text" bind:value={invoiceState.buyer.prov} />
				</div>
			</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('buyer.postal')}>
					<label for="f_buyerPostal">Postal Code</label>
					<input id="f_buyerPostal" type="text" bind:value={invoiceState.buyer.postal} />
				</div>
				<div class="field" data-dirty={getIsDirty('buyer.ap')}>
					<label for="f_buyerAP">AP Email</label>
					<input id="f_buyerAP" type="email" bind:value={invoiceState.buyer.ap} />
				</div>
			</div>

			<div class="section-title">Tax</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('tax.enabled')}>
					<label class="switch"
						><input type="checkbox" bind:checked={invoiceState.tax.enabled} /> Apply tax</label
					>
				</div>
				<div class="field" data-dirty={getIsDirty('tax.label')}>
					<label for="f_taxLabel">Tax label</label>
					<input
						id="f_taxLabel"
						type="text"
						bind:value={invoiceState.tax.label}
						placeholder="HST/GST"
					/>
				</div>
			</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('tax.rate')}>
					<label for="f_taxRate">Tax rate %</label>
					<input
						id="f_taxRate"
						type="number"
						min="0"
						step="0.01"
						bind:value={invoiceState.tax.rate}
					/>
				</div>
				<div class="field" data-dirty={getIsDirty('currency')}>
					<label for="f_currency">Currency symbol</label>
					<input id="f_currency" type="text" bind:value={invoiceState.currency} placeholder="$" />
				</div>
			</div>

			<div class="section-title">Text blocks</div>
			<div class="field" data-dirty={getIsDirty('texts.payment')}>
				<label for="f_payment">Payment instructions</label>
				<textarea id="f_payment" rows="5" bind:value={invoiceState.texts.payment}></textarea>
			</div>
			<div class="field" data-dirty={getIsDirty('texts.notes')}>
				<label for="f_notes">Note under the payment box</label>
				<textarea id="f_notes" rows="2" bind:value={invoiceState.texts.notes}></textarea>
			</div>
			<div class="field" data-dirty={getIsDirty('texts.smallSupplier')}>
				<label for="f_smallSupplier">Small supplier note</label>
				<textarea id="f_smallSupplier" rows="2" bind:value={invoiceState.texts.smallSupplier}
				></textarea>
			</div>
			<div class="field" data-dirty={getIsDirty('texts.questions')}>
				<label for="f_questions">Questions / Terms line</label>
				<textarea id="f_questions" rows="2" bind:value={invoiceState.texts.questions}></textarea>
			</div>
			<div class="field-row">
				<div class="field" data-dirty={getIsDirty('ui.showSmallSupplier')}>
					<label class="switch"
						><input type="checkbox" bind:checked={invoiceState.ui.showSmallSupplier} /> Show 'small supplier'
						note</label
					>
				</div>
				<div class="field" data-dirty={getIsDirty('ui.showQuestions')}>
					<label class="switch"
						><input type="checkbox" bind:checked={invoiceState.ui.showQuestions} /> Show 'questions' line</label
					>
				</div>
			</div>

			<div class="section-title">View Options</div>
			<div class="viewBtns">
				<button
					class="btn"
					class:active={invoiceState.ui.panelW <= 450}
					onclick={() => setPanelW(420)}>Sidebar</button
				>
				<button
					class="btn"
					class:active={invoiceState.ui.panelW > 450 && invoiceState.ui.panelW < 800}
					onclick={() => setPanelW(600)}>Half</button
				>
				<button
					class="btn"
					class:active={invoiceState.ui.panelW >= 800}
					onclick={() => setPanelW(1000)}>Full</button
				>
			</div>
		</div>
	{/if}

	{#snippet footer()}
		<div class="footer-inner">
			<button
				class="btn danger"
				type="button"
				onclick={() => {
					if (snapshot && confirm('Reset settings?')) invoiceState = $state.snapshot(snapshot);
				}}>Reset</button
			>
			<div class="footer-actions">
				<button class="btn" type="button" onclick={() => onSave()}>Save</button>
				<button
					class="btn primary"
					type="button"
					onclick={() => {
						saveAndClose();
					}}>Save & Close</button
				>
			</div>
		</div>
	{/snippet}
</Modal>

<style>
	.footer-inner {
		display: flex;
		justify-content: space-between;
		width: 100%;
		align-items: center;
	}
	.footer-actions {
		display: flex;
		gap: 0.5rem;
	}
	.settings-form {
		padding: 0 0.5rem;
	}
	.separator {
		margin: 1rem 0;
		border: none;
		border-top: 1px solid var(--line);
	}
	.switch {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.35rem;
		cursor: pointer;
	}
	.switch input {
		width: auto !important;
	}
	.viewBtns {
		display: flex;
		gap: 0.5rem;
	}
	.viewBtns .btn.active {
		background: var(--accent);
		color: white;
		border-color: var(--accent);
	}
</style>
