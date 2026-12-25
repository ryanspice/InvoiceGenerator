<script lang="ts">
	import type { Theme } from '$lib/invoice/types';
	import { THEME_PRESETS, applyTheme } from '$lib/invoice/theme';

	interface Props {
		theme: Theme;
		show: boolean;
	}

	let { theme = $bindable(), show = $bindable() }: Props = $props();

	function selectPreset(name: string, preset: Theme) {
		theme = JSON.parse(JSON.stringify(preset));
	}

	$effect(() => {
		if (theme) applyTheme(theme);
	});
</script>

{#if show}
	<div id="colorPanel" class="open" aria-label="Theme panel">
		<div class="cols">
			<div>
				<div class="row"><strong>Theme</strong><span></span></div>
				<div class="row">
					<label for="c_accent">Accent</label>
					<input id="c_accent" type="color" bind:value={theme.accent} />
				</div>
				<div class="row">
					<label for="c_accent2">Accent Alt</label>
					<input id="c_accent2" type="color" bind:value={theme.accent2} />
				</div>
				<div class="row">
					<label for="c_pay">Payment Accent</label>
					<input id="c_pay" type="color" bind:value={theme.payment} />
				</div>
				<div class="row">
					<label for="c_link">Link Color</label>
					<input id="c_link" type="color" bind:value={theme.link} />
				</div>
				<div class="row">
					<label for="c_bg1">BG Grad 1</label>
					<input id="c_bg1" type="color" bind:value={theme.bg1} />
				</div>
				<div class="row">
					<label for="c_bg2">BG Grad 2</label>
					<input id="c_bg2" type="color" bind:value={theme.bg2} />
				</div>
				<div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:.5rem;">
					<button class="btn primary" type="button" onclick={() => (show = false)}>Close</button>
				</div>
			</div>
			<div id="presets">
				<div class="row"><strong>Presets</strong></div>
				{#each Object.entries(THEME_PRESETS) as [name, preset] (name)}
					<button class="preset" type="button" onclick={() => selectPreset(name, preset)}>
						<div class="swatch" style="background: {preset.accent}"></div>
						<div>
							<div>{name}</div>
							<small>{preset.accent} · {preset.bg1}</small>
						</div>
					</button>
				{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	#colorPanel {
		position: fixed;
		right: 140px;
		bottom: 76px;
		z-index: 85;
		width: 520px;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 0.75rem;
		box-shadow: 0 10px 24px rgba(0, 0, 0, 0.15);
	}

	.cols {
		display: grid;
		grid-template-columns: 1fr 180px;
		gap: 0.75rem;
	}

	.row {
		display: grid;
		grid-template-columns: 120px 1fr;
		gap: 0.5rem;
		align-items: center;
		margin-bottom: 0.5rem;
	}

	#presets {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.preset {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		cursor: pointer;
		background: #fff;
		text-align: left;
		width: 100%;
		font-family: inherit;
	}

	.preset:hover {
		background: #f8fafc;
	}

	.swatch {
		width: 22px;
		height: 22px;
		border-radius: 4px;
		border: 1px solid var(--line);
	}

	.preset small {
		color: var(--muted);
		font-size: 0.75rem;
	}

	.btn {
		appearance: none;
		border: 1px solid var(--accent-2);
		background: #fff;
		color: var(--accent);
		padding: 0.5rem 0.75rem;
		border-radius: 0.5rem;
		cursor: pointer;
		font-weight: 600;
		font-size: 0.95rem;
	}

	.btn:hover {
		background: color-mix(in oklab, var(--accent-2) 12%, white);
	}

	.btn.primary {
		background: var(--accent);
		color: #fff;
		border-color: var(--accent);
	}

	@media print {
		#colorPanel {
			display: none !important;
		}
	}
</style>
