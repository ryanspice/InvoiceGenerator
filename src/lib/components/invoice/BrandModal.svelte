<script lang="ts">
	import type { InvoiceState } from '$lib/invoice/types';
	import Modal from '../common/Modal.svelte';

	interface Props {
		show: boolean;
		brand: InvoiceState['brand'];
		snapshot: InvoiceState;
		onSave: () => void;
	}

	let { show = $bindable(), brand = $bindable(), snapshot, onSave }: Props = $props();

	async function handleFileUpload(e: Event, key: 'logoData' | 'footerLogoData') {
		const target = e.target as HTMLInputElement;
		const file = target.files?.[0];
		if (!file) return;

		const reader = new FileReader();
		reader.onload = (ev) => {
			brand[key] = ev.target?.result as string;
		};
		reader.readAsDataURL(file);
	}

	function clearImage(key: 'logoData' | 'footerLogoData') {
		brand[key] = null;
	}

	function getIsDirty(path: keyof InvoiceState['brand']) {
		return JSON.stringify(brand[path]) !== JSON.stringify(snapshot.brand[path]);
	}
</script>

<Modal bind:isOpen={show} id="brand" title="Brand customization" width="min(600px, 96vw)">
	<div class="body-content">
		<div class="row field" data-dirty={getIsDirty('company')}>
			<label for="b_name">Brand name</label>
			<input
				id="b_name"
				type="text"
				bind:value={brand.company}
				placeholder="Company or Product name"
			/>
		</div>

		<div class="row field" data-dirty={getIsDirty('subtitle')}>
			<label for="b_sub">Subtitle / label</label>
			<input
				id="b_sub"
				type="text"
				bind:value={brand.subtitle}
				placeholder="Optional subtitle (e.g., Web & Software)"
			/>
		</div>

		<div class="row field" data-dirty={getIsDirty('markSize')}>
			<label for="b_markSize">Small logo size</label>
			<div>
				<input
					id="b_markSize"
					type="range"
					min="28"
					max="96"
					step="1"
					bind:value={brand.markSize}
				/>
				<div class="small">Size: {brand.markSize} px</div>
			</div>
		</div>

		<div class="row field" data-dirty={getIsDirty('autoMark') || getIsDirty('markText')}>
			<span class="row-label">Mark text</span>
			<div>
				<label class="checkbox-label">
					<input type="checkbox" bind:checked={brand.autoMark} /> Auto-generate from brand name
				</label>
				<input
					type="text"
					bind:value={brand.markText}
					placeholder="e.g., RS, Bl, CN"
					disabled={brand.autoMark}
				/>
				<div class="small">Auto uses initials (multi-word) or Aa pattern.</div>
			</div>
		</div>

		<div class="row field" data-dirty={getIsDirty('logoData')}>
			<label for="b_logo">Small logo (mark)</label>
			<div class="upload-area">
				<div class="thumb" class:empty={!brand.logoData}>
					{#if brand.logoData}
						<img src={brand.logoData} alt="Logo preview" />
					{:else}
						<span class="placeholder">No image</span>
					{/if}
				</div>
				<div>
					<input
						id="b_logo"
						type="file"
						accept="image/*"
						onchange={(e) => handleFileUpload(e, 'logoData')}
					/>
					<div class="actions">
						<button class="btn" type="button" onclick={() => clearImage('logoData')}
							>Clear small logo</button
						>
						<span class="small">If set, replaces initials.</span>
					</div>
				</div>
			</div>
		</div>

		<div class="row field" data-dirty={getIsDirty('footerLogoData')}>
			<label for="b_footerLogo">Footer logo (large)</label>
			<div class="upload-area">
				<div class="thumb" class:empty={!brand.footerLogoData}>
					{#if brand.footerLogoData}
						<img src={brand.footerLogoData} alt="Footer logo preview" />
					{:else}
						<span class="placeholder">No image</span>
					{/if}
				</div>
				<div>
					<input
						id="b_footerLogo"
						type="file"
						accept="image/*"
						onchange={(e) => handleFileUpload(e, 'footerLogoData')}
					/>
					<div class="actions">
						<button class="btn" type="button" onclick={() => clearImage('footerLogoData')}
							>Clear footer logo</button
						>
						<span class="small">Displayed under Payment Instructions.</span>
					</div>
				</div>
			</div>
		</div>
	</div>

	{#snippet footer()}
		<div class="footer-inner">
			<button
				class="btn danger"
				type="button"
				onclick={() => {
					if (confirm('Reset brand?')) brand = $state.snapshot(snapshot.brand);
				}}>Reset</button
			>
			<div class="footer-actions">
				<button class="btn" type="button" onclick={() => onSave()}>Save</button>
				<button
					class="btn primary"
					type="button"
					onclick={() => {
						onSave();
						show = false;
					}}>Save & Close</button
				>
			</div>
		</div>
	{/snippet}
</Modal>

<style>
	.footer-inner {
		display: flex;
		justify-content: space-between;
		width: 100%;
		align-items: center;
	}
	.footer-actions {
		display: flex;
		gap: 0.5rem;
	}
	.body-content {
		padding: 0 0.5rem;
	}
	.row.field {
		display: grid;
		grid-template-columns: 140px 1fr;
		gap: 0.5rem;
		align-items: center;
		margin: 0.75rem 0;
	}
	.checkbox-label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.35rem;
		font-size: 0.9rem;
	}
	.upload-area {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.thumb {
		width: 64px;
		height: 64px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: #f8fafc;
		display: grid;
		place-items: center;
		overflow: hidden;
	}
	.thumb.empty {
		background: repeating-linear-gradient(45deg, #f3f4f6 0 10px, #eef2f7 10px 20px);
	}
	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.actions {
		margin-top: 0.35rem;
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	.small {
		font-size: 0.8rem;
		color: #64748b;
	}
</style>
