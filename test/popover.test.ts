import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	calculatePopoverPosition,
	type Rect
} from '../src/routes/invoice/templates/popoverLogic.ts';

describe('Popover Logic', () => {
	const viewportWidth = 1024;
	const viewportHeight = 768;
	const offset = 4;

	// Helper to create rect
	const createRect = (x: number, y: number, w: number, h: number): Rect => ({
		left: x,
		top: y,
		right: x + w,
		bottom: y + h,
		width: w,
		height: h
	});

	const contentRect = createRect(0, 0, 200, 300);

	describe('Placement: bottom-start', () => {
		it('should position below trigger aligned left', () => {
			const triggerRect = createRect(100, 100, 100, 40);
			const pos = calculatePopoverPosition(
				triggerRect,
				contentRect,
				viewportWidth,
				viewportHeight,
				'bottom-start',
				offset
			);

			assert.equal(pos.top, 144); // 100 + 40 + 4
			assert.equal(pos.left, 100);
		});

		it('should flip to top if hitting bottom edge', () => {
			const triggerRect = createRect(100, 700, 100, 40); // Near bottom (768)
			const pos = calculatePopoverPosition(
				triggerRect,
				contentRect,
				viewportWidth,
				viewportHeight,
				'bottom-start',
				offset
			);

			assert.equal(pos.top, 396); // 700 - 300 - 4
			assert.equal(pos.left, 100);
		});

		it('should shift left if hitting right edge', () => {
			const triggerRect = createRect(900, 100, 100, 40); // Near right (1024)
			const pos = calculatePopoverPosition(
				triggerRect,
				contentRect,
				viewportWidth,
				viewportHeight,
				'bottom-start',
				offset
			);

			assert.equal(pos.left, 820); // 1024 - 200 - 4
		});
	});

	describe('Placement: top', () => {
		it('should position above trigger centered', () => {
			const triggerRect = createRect(100, 400, 100, 40);
			const pos = calculatePopoverPosition(
				triggerRect,
				contentRect,
				viewportWidth,
				viewportHeight,
				'top',
				offset
			);

			assert.equal(pos.top, 96); // 400 - 300 - 4
			assert.equal(pos.left, 50); // 100 + (100-200)/2 = 50
		});
	});

	// Add more test cases as needed
});
