<script lang="ts">
	interface Props {
		isFsMode: boolean;
		onConnectFS: () => void;
		isLoading?: boolean;
	}

	let { isFsMode, onConnectFS, isLoading = false }: Props = $props();

	let visible = $state(false);

	$effect(() => {
		if (!isLoading) {
			setTimeout(() => (visible = true), 100);
		}
	});
</script>

<div class="fab-container left" class:visible>
	<button
		class="fab {isFsMode ? 'connected' : ''}"
		onclick={onConnectFS}
		title={isFsMode ? 'Connected to local folder' : 'Connect local folder'}
	>
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			class="h-5 w-5"
		>
			<ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
			<path d="M3 5V19A9 3 0 0 0 21 19V5"></path>
			<path d="M3 12A9 3 0 0 0 21 12"></path>
		</svg>
		{#if isFsMode}
			<span class="status-dot"></span>
		{/if}
	</button>
</div>

<style>
	.fab-container {
		position: fixed;
		z-index: 50;
		display: flex;
		flex-direction: column-reverse; /* Bottom-up stacking */
		gap: 1rem;
		opacity: 0;
		transition: opacity 0.3s ease;
		pointer-events: none;
	}

	.fab-container.visible {
		opacity: 1;
		pointer-events: auto;
	}

	.fab-container.visible .fab {
		animation: popIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
	}

	@keyframes popIn {
		from {
			opacity: 0;
			transform: scale(0);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}

	.left {
		left: 1rem;
		bottom: 5rem; /* clear of the delete button below it */
	}

	.fab {
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 50%;
		border: 1px solid #e2e8f0;
		background: white;
		color: #475569;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		box-shadow:
			0 4px 6px -1px rgba(0, 0, 0, 0.1),
			0 2px 4px -1px rgba(0, 0, 0, 0.06);
		transition: all 0.2s;
		position: relative;
		opacity: 0;
	}

	.fab:hover {
		transform: translateY(-2px) !important;
		box-shadow:
			0 10px 15px -3px rgba(0, 0, 0, 0.1),
			0 4px 6px -2px rgba(0, 0, 0, 0.05);
	}

	.fab.connected {
		color: #059669;
		border-color: #10b981;
		background: #ecfdf5;
	}

	.status-dot {
		position: absolute;
		top: 0;
		right: 0;
		width: 10px;
		height: 10px;
		background: #10b981;
		border-radius: 50%;
		border: 2px solid white;
	}

	.w-5 {
		width: 1.25rem;
	}
	.h-5 {
		height: 1.25rem;
	}

	@media print {
		.fab-container {
			display: none;
		}
	}
</style>
