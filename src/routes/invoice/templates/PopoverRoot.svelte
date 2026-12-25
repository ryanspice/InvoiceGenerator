<script lang="ts">
	import { tick } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { activePopover } from './popoverStore';
	import { calculatePopoverPosition } from './popoverLogic';

	let contentNode: HTMLElement | undefined = $state();
	let position = $state({ top: 0, left: 0 });
	let currentConfig = $state<import('./popoverStore').PopoverConfig | null>(null);

	// Subscribe to store
	$effect(() => {
		const unsubscribe = activePopover.subscribe((config) => {
			currentConfig = config;
			if (config) {
				tick().then(updatePosition);
			}
		});
		return unsubscribe;
	});

	function updatePosition() {
		if (!currentConfig?.triggerNode || !contentNode) return;

		const triggerRect = currentConfig.triggerNode.getBoundingClientRect();
		const contentRect = contentNode.getBoundingClientRect();
		const viewportWidth = window.innerWidth;
		const viewportHeight = window.innerHeight;

		position = calculatePopoverPosition(
			triggerRect,
			contentRect,
			viewportWidth,
			viewportHeight,
			currentConfig.placement,
			currentConfig.offset
		);
	}

	function handleClickOutside(event: MouseEvent) {
		if (!currentConfig) return;

		const target = event.target as Node;
		const isClickInsideContent = contentNode?.contains(target);
		const isClickInsideTrigger = currentConfig.triggerNode?.contains(target);

		if (!isClickInsideContent && !isClickInsideTrigger) {
			currentConfig.onClose?.();
		}
	}

	function handleResize() {
		if (currentConfig) updatePosition();
	}

	function handleScroll() {
		if (currentConfig) updatePosition();
	}

	$effect(() => {
		if (currentConfig) {
			window.addEventListener('scroll', handleScroll, true);
			window.addEventListener('resize', handleResize);
			document.addEventListener('click', handleClickOutside, true);
		}

		return () => {
			window.removeEventListener('scroll', handleScroll, true);
			window.removeEventListener('resize', handleResize);
			document.removeEventListener('click', handleClickOutside, true);
		};
	});
</script>

{#if currentConfig && currentConfig.content}
	<div
		class="popover-root-content"
		bind:this={contentNode}
		style="top: {position.top}px; left: {position.left}px;"
		in:fly={{ y: -4, duration: 150 }}
		out:fade={{ duration: 100 }}
		role="dialog"
	>
		{@render currentConfig.content()}
	</div>
{/if}

<style>
	.popover-root-content {
		position: fixed;
		z-index: 9999;
		background: var(--bg-main, white);
		border-radius: 0.5rem;
		box-shadow:
			0 4px 6px -1px rgba(0, 0, 0, 0.1),
			0 2px 4px -1px rgba(0, 0, 0, 0.06);
		border: 1px solid var(--line, #e2e8f0);
		color: var(--text-main, #1e293b);
		min-width: 200px;
		max-width: 90vw;
		max-height: 300px;
		overflow-y: auto;
	}
</style>
