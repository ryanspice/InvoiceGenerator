<script lang="ts">
	import { onMount } from 'svelte';
	import Modal from '../common/Modal.svelte';
	import { KEY_TEMPLATES, upgrade } from '$lib/invoice/storage';
	import type { TemplateMap } from '$lib/invoice/types';

	interface Props {
		isOpen: boolean;
		onImport: (templates: TemplateMap) => void;
		onConnectFS: () => void;
		isFsMode: boolean;
	}

	let { isOpen = $bindable(), onImport, onConnectFS, isFsMode }: Props = $props();

	const KEY_PREFIX = 'invoiceTemplates_';
	const KEY_IMPORT_SEEN = 'invoice_import_seen';

	interface LegacyStore {
		key: string;
		data: TemplateMap;
		count: number;
	}

	// Raw: the stored templates are copied with structuredClone, which rejects reactive objects
	let foundStores = $state.raw<LegacyStore[]>([]);
	let isLoading = $state(true);

	function findLegacyStores(): LegacyStore[] {
		const found: LegacyStore[] = [];
		if (typeof localStorage === 'undefined') return found;

		for (let i = 0; i < localStorage.length; i++) {
			const k = localStorage.key(i);
			if (!k) continue;
			// Find keys that start with prefix but are NOT the current one (unless we want to allow re-importing current local to FS)
			if (k.startsWith(KEY_PREFIX) && k !== KEY_TEMPLATES) {
				try {
					const raw = localStorage.getItem(k);
					if (!raw) continue;
					const obj = JSON.parse(raw);
					if (obj && typeof obj === 'object') {
						const count = Object.keys(obj).length;
						found.push({ key: k, data: obj, count });
					}
				} catch {
					/* ignore */
				}
			}
		}
		return found;
	}

	function uniqueId(seed: string, currentTemplates: TemplateMap): string {
		let id = (seed || 'tpl')
			.toLowerCase()
			.replace(/\s+/g, '-')
			.replace(/[^a-z0-9-]/g, '');
		if (!id) id = 'tpl';
		const base = id;
		let n = 1;
		while (currentTemplates[id]) {
			id = base + '-' + ++n;
		}
		return id;
	}

	function convert(data: TemplateMap, taken: TemplateMap = {}): TemplateMap {
		const out: TemplateMap = {};
		for (const [id, tpl] of Object.entries(data)) {
			if (!tpl?.state) continue;
			const entry = upgrade(tpl);
			out[uniqueId(id, { ...taken, ...out })] = {
				...entry,
				name: `${tpl.name || id} (imported)`,
				deletable: true,
				snapshot: structuredClone(entry.state),
				updatedAt: Date.now()
			};
		}
		return out;
	}

	function handleImportStore(store: LegacyStore) {
		onImport(convert(store.data));
		// Remove from list after import
		foundStores = foundStores.filter((s) => s.key !== store.key);
	}

	function handleImportAll() {
		let all: TemplateMap = {};
		for (const store of foundStores) all = { ...all, ...convert(store.data, all) };
		onImport(all);
		foundStores = [];
		isOpen = false;
	}

	function dismiss() {
		localStorage.setItem(KEY_IMPORT_SEEN, '1');
		isOpen = false;
	}

	onMount(() => {
		foundStores = findLegacyStores();
		isLoading = false;
	});
</script>

<Modal bind:isOpen id="import" title="Import & Storage" width="500px">
	<div class="space-y-6 p-4">
		<!-- Folder Connection Section -->
		<section class="space-y-3">
			<h3 class="flex items-center gap-2 text-lg font-semibold">
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="h-5 w-5 text-blue-500"
				>
					<path
						d="m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2"
					></path>
				</svg>
				Local Folder Storage
			</h3>
			<p class="text-sm text-slate-500">
				Connect a folder on your computer to save templates as JSON files. This is more permanent
				than browser storage.
			</p>

			<div class="flex items-center gap-3">
				{#if isFsMode}
					<div
						class="flex-1 rounded border border-green-200 bg-green-50 p-2 text-sm text-green-700"
					>
						Connected to local folder
					</div>
					<button class="btn ghost text-red-600" onclick={onConnectFS}> Disconnect </button>
				{:else}
					<button
						class="btn primary flex w-full items-center justify-center gap-2"
						onclick={onConnectFS}
					>
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							class="h-4 w-4"
						>
							<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
							<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
						</svg>
						Connect Local Folder
					</button>
				{/if}
			</div>
		</section>

		<hr class="border-slate-100" />

		<!-- Legacy Import Section -->
		<section class="space-y-3">
			<h3 class="flex items-center gap-2 text-lg font-semibold">
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					class="h-5 w-5 text-amber-500"
				>
					<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
					<path d="M3 3v5h5"></path>
					<path d="M12 7v5l4 2"></path>
				</svg>
				Import Previous Sessions
			</h3>

			{#if isLoading}
				<div class="py-8 text-center text-slate-400">Searching for legacy data...</div>
			{:else}
				<div id="importIntro" class="mb-4 text-sm text-slate-500">
					{#if foundStores.length > 0}
						We found older saved invoice data in your browser. You can import these templates into
						your current session.
					{:else}
						No previous browser sessions were detected.
					{/if}
				</div>

				<div class="max-h-[300px] space-y-3 overflow-y-auto pr-2">
					{#each foundStores as store (store.key)}
						<div class="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
							<div class="flex items-start justify-between">
								<div>
									<div class="font-medium text-slate-800">{store.key}</div>
									<div class="text-xs text-slate-500">{store.count} template(s)</div>
								</div>
								<button class="btn small ghost" onclick={() => handleImportStore(store)}>
									Import
								</button>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	</div>

	{#snippet footer()}
		<div class="flex w-full justify-between">
			<button class="btn ghost" onclick={dismiss}> Don't ask again </button>
			{#if foundStores.length > 0}
				<button class="btn primary" onclick={handleImportAll}> Import All </button>
			{/if}
		</div>
	{/snippet}
</Modal>
