<script lang="ts">
	interface Toast {
		id: number;
		message: string;
		type: 'ok' | 'err' | 'loading';
	}

	let { items = $bindable([]) }: { items: Toast[] } = $props();
</script>

<div class="toasts" aria-live="polite" aria-atomic="true">
	{#each items as toast (toast.id)}
		<div class="toast" class:err={toast.type === 'err'} class:loading={toast.type === 'loading'}>
			{#if toast.type === 'loading'}
				<svg class="spinner" viewBox="0 0 50 50">
					<circle cx="25" cy="25" r="20" fill="none" stroke="currentColor" stroke-width="5"
					></circle>
				</svg>
			{/if}
			{toast.message}
		</div>
	{/each}
</div>

<style>
	.toasts {
		position: fixed;
		left: 50%;
		transform: translateX(-50%);
		bottom: 20px;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		z-index: 90;
		pointer-events: none;
	}

	.toast {
		background: var(--accent);
		color: #fff;
		padding: 0.6rem 0.8rem;
		border-radius: 0.5rem;
		box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
		pointer-events: auto;
		animation: toast-in 0.3s ease-out;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.toast.err {
		background: #7f1d1d;
	}

	.toast.loading {
		background: #2d3748; /* Dark grey for neutral loading state */
	}

	.spinner {
		width: 1rem;
		height: 1rem;
		animation: spin 1s linear infinite;
	}

	.spinner circle {
		stroke-dasharray: 80;
		stroke-dashoffset: 60;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes toast-in {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media print {
		.toasts {
			display: none !important;
		}
	}
</style>
