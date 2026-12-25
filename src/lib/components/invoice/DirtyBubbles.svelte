<script lang="ts">
	interface Props {
		settingsCount: number;
		profileCount: number;
		brandCount: number;
	}

	let { settingsCount, profileCount, brandCount }: Props = $props();

	function randomizeRock() {
		const dur = (Math.random() * 2 + 2.2).toFixed(2);
		const delay = (-Math.random() * 2).toFixed(2);
		return `animation: rock ${dur}s ease-in-out ${delay}s infinite`;
	}
</script>

{#if profileCount > 0}
	<div id="badgeProfile" class="bubble" style={randomizeRock()}>
		{profileCount}
	</div>
{/if}

{#if settingsCount > 0}
	<div id="badgeSettings" class="bubble" style={randomizeRock()}>
		{settingsCount}
	</div>
{/if}

{#if brandCount > 0}
	<div id="badgeBrand" class="bubble" style={randomizeRock()}>
		{brandCount}
	</div>
{/if}

<style>
	.bubble {
		position: fixed;
		z-index: 56;
		min-width: 20px;
		height: 20px;
		padding: 0 6px;
		border-radius: 999px;
		background: #111827;
		color: #fff;
		font-size: 0.72rem;
		line-height: 20px;
		text-align: center;
		font-weight: 800;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
		transform-origin: 50% 60%;
	}

	/* FAB Stack positioning (bottom to top):
	   Save FAB: 16px (has inline badge)
	   Brand FAB: 16 + 48 + 12 = 76px
	   Profile FAB: 76 + 48 + 12 = 136px
	   Color FAB: 136 + 48 + 12 = 196px (special positioning)
	   Items FAB: 196 + 48 + 12 = 256px
	   Gear FAB: 256 + 48 + 12 = 316px */

	#badgeSettings {
		bottom: 316px; /* Gear FAB position */
		right: 4px;
		background: #111827;
	}

	#badgeProfile {
		bottom: 136px; /* Profile FAB position */
		right: 4px;
		background: #0ea5e9;
	}

	#badgeBrand {
		bottom: 76px; /* Brand FAB position */
		right: 4px;
		background: #16a34a;
	}

	@keyframes rock {
		0% {
			transform: translateY(0) rotate(-4deg);
		}
		50% {
			transform: translateY(-1px) rotate(4deg);
		}
		100% {
			transform: translateY(0) rotate(-4deg);
		}
	}

	@media print {
		.bubble {
			display: none !important;
		}
	}
</style>
