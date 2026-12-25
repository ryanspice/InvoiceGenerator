import { writable } from 'svelte/store';
import type { Snippet } from 'svelte';
import type { Placement } from './popoverLogic';

export interface PopoverConfig {
	triggerNode?: HTMLElement;
	content?: Snippet;
	placement: Placement;
	offset: number;
	onClose?: () => void;
	// Context for the snippet if needed, though Svelte snippets capture their scope.
}

function createPopoverStore() {
	const { subscribe, set, update } = writable<PopoverConfig | null>(null);

	return {
		subscribe,
		open: (config: PopoverConfig) => set(config),
		close: (triggerNode?: HTMLElement) => {
			// If a triggerNode is provided, only close if it matches the current one
			update((current) => {
				if (triggerNode && current?.triggerNode !== triggerNode) {
					return current;
				}
				return null;
			});
		},
		update
	};
}

export const activePopover = createPopoverStore();
