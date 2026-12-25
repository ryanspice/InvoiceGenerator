<script lang="ts">
	import { onMount } from 'svelte';
	import { render } from '$lib/invoice/invoice.js';
	import '$lib/invoice/invoice.css';
	import type { InvoiceState } from '$lib/invoice/types';
	import type { ViewMode } from '$lib/components/invoice/Header.svelte';

	let invoiceState: InvoiceState | null = $state.raw(null);
	let viewMode: ViewMode = $state('wide');
	let isLoading = $state(true);
	let applyToInvoice = $state(false);

	onMount(() => {
		const handleMessage = (e: MessageEvent) => {
			if (e.origin !== location.origin || e.data?.type !== 'UPDATE_INVOICE') return;
			invoiceState = e.data.invoiceState;
			viewMode = e.data.viewMode;
			isLoading = e.data.isLoading;
			applyToInvoice = e.data.applyToInvoice;
		};
		window.addEventListener('message', handleMessage);

		// Notify parent that we are ready
		window.parent.postMessage({ type: 'INVOICE_CONTENT_READY' }, location.origin);

		return () => window.removeEventListener('message', handleMessage);
	});
</script>

<svelte:head>
	{#if viewMode === 'receipt'}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html '<style>@page { size: 80mm 280mm; margin: 4mm; }</style>'}
	{/if}
</svelte:head>

<main
	class="preview-area"
	class:themed-invoice={applyToInvoice}
	class:loading={isLoading}
	data-view-mode={viewMode}
	aria-busy={isLoading}
>
	<div class="preview-content-wrapper">
		{#if invoiceState}
			<!-- render() escapes every value -->
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			{@html render(invoiceState)}
		{/if}
	</div>
</main>

<style>
	:global(body) {
		margin: 0;
		background: var(--bg-2, #f8fafc);
		color: var(--text-main, #1e293b);
		-webkit-font-smoothing: antialiased;
	}

	.preview-area {
		flex: 1;
		padding: 2rem;
		overflow-y: auto;
		background: var(--bg-2, #f8fafc);
		display: flex;
		justify-content: center;
		height: 100vh;
		box-sizing: border-box;
	}

	.loading {
		opacity: 0.6;
	}

	.preview-content-wrapper {
		width: 100%;
		transition: max-width 0.3s ease;
	}

	[data-view-mode='wide'] .preview-content-wrapper {
		max-width: 100%;
	}

	[data-view-mode='print'] .preview-content-wrapper {
		max-width: 816px; /* 8.5in at 96dpi */
	}

	[data-view-mode='receipt'] .preview-content-wrapper {
		max-width: 480px;
	}

	/* "Apply to Invoice" shows the app theme on screen only. Print and PDF never change. */
	@media screen {
		.preview-area :global(.invoice) {
			max-width: none;
			padding: 2rem;
			border: 1px solid var(--line);
			border-radius: 12px;
			box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
			--line: #e2e8f0;
		}

		.preview-area.themed-invoice :global(.invoice) {
			background: var(--bg-main);
			color: var(--text-main);
			--accent: var(--text-main) !important;
			--link: var(--text-main) !important;
			--line: inherit;
		}

		.preview-area.themed-invoice :global(.invoice :is(.meta, .muted, h2, .note, small)) {
			color: var(--text-secondary);
		}

		[data-view-mode='receipt'] :global(.invoice) {
			padding: 1.25rem;
		}
	}

	[data-view-mode='receipt'] :global(.invoice .parties) {
		grid-template-columns: 1fr;
	}

	[data-view-mode='receipt'] :global(.invoice :is(th, td)) {
		padding: 9px 5px;
	}

	@media print {
		.preview-area {
			height: auto;
			padding: 0;
			overflow: visible;
			background: white;
			display: block;
		}

		.preview-content-wrapper {
			max-width: none !important;
		}

		[data-view-mode='receipt'] :global(.invoice) {
			font-size: 11px;
		}
	}
</style>
