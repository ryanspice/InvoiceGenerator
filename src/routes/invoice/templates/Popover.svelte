<script lang="ts">
	import { activePopover } from './popoverStore';
	import type { Placement } from './popoverLogic';

	interface Props {
		open?: boolean;
		placement?: Placement;
		offset?: number;
		class?: string;
		trigger?: import('svelte').Snippet;
		children?: import('svelte').Snippet;
		onClose?: () => void;
	}

	let {
		open = $bindable(false),
		placement = 'bottom-start',
		offset = 4,
		class: className = '',
		trigger,
		children,
		onClose
	}: Props = $props();

	let triggerNode: HTMLElement | undefined = $state();

	$effect(() => {
		if (open && triggerNode && children) {
			activePopover.open({
				triggerNode,
				content: children,
				placement,
				offset,
				onClose: () => {
					open = false;
					onClose?.();
				}
			});

			return () => {
				activePopover.close(triggerNode);
			};
		}
	});
</script>

<div class="popover-wrapper {className}" bind:this={triggerNode}>
	{#if trigger}
		{@render trigger()}
	{/if}
</div>

<style>
	.popover-wrapper {
		display: inline-block;
		position: relative;
	}
</style>
