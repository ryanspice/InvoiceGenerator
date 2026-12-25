<script lang="ts">
	import { onMount } from 'svelte';
	import { fade, scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { getUiSettings, saveUiSettings } from '$lib/invoice/storage';

	interface Props {
		id?: string;
		isOpen: boolean;
		onClose?: () => void;
		title: string;
		children?: import('svelte').Snippet;
		footer?: import('svelte').Snippet;
		width?: string;
		minWidth?: number;
		minHeight?: number;
		noPadding?: boolean;
	}

	let {
		id,
		isOpen = $bindable(),
		onClose,
		title,
		children,
		footer,
		width = 'var(--panel-w)',
		minWidth = 320,
		minHeight = 200,
		noPadding = false
	}: Props = $props();

	let panelEl: HTMLElement | undefined = $state();
	let isMoved = $state(false);
	let isPinned = $state(false);
	let isMaximized = $state(false);
	let position = $state({ x: 0, y: 0 });
	let size = $state<{ w: number | string; h: number | string } | null>(null);
	let restoreState: { x: number; y: number; w: number | string; h: number | string } | null = null;
	let isLoaded = false;
	let previousActiveElement: HTMLElement | null = null;
	let reducedMotion = $state(false);

	onMount(async () => {
		reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (id) {
			try {
				const settings = await getUiSettings();
				const saved = settings.modals[id];
				if (saved) {
					position = { x: saved.x, y: saved.y };
					if (saved.w && saved.h) {
						size = { w: saved.w, h: saved.h };
					}
					isMaximized = saved.isMaximized;
					isPinned = saved.isPinned;
					isMoved = true;
				}
			} catch (e) {
				console.error('Failed to load UI settings', e);
			}
		}
		isLoaded = true;
	});

	// Focus Trap Action
	function trapFocus(node: HTMLElement) {
		previousActiveElement = document.activeElement as HTMLElement;

		const focusableElements = node.querySelectorAll(
			'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
		);
		const first = focusableElements[0] as HTMLElement;
		const last = focusableElements[focusableElements.length - 1] as HTMLElement;

		if (first) first.focus();
		else node.focus();

		function handleTrap(e: KeyboardEvent) {
			if (e.key === 'Tab') {
				if (e.shiftKey) {
					if (document.activeElement === first) {
						last.focus();
						e.preventDefault();
					}
				} else {
					if (document.activeElement === last) {
						first.focus();
						e.preventDefault();
					}
				}
			}
		}

		window.addEventListener('keydown', handleTrap);

		return {
			destroy() {
				window.removeEventListener('keydown', handleTrap);
				if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
					previousActiveElement.focus();
				}
			}
		};
	}

	let saveTimeout: ReturnType<typeof setTimeout>;
	function persist() {
		if (!id || !isLoaded) return;
		clearTimeout(saveTimeout);
		saveTimeout = setTimeout(async () => {
			try {
				const settings = await getUiSettings();
				settings.modals[id!] = {
					x: position.x,
					y: position.y,
					w: size?.w || width,
					h: size?.h || 'auto',
					isMaximized,
					isPinned
				};
				await saveUiSettings(settings);
			} catch (e) {
				console.error('Failed to save UI settings', e);
			}
		}, 500);
	}

	$effect(() => {
		if (isLoaded && id) {
			// Track dependencies
			void [position.x, position.y, size?.w, size?.h, isMaximized, isPinned];
			persist();
		}
	});

	$effect(() => {
		if (!isOpen) {
			// Reset state on close ONLY if not pinned?
			// Wait, if we persist, we probably want to remember state even after close?
			// The user said "store the positions and sizes".
			// If I close and reopen, I expect it to be where I left it.
			// But the current logic resets state on close.
			// "Reset state on close" in line 33 was:
			// isMoved = false; isPinned = false; ...
			// If I want persistence, I should NOT reset these if I have an ID.

			if (!id) {
				isMoved = false;
				isPinned = false;
				isMaximized = false;
				size = null;
				restoreState = null;
			}
		}
	});

	function close() {
		if (isPinned) return;
		if (onClose) {
			onClose();
		} else {
			isOpen = false;
		}
	}

	function toggleMaximize() {
		if (!panelEl) return;

		if (isMaximized) {
			// Restore
			isMaximized = false;
			if (restoreState) {
				position.x = restoreState.x;
				position.y = restoreState.y;
				size = { w: restoreState.w, h: restoreState.h };
				isMoved = true;
			} else {
				isMoved = false;
				size = null;
			}
		} else {
			// Maximize
			const rect = panelEl.getBoundingClientRect();
			restoreState = {
				x: position.x,
				y: position.y,
				w: size?.w || rect.width,
				h: size?.h || rect.height
			};
			isMaximized = true;
			isMoved = false;
			size = null;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && isOpen && !isPinned) {
			close();
		}
	}

	function startDrag(e: MouseEvent) {
		if (!panelEl || isMaximized) return;
		if ((e.target as HTMLElement).closest('button, .resize-handle')) return;

		e.preventDefault();

		if (!isMoved) {
			const rect = panelEl.getBoundingClientRect();
			position.x = rect.left;
			position.y = rect.top;
			if (!size) {
				size = { w: rect.width, h: rect.height };
			}
			isMoved = true;
		}

		const startX = e.clientX;
		const startY = e.clientY;
		const startLeft = position.x;
		const startTop = position.y;

		function onMove(e: MouseEvent) {
			const dx = e.clientX - startX;
			const dy = e.clientY - startY;
			position.x = startLeft + dx;
			position.y = startTop + dy;
		}

		function onUp() {
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
		}

		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp);
	}

	function startResize(e: MouseEvent, dir: string) {
		if (!panelEl || isMaximized) return;
		e.preventDefault();
		e.stopPropagation();

		const startX = e.clientX;
		const startY = e.clientY;
		const startRect = panelEl.getBoundingClientRect();

		// Ensure we have absolute positioning/sizing set if not already
		if (!isMoved) {
			position.x = startRect.left;
			position.y = startRect.top;
			isMoved = true;
		}
		if (!size) {
			size = { w: startRect.width, h: startRect.height };
		}
		const startLeft = position.x;
		const startTop = position.y;
		const startW = startRect.width;
		const startH = startRect.height;

		function onMove(e: MouseEvent) {
			const dx = e.clientX - startX;
			const dy = e.clientY - startY;
			const shift = e.shiftKey;

			let newW = startW;
			let newH = startH;
			let newX = startLeft;
			let newY = startTop;

			// Handle Horizontal
			if (dir.includes('e')) {
				if (shift && (dir === 'e' || dir === 'w')) {
					// Symmetric resize from right
					newW = Math.max(minWidth, startW + dx * 2);
					newX = startLeft - dx;
				} else {
					newW = Math.max(minWidth, startW + dx);
				}
			} else if (dir.includes('w')) {
				if (shift && (dir === 'e' || dir === 'w')) {
					// Symmetric resize from left
					newW = Math.max(minWidth, startW - dx * 2);
					newX = startLeft + dx;
				} else {
					newW = Math.max(minWidth, startW - dx);
					newX = startLeft + (startW - newW);
				}
			}

			// Handle Vertical
			if (dir.includes('s')) {
				newH = Math.max(minHeight, startH + dy);
			} else if (dir.includes('n')) {
				newH = Math.max(minHeight, startH - dy);
				newY = startTop + (startH - newH);
			}

			size = { w: newW, h: newH };
			position.x = newX;
			position.y = newY;
		}

		function onUp() {
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
		}

		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp);
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
	<div
		class="modal-backdrop {isPinned ? 'pinned' : ''}"
		onclick={close}
		transition:fade={{ duration: 150 }}
		aria-hidden="true"
	></div>

	<div
		bind:this={panelEl}
		use:trapFocus
		class="modal-panel {isMoved ? 'moved' : ''} {isMaximized ? 'maximized' : ''}"
		transition:scale={{ start: 0.95, duration: reducedMotion ? 0 : 150, easing: cubicOut }}
		role="dialog"
		aria-modal="true"
		aria-labelledby="modal-title"
		tabindex="-1"
		style:width={!isMaximized && size ? `${size.w}px` : !isMaximized ? width : undefined}
		style:height={!isMaximized && size ? `${size.h}px` : undefined}
		style:min-width={!isMaximized ? `min(${minWidth}px, 95vw)` : undefined}
		style:min-height={!isMaximized ? `${minHeight}px` : undefined}
		style:left={!isMaximized && isMoved ? `${position.x}px` : undefined}
		style:top={!isMaximized && isMoved ? `${position.y}px` : undefined}
	>
		<div class="modal-header" onmousedown={startDrag} role="presentation">
			<h2 id="modal-title">{title}</h2>
			<div class="header-actions">
				<button
					class="icon-btn maximize-btn"
					onclick={toggleMaximize}
					title={isMaximized ? 'Restore' : 'Maximize'}
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						class="h-4 w-4"
					>
						{#if isMaximized}
							<path
								d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"
							></path>
						{:else}
							<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
							<path d="M15 3v6h6M9 21v-6H3"></path>
						{/if}
					</svg>
				</button>
				<button
					class="icon-btn pin-btn {isPinned ? 'active' : ''}"
					onclick={() => (isPinned = !isPinned)}
					title={isPinned ? 'Unpin modal' : 'Pin modal (prevents closing)'}
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						class="h-4 w-4"
					>
						{#if isPinned}
							<path
								d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"
								transform="rotate(-45 12 12) scale(0.8) translate(4 4)"
							></path>
							<circle cx="12" cy="7" r="4"></circle>
							<line x1="5" y1="5" x2="19" y2="19"></line>
						{:else}
							<path d="M7 2l5 5 5-5 5 5-5 5-5-5-5 5z"></path>
							<path d="M12 12v10"></path>
						{/if}
					</svg>
				</button>
				<button
					class="close-btn"
					onclick={() => {
						isPinned = false;
						close();
					}}
					aria-label="Close modal"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="h-5 w-5"
						viewBox="0 0 20 20"
						fill="currentColor"
					>
						<path
							fill-rule="evenodd"
							d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
							clip-rule="evenodd"
						/>
					</svg>
				</button>
			</div>
		</div>
		<div class="body {noPadding ? 'no-padding' : ''}">
			{@render children?.()}
		</div>
		{#if footer}
			<footer class="footer">
				{@render footer()}
			</footer>
		{/if}

		<div class="resize-handle n" role="presentation" onmousedown={(e) => startResize(e, 'n')}></div>
		<div class="resize-handle s" role="presentation" onmousedown={(e) => startResize(e, 's')}></div>
		<div class="resize-handle e" role="presentation" onmousedown={(e) => startResize(e, 'e')}></div>
		<div class="resize-handle w" role="presentation" onmousedown={(e) => startResize(e, 'w')}></div>
		<div
			class="resize-handle ne"
			role="presentation"
			onmousedown={(e) => startResize(e, 'ne')}
		></div>
		<div
			class="resize-handle nw"
			role="presentation"
			onmousedown={(e) => startResize(e, 'nw')}
		></div>
		<div
			class="resize-handle se"
			role="presentation"
			onmousedown={(e) => startResize(e, 'se')}
		></div>
		<div
			class="resize-handle sw"
			role="presentation"
			onmousedown={(e) => startResize(e, 'sw')}
		></div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		top: 0;
		left: 0;
		width: 100vw;
		height: 100vh;
		background: rgba(0, 0, 0, 0.4);
		backdrop-filter: blur(4px);
		z-index: 999;
		transition:
			background 0.2s,
			backdrop-filter 0.2s;
	}

	.modal-backdrop.pinned {
		background: rgba(0, 0, 0, 0);
		backdrop-filter: none;
		pointer-events: none;
	}

	.modal-panel {
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		background: var(--bg-main, white);
		border-radius: 1rem;
		box-shadow:
			0 20px 25px -5px rgba(0, 0, 0, 0.1),
			0 10px 10px -5px rgba(0, 0, 0, 0.04),
			0 0 0 1px rgba(0, 0, 0, 0.05);
		width: var(--panel-w, 420px);
		max-width: 95vw;
		max-height: 90vh;
		display: flex;
		flex-direction: column;
		z-index: 1000;
		color: var(--text-main, #1e293b);
		border: 1px solid var(--line, transparent);
		outline: none;
	}

	.modal-panel.moved {
		transform: none;
	}

	.modal-panel.maximized {
		top: 0 !important;
		left: 0 !important;
		transform: none !important;
		width: 100vw !important;
		height: 100vh !important;
		max-width: none !important;
		max-height: none !important;
		border-radius: 0;
	}

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 1rem 1.5rem;
		border-bottom: 1px solid var(--line, #f1f5f9);
		cursor: grab;
	}

	.modal-header:active {
		cursor: grabbing;
	}

	.modal-header h2 {
		margin: 0;
		font-size: 1.125rem;
		font-weight: 600;
		color: #1e293b;
	}

	.header-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.25rem;
		border: none;
		background: transparent;
		color: var(--text-muted, #94a3b8);
		cursor: pointer;
		border-radius: 0.25rem;
		transition: all 0.2s;
	}

	.icon-btn:hover {
		background: var(--bg-2, #f1f5f9);
		color: var(--text-main, #1e293b);
	}

	.pin-btn.active {
		color: var(--accent, #10b981);
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}

	.close-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.25rem;
		border: none;
		background: transparent;
		color: #94a3b8;
		cursor: pointer;
		border-radius: 0.25rem;
		transition: all 0.2s;
	}

	.close-btn:hover {
		background: #f1f5f9;
		color: #ef4444;
	}

	.body {
		flex: 1;
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		padding: 1.5rem;
	}

	.body.no-padding {
		padding: 0;
	}

	.footer {
		padding: 1rem 1.5rem;
		border-top: 1px solid #f1f5f9;
		background: #f8fafc;
		border-bottom-left-radius: 1rem;
		border-bottom-right-radius: 1rem;
	}

	.modal-panel.maximized .footer {
		border-radius: 0;
	}

	.resize-handle {
		position: absolute;
		z-index: 10;
	}

	.resize-handle.n {
		top: 0;
		left: 0;
		right: 0;
		height: 6px;
		cursor: ns-resize;
	}
	.resize-handle.s {
		bottom: 0;
		left: 0;
		right: 0;
		height: 6px;
		cursor: ns-resize;
	}
	.resize-handle.e {
		top: 0;
		right: 0;
		bottom: 0;
		width: 6px;
		cursor: ew-resize;
	}
	.resize-handle.w {
		top: 0;
		left: 0;
		bottom: 0;
		width: 6px;
		cursor: ew-resize;
	}

	.resize-handle.ne {
		top: 0;
		right: 0;
		width: 12px;
		height: 12px;
		cursor: nesw-resize;
		z-index: 11;
	}
	.resize-handle.nw {
		top: 0;
		left: 0;
		width: 12px;
		height: 12px;
		cursor: nwse-resize;
		z-index: 11;
	}
	.resize-handle.se {
		bottom: 0;
		right: 0;
		width: 12px;
		height: 12px;
		cursor: nwse-resize;
		z-index: 11;
	}
	.resize-handle.sw {
		bottom: 0;
		left: 0;
		width: 12px;
		height: 12px;
		cursor: nesw-resize;
		z-index: 11;
	}

	/* Fallback button styling in case global styles are lost */
	:global(.footer .btn) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 1rem;
		border-radius: 0.375rem;
		font-weight: 500;
		font-size: 0.875rem;
		cursor: pointer;
		transition: all 0.2s;
		border: 1px solid #e2e8f0;
		background: white;
		color: #475569;
		white-space: nowrap;
	}

	:global(.footer .btn:hover) {
		background: #f1f5f9;
		border-color: #cbd5e1;
	}

	:global(.footer .btn.primary) {
		background: #3b82f6;
		color: white;
		border-color: #3b82f6;
	}

	:global(.footer .btn.primary:hover) {
		background: #2563eb;
		border-color: #2563eb;
	}

	:global(.footer .btn.danger) {
		background: white;
		color: #ef4444;
		border-color: #fecaca;
	}

	:global(.footer .btn.danger:hover) {
		background: #fef2f2;
		border-color: #fca5a5;
	}

	:global(.footer .btn.ghost) {
		background: transparent;
		border-color: transparent;
		color: #64748b;
	}

	:global(.footer .btn.ghost:hover) {
		background: #f1f5f9;
		color: #1e293b;
	}
</style>
