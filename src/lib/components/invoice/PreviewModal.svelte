<script lang="ts">
	import Modal from '../common/Modal.svelte';

	interface Props {
		isOpen: boolean;
		type: 'html' | 'json';
		content: string;
		filename: string;
		onClose: () => void;
	}

	let { isOpen = $bindable(), type, content, filename, onClose }: Props = $props();

	let isLoading = $state(true);
	let error: string | null = $state(null);

	// Generate download URL
	function getDownloadUrl(mime: string, contentStr: string) {
		const blob = new Blob([contentStr], { type: mime });
		return URL.createObjectURL(blob);
	}

	// Timestamp for filename
	const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

	// Iframe handling for HTML
	function updateIframe(node: HTMLIFrameElement) {
		if (type !== 'html') return;
		try {
			const doc = node.contentWindow?.document;
			if (doc) {
				doc.open();
				doc.write(content);
				doc.close();
				isLoading = false;
			}
		} catch {
			error = 'Failed to render preview';
			isLoading = false;
		}
	}

	$effect(() => {
		if (isOpen) {
			isLoading = true;
			error = null;
			// For JSON, we're ready immediately
			if (type === 'json') isLoading = false;
		}
	});

	function handleDownload(ext: string, mime: string, contentStr: string) {
		const url = getDownloadUrl(mime, contentStr);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${filename}_${timestamp}.${ext}`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}

	function downloadMain() {
		const mime = type === 'html' ? 'text/html' : 'application/json';
		handleDownload(type, mime, content);
	}

	function downloadAlt() {
		if (type === 'html') {
			handleDownload('txt', 'text/plain', content);
		} else {
			handleDownload('txt', 'text/plain', content);
		}
	}
</script>

<Modal bind:isOpen id="preview-modal" title="{type.toUpperCase()} Preview" width="min(900px, 96vw)">
	<div class="preview-content">
		{#if error}
			<div class="error-state">
				<p>{error}</p>
			</div>
		{:else if type === 'html'}
			<div class="iframe-wrapper" class:loading={isLoading}>
				<iframe title="Preview" use:updateIframe onload={() => (isLoading = false)}></iframe>
				{#if isLoading}
					<div class="loader">Generating preview...</div>
				{/if}
			</div>
		{:else}
			<div class="json-wrapper">
				<pre><code>{content}</code></pre>
			</div>
		{/if}
	</div>

	{#snippet footer()}
		<div class="footer-actions">
			<div class="file-info">
				<span class="filename">{filename}_{timestamp}.{type}</span>
			</div>
			<div class="buttons">
				<button class="btn secondary" onclick={onClose}>Close</button>

				<div class="download-group">
					<button class="btn primary download-btn" onclick={downloadMain}>
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2 2v-4"></path>
							<polyline points="7 10 12 15 17 10"></polyline>
							<line x1="12" y1="15" x2="12" y2="3"></line>
						</svg>
						Download .{type}
					</button>
					<button class="btn secondary download-alt" onclick={downloadAlt} title="Download as text">
						.txt
					</button>
				</div>
			</div>
		</div>
	{/snippet}
</Modal>

<style>
	/* ... existing styles ... */
	.preview-content {
		height: 60vh;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		border-radius: 0.375rem;
		overflow: hidden;
		position: relative;
	}

	.iframe-wrapper {
		width: 100%;
		height: 100%;
		position: relative;
	}

	iframe {
		width: 100%;
		height: 100%;
		border: none;
		background: white;
	}

	.json-wrapper {
		width: 100%;
		height: 100%;
		overflow: auto;
		padding: 1rem;
		background: #1e293b;
		color: #e2e8f0;
	}

	pre {
		margin: 0;
		font-family: 'Menlo', 'Monaco', 'Courier New', monospace;
		font-size: 0.875rem;
	}

	.loader {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(255, 255, 255, 0.8);
		color: #64748b;
		font-weight: 500;
	}

	.error-state {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: #ef4444;
	}

	.footer-actions {
		display: flex;
		justify-content: space-between;
		align-items: center;
		width: 100%;
	}

	.file-info {
		font-size: 0.875rem;
		color: #64748b;
	}

	.filename {
		font-weight: 600;
		color: #1e293b;
	}

	.buttons {
		display: flex;
		gap: 0.75rem;
	}

	.download-group {
		display: flex;
		gap: 0;
		border-radius: 0.375rem;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
	}

	.download-group .btn {
		border-radius: 0;
	}

	.download-group .btn:first-child {
		border-top-left-radius: 0.375rem;
		border-bottom-left-radius: 0.375rem;
	}

	.download-group .btn:last-child {
		border-top-right-radius: 0.375rem;
		border-bottom-right-radius: 0.375rem;
		border-left: 1px solid rgba(0, 0, 0, 0.1);
	}

	.download-btn {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.download-btn svg {
		width: 1.25em;
		height: 1.25em;
	}

	@media (max-width: 640px) {
		.footer-actions {
			flex-direction: column;
			gap: 1rem;
			align-items: stretch;
		}

		.file-info {
			text-align: center;
		}

		.buttons {
			justify-content: stretch;
			flex-direction: column;
		}

		.buttons button {
			flex: 1;
		}

		.download-group {
			width: 100%;
		}

		.download-group .btn {
			flex: 1;
		}
	}
</style>
