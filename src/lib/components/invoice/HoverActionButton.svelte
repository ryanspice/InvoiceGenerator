<script lang="ts">
	interface Props {
		label: string;
		downloadLabel: string;
		onMainClick: () => void;
		onDownloadClick: (e: MouseEvent) => void;
		icon?: import('svelte').Snippet;
	}

	let { label, downloadLabel, onMainClick, onDownloadClick, icon }: Props = $props();
</script>

<div class="action-container">
	<button class="btn main-btn" onclick={onMainClick}>
		<div class="content">
			{#if icon}
				{@render icon()}
			{/if}
			<span class="label">{label}</span>
		</div>
	</button>
	<button class="btn download-btn" onclick={onDownloadClick} title="Download {downloadLabel}">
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
		<span class="dl-text">{downloadLabel}</span>
	</button>
</div>

<style>
	.action-container {
		display: flex;
		position: relative;
		height: 38px;
		width: 140px; /* Fixed width for stability */
		gap: 0;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.375rem;
		border: 1px solid var(--line, #e2e8f0);
		background: var(--bg-main, white);
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-main, #1e293b);
		cursor: pointer;
		white-space: nowrap;
		overflow: hidden;
		transition: all 300ms ease-in-out;
		padding: 0;
	}

	.btn:hover {
		background: var(--bg-2, #f8fafc);
		color: var(--accent);
		border-color: var(--accent);
	}

	.main-btn {
		width: 100%;
		height: 100%;
		z-index: 2;
	}

	.download-btn {
		position: absolute;
		right: 0;
		width: 0; /* Hidden by default */
		height: 100%;
		opacity: 0;
		z-index: 1;
		background: color-mix(in srgb, var(--accent) 80%, black);
		border-left: none;
		border-top-left-radius: 0;
		border-bottom-left-radius: 0;
	}

	.content {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0 0.75rem;
	}

	.download-btn svg {
		width: 14px;
		height: 14px;
	}

	.dl-text {
		font-size: 0.75rem;
		margin-left: 4px;
	}

	/* Desktop Hover Effect */
	@media (min-width: 768px) {
		.action-container:hover .main-btn {
			width: 50%;
			border-top-right-radius: 0;
			border-bottom-right-radius: 0;
		}

		.action-container:hover .download-btn {
			width: 50%;
			opacity: 1;
		}
	}

	/* Mobile State */
	@media (max-width: 768px) {
		.action-container {
			width: auto;
			height: auto;
			flex-direction: column;
			gap: 0.5rem;
		}

		.main-btn {
			width: 100%;
			height: 38px;
			border-radius: 0.375rem;
			padding: 0 0.75rem;
		}

		.download-btn {
			position: static;
			width: 100%;
			height: 32px;
			opacity: 1;
			border-left: 1px solid #e2e8f0;
			border-radius: 0.375rem;
			background: white;
		}
	}
</style>
