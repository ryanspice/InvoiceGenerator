export type Placement =
	'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'left' | 'right';

export interface Rect {
	top: number;
	left: number;
	right: number;
	bottom: number;
	width: number;
	height: number;
}

export interface Position {
	top: number;
	left: number;
}

export function calculatePopoverPosition(
	triggerRect: Rect,
	contentRect: Rect,
	viewportWidth: number,
	viewportHeight: number,
	placement: Placement,
	offset: number
): Position {
	let top = 0;
	let left = 0;

	// Basic positioning logic
	switch (placement) {
		case 'bottom-start':
			top = triggerRect.bottom + offset;
			left = triggerRect.left;
			break;
		case 'bottom':
			top = triggerRect.bottom + offset;
			left = triggerRect.left + (triggerRect.width - contentRect.width) / 2;
			break;
		case 'bottom-end':
			top = triggerRect.bottom + offset;
			left = triggerRect.right - contentRect.width;
			break;
		case 'top-start':
			top = triggerRect.top - contentRect.height - offset;
			left = triggerRect.left;
			break;
		case 'top':
			top = triggerRect.top - contentRect.height - offset;
			left = triggerRect.left + (triggerRect.width - contentRect.width) / 2;
			break;
		case 'top-end':
			top = triggerRect.top - contentRect.height - offset;
			left = triggerRect.right - contentRect.width;
			break;
		case 'left':
			top = triggerRect.top + (triggerRect.height - contentRect.height) / 2;
			left = triggerRect.left - contentRect.width - offset;
			break;
		case 'right':
			top = triggerRect.top + (triggerRect.height - contentRect.height) / 2;
			left = triggerRect.right + offset;
			break;
	}

	// Collision detection and adjustment
	// Check right edge
	if (left + contentRect.width > viewportWidth) {
		left = viewportWidth - contentRect.width - offset;
	}
	// Check left edge
	if (left < offset) {
		left = offset;
	}
	// Check bottom edge - flip to top if needed
	if (top + contentRect.height > viewportHeight && triggerRect.top > contentRect.height + offset) {
		// Flip to top
		top = triggerRect.top - contentRect.height - offset;
	}
	// Check top edge - flip to bottom if needed
	else if (top < 0 && viewportHeight - triggerRect.bottom > contentRect.height + offset) {
		// Flip to bottom
		top = triggerRect.bottom + offset;
	}

	return { top, left };
}
