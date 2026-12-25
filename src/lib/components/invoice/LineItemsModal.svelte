<script lang="ts">
	import type { InvoiceState } from '$lib/invoice/types';
	import Modal from '../common/Modal.svelte';
	import LineItemsEditor from './LineItemsEditor.svelte';

	interface Props {
		show: boolean;
		invoiceState: InvoiceState;
		snapshot: InvoiceState;
		onSave: () => void;
	}

	let { show = $bindable(), invoiceState = $bindable(), snapshot, onSave }: Props = $props();
</script>

<Modal bind:isOpen={show} id="line-items" title="Line Items" width="1000px">
	<div class="body-content">
		<LineItemsEditor bind:items={invoiceState.items} bind:credits={invoiceState.credits} />
	</div>

	{#snippet footer()}
		<div class="footer-inner">
			<button
				class="btn danger"
				type="button"
				onclick={() => {
					if (confirm('Reset items?')) {
						invoiceState.items = $state.snapshot(snapshot.items);
						invoiceState.credits = $state.snapshot(snapshot.credits);
					}
				}}>Reset</button
			>
			<div class="actions">
				<button class="btn" type="button" onclick={() => onSave()}>Save</button>
				<button
					class="btn primary"
					type="button"
					onclick={() => {
						onSave();
						show = false;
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
	.actions {
		display: flex;
		gap: 0.5rem;
	}
	.body-content {
		padding: 0;
		height: 100%;
		display: flex;
		flex-direction: column;
	}
</style>
