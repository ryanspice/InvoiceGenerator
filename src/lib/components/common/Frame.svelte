<script lang="ts">
	interface Props {
		src: string;
		title?: string;
		class?: string;
		hideHeader?: boolean;
		hideContainer?: boolean; // remove frame-container class and frame
		iframe?: HTMLIFrameElement | null;
	}

	let {
		src,
		title = 'Frame',
		class: className = '',
		hideHeader = false,
		hideContainer = false,
		iframe = $bindable()
	}: Props = $props();

	function openNewTab() {
		window.open(src, '_blank');
	}
</script>

<div class={hideContainer ? className + ` frame-container-free` : className + ` frame-container`}>
	{#if !hideHeader}
		<div class="frame-header">
			<span class="title">{title}</span>
			<button class="popout-btn" onclick={openNewTab} title="Open in new tab">
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="h-4 w-4"
				>
					<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
					<polyline points="15 3 21 3 21 9"></polyline>
					<line x1="10" y1="14" x2="21" y2="3"></line>
				</svg>
			</button>
		</div>
	{/if}
	<iframe bind:this={iframe} {src} {title} class="frame"></iframe>
</div>

<style>
	.frame-container {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
		flex: 1;
		border: 1px solid #e2e8f0;
		border-radius: 0.5rem;
		overflow: hidden;
		background: white;
	}

	.frame-container-free {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
		flex: 1;
		border-radius: 0;
		overflow: hidden;

		background: transparent;
		border: none;
	}

	.frame-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5rem 1rem;
		background: #f8fafc;
		border-bottom: 1px solid #e2e8f0;
	}

	.title {
		font-size: 0.875rem;
		font-weight: 600;
		color: #475569;
	}

	.popout-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.25rem;
		border: none;
		background: transparent;
		color: #64748b;
		cursor: pointer;
		border-radius: 0.25rem;
	}

	.popout-btn:hover {
		background: #e2e8f0;
		color: #1e293b;
	}

	.frame {
		flex: 1;
		width: 100%;
		height: 100%;
		border: none;
	}

	.w-4 {
		width: 1rem;
	}
	.h-4 {
		height: 1rem;
	}
</style>
