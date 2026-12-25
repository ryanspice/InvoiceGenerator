<script lang="ts">
	interface Props {
		onOpenProfile: () => void;
		onOpenColor: () => void;
		onOpenBrand: () => void;
		onOpenSettings: () => void;
		onOpenLineItems: () => void;
		onDelete: () => void;
		deletable: boolean;
		changesCount: number;
		onOpenChanges: () => void;
		isLoading?: boolean;
	}

	let {
		onOpenProfile,
		onOpenColor,
		onOpenBrand,
		onOpenSettings,
		onOpenLineItems,
		onDelete,
		deletable,
		changesCount,
		onOpenChanges,
		isLoading = false
	}: Props = $props();

	let visible = $state(false);

	$effect(() => {
		if (!isLoading) {
			setTimeout(() => (visible = true), 100);
		}
	});
</script>

<div class="fab-container" class:visible>
	{#if changesCount > 0}
		<div class="save-fab-wrapper">
			<button
				id="saveChangesFab"
				class="fab save-fab"
				onclick={onOpenChanges}
				title="Review and Save Changes"
			>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
					<polyline points="17 21 17 13 7 13 7 21"></polyline>
					<polyline points="7 3 7 8 15 8"></polyline>
				</svg>
				<span class="label-text">Save Changes</span>
			</button>
			<span class="badge">{changesCount}</span>
		</div>
	{/if}

	{#if deletable}
		<button
			id="deleteTemplateFab"
			class="fab danger"
			onclick={onDelete}
			title="Delete current template"
		>
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<polyline points="3 6 5 6 21 6"></polyline>
				<path
					d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
				></path>
				<line x1="10" y1="11" x2="10" y2="17"></line>
				<line x1="14" y1="11" x2="14" y2="17"></line>
			</svg>
		</button>
	{/if}

	<button class="fab" id="brandBtn" onclick={onOpenBrand} aria-label="Brand">
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<rect x="3" y="7" width="18" height="13" rx="2"></rect>
			<path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
			<path d="M3 13h18"></path>
		</svg>
		<span class="label-text">Brand</span>
	</button>

	<button class="fab" id="profileBtn" onclick={onOpenProfile} aria-label="Profile">
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
			<circle cx="12" cy="7" r="4"></circle>
		</svg>
		<span class="label-text">Profile</span>
	</button>

	<button class="fab" id="colorBtn" onclick={onOpenColor} aria-label="Theme colors">
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M12 22a10 10 0 1 1 10-10c0 3-2 4-4 4h-1a2 2 0 0 0-2 2v1c0 2-1 3-3 3z"></path>
			<circle cx="7.5" cy="10.5" r="1"></circle>
			<circle cx="12" cy="7.5" r="1"></circle>
			<circle cx="16.5" cy="10.5" r="1"></circle>
		</svg>
		<span class="label-text">Colors</span>
	</button>

	<button class="fab" id="itemsBtn" onclick={onOpenLineItems} aria-label="Line Items">
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<line x1="8" y1="6" x2="21" y2="6"></line>
			<line x1="8" y1="12" x2="21" y2="12"></line>
			<line x1="8" y1="18" x2="21" y2="18"></line>
			<line x1="3" y1="6" x2="3.01" y2="6"></line>
			<line x1="3" y1="12" x2="3.01" y2="12"></line>
			<line x1="3" y1="18" x2="3.01" y2="18"></line>
		</svg>
		<span class="label-text">Items</span>
	</button>

	<button class="fab" id="gearBtn" onclick={onOpenSettings} aria-label="Invoice">
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
			<polyline points="14 2 14 8 20 8"></polyline>
			<line x1="16" y1="13" x2="8" y2="13"></line>
			<line x1="16" y1="17" x2="8" y2="17"></line>
			<polyline points="10 9 9 9 8 9"></polyline>
		</svg>
		<span class="label-text">Invoice</span>
	</button>
</div>

<style>
	.fab-container {
		position: fixed;
		bottom: 16px;
		right: 16px;
		z-index: 55;
		display: flex;
		flex-direction: column;
		gap: 12px;
		align-items: flex-end;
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

	/* Stagger animations */
	.fab-container.visible .fab:nth-child(1) {
		animation-delay: 0s;
	}
	.fab-container.visible .fab:nth-child(2) {
		animation-delay: 0.1s;
	}
	.fab-container.visible .fab:nth-child(3) {
		animation-delay: 0.2s;
	}
	.fab-container.visible .fab:nth-child(4) {
		animation-delay: 0.3s;
	}
	.fab-container.visible .fab:nth-child(5) {
		animation-delay: 0.4s;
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

	.fab {
		width: 48px;
		height: 48px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		padding: 0;
		justify-content: flex-start;
		border: 1px solid transparent;

		/* Default variables, overridden by IDs */
		--btn-bg: #fff;
		--btn-wash: color-mix(in srgb, var(--btn-bg), white 85%);
		--btn-glow: color-mix(in srgb, var(--btn-bg), white 40%);

		background: var(--btn-bg);
		color: var(--btn-wash);

		cursor: pointer;
		box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);

		/* Smooth width transition for pill expansion */
		transition:
			width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
			box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1),
			background-color 0.3s,
			color 0.3s;

		will-change: transform, width;
		transform: translateZ(0); /* Hardware acceleration */
		position: relative;
		opacity: 0; /* Hidden initially, controlled by animation */
		overflow: hidden; /* Hide text when collapsed */
	}

	.fab:hover {
		width: 140px; /* Base expansion width */
		padding-right: 16px;
		z-index: 100; /* Stack above others */
		box-shadow:
			0 0 15px var(--btn-glow),
			0 4px 6px -1px rgba(0, 0, 0, 0.1);
	}

	/* Specific widths per button for perfect fit */
	#itemsBtn:hover {
		width: 100px;
	}
	#gearBtn:hover {
		width: 115px;
	}
	#colorBtn:hover {
		width: 105px;
	}
	#profileBtn:hover {
		width: 105px;
	}
	#brandBtn:hover {
		width: 100px;
	}

	.fab svg {
		width: 22px;
		height: 22px;
		stroke: currentColor;
		filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.1));
		flex-shrink: 0;
		margin-left: 12px;
	}

	.label-text {
		opacity: 0;
		white-space: nowrap;
		margin-left: 8px;
		font-weight: 600;
		font-size: 0.9rem;
		transition: opacity 0.2s ease;
		transition-delay: 0.1s;
	}

	.fab:hover .label-text {
		opacity: 1;
	}

	.fab:active {
		transform: scale(0.96) !important;
		transition: transform 0.1s;
	}

	#itemsBtn {
		--btn-bg: #8b5cf6;
	}

	#gearBtn {
		--btn-bg: #4f46e5;
	}

	#colorBtn {
		--btn-bg: var(--accent-2);
		margin-right: 60px;
		position: absolute;
		bottom: 0;
		right: 0;
	}

	#profileBtn {
		--btn-bg: #0ea5e9;
	}

	#brandBtn {
		--btn-bg: #16a34a;
	}

	#deleteTemplateFab {
		--btn-bg: #ef4444;
		position: fixed;
		left: 16px;
		bottom: 16px;
	}

	.save-fab-wrapper {
		position: relative;
		z-index: 60;
		margin-bottom: 8px;
		display: flex;
		justify-content: flex-end;
		width: 100%;
	}

	.save-fab {
		--btn-bg: #2563eb;
		width: 48px;
		height: 48px;
		margin-bottom: 0; /* Margin moved to wrapper */
		border: 3px solid white;
	}

	.save-fab:hover {
		width: 150px; /* Wider for "Save Changes" */
		box-shadow:
			0 0 20px var(--btn-glow),
			0 8px 16px rgba(37, 99, 235, 0.3);
		transform: scale(1.05) !important;
	}

	.badge {
		position: absolute;
		top: 0;
		right: 0;
		z-index: 10;
		background: #ef4444;
		color: white;
		font-size: 0.75rem;
		font-weight: 700;
		min-width: 20px;
		height: 20px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 4px;
		border: 2px solid white;
		pointer-events: none; /* Don't block clicks to the button */
	}

	@media print {
		.fab-container {
			display: none !important;
		}
	}
</style>
