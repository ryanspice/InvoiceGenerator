<script lang="ts">
	import type { Profile, InvoiceState } from '$lib/invoice/types';
	import Modal from '../common/Modal.svelte';

	interface Props {
		show: boolean;
		profile: Profile;
		snapshot: InvoiceState;
		onSave: () => void;
	}

	let { show = $bindable(), profile = $bindable(), snapshot, onSave }: Props = $props();

	function getIsDirty(path: string) {
		const cur = getByPath(profile, path);
		const snap = getByPath(snapshot.seller, path);
		return JSON.stringify(cur) !== JSON.stringify(snap);
	}

	function isRecord(value: unknown): value is Record<string, unknown> {
		return typeof value === 'object' && value !== null;
	}

	function getByPath(obj: unknown, path: string) {
		try {
			const segs = path.split('.');
			let k: unknown = obj;
			for (const s of segs) {
				if (!isRecord(k)) return undefined;
				k = k[s];
			}
			return k;
		} catch {
			return undefined;
		}
	}
</script>

<Modal bind:isOpen={show} id="profile" title="Your Profile" width="min(520px, 96vw)">
	<div class="body-content">
		<div class="field-row">
			<div class="field" data-dirty={getIsDirty('company')}>
				<label for="p_company">Company</label>
				<input id="p_company" type="text" bind:value={profile.company} />
			</div>
			<div class="field" data-dirty={getIsDirty('corpNo')}>
				<label for="p_corp">Corporation #</label>
				<input id="p_corp" type="text" bind:value={profile.corpNo} />
			</div>
		</div>
		<div class="field-row">
			<div class="field" data-dirty={getIsDirty('name')}>
				<label for="p_name">Contact name</label>
				<input id="p_name" type="text" bind:value={profile.name} />
			</div>
			<div class="field" data-dirty={getIsDirty('taxNumber')}>
				<label for="p_tax">HST/GST # (if registered)</label>
				<input id="p_tax" type="text" bind:value={profile.taxNumber} />
			</div>
		</div>
		<div class="field-row">
			<div class="field" data-dirty={getIsDirty('email')}>
				<label for="p_email">Email</label>
				<input id="p_email" type="email" bind:value={profile.email} />
			</div>
			<div class="field" data-dirty={getIsDirty('phone')}>
				<label for="p_phone">Phone</label>
				<input id="p_phone" type="tel" bind:value={profile.phone} />
			</div>
		</div>
		<div class="field" data-dirty={getIsDirty('street')}>
			<label for="p_street">Street</label>
			<input id="p_street" type="text" bind:value={profile.street} />
		</div>
		<div class="field-row">
			<div class="field" data-dirty={getIsDirty('city')}>
				<label for="p_city">City</label>
				<input id="p_city" type="text" bind:value={profile.city} />
			</div>
			<div class="field" data-dirty={getIsDirty('prov')}>
				<label for="p_prov">Province</label>
				<input id="p_prov" type="text" bind:value={profile.prov} />
			</div>
		</div>
		<div class="field" data-dirty={getIsDirty('postal')}>
			<label for="p_postal">Postal Code</label>
			<input id="p_postal" type="text" bind:value={profile.postal} />
		</div>
		<div class="small">
			Edits here apply to the current invoice immediately and count as unsaved changes.
		</div>
	</div>

	{#snippet footer()}
		<div class="footer-inner">
			<button
				class="btn danger"
				type="button"
				onclick={() => {
					if (confirm('Reset profile?')) profile = $state.snapshot(snapshot.seller);
				}}>Reset Profile</button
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
	.small {
		margin-top: 1rem;
		font-size: 0.85rem;
		color: #64748b;
	}
</style>
