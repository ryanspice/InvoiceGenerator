<script lang="ts">
	import { onMount } from 'svelte';
	import { isConnected, readTextFile, setDirHandle } from '$lib/invoice/fileSystem';

	let localStorageData: Record<string, string> = $state({});
	type Row = { key: string; value: string };
	type Database = { name: string; stores: { name: string; items: Row[] }[] };
	type CacheEntry = { name: string; contents: { url: string; content: string }[] };

	let indexedDbData: Database[] = $state([]);
	let cacheData: CacheEntry[] = $state([]);
	let fsData: Record<string, string> = $state({});
	let isLoading = $state(true);
	let error: string | null = $state(null);

	const done = <T,>(request: IDBRequest<T>) =>
		new Promise<T>((resolve, reject) => {
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});

	async function readDatabase(name: string): Promise<Database> {
		const stores: Database['stores'] = [];
		const db = await done(indexedDB.open(name));
		for (const storeName of db.objectStoreNames) {
			const store = db.transaction(storeName, 'readonly').objectStore(storeName);
			const [keys, values] = await Promise.all([done(store.getAllKeys()), done(store.getAll())]);
			stores.push({
				name: storeName,
				items: keys.map((key, i) => ({ key: String(key), value: JSON.stringify(values[i]) }))
			});
		}
		db.close();
		return { name, stores };
	}

	async function refreshStorage() {
		isLoading = true;
		error = null;
		try {
			// 1. Local Storage
			const ls: Record<string, string> = {};
			for (let i = 0; i < localStorage.length; i++) {
				const key = localStorage.key(i);
				if (key) ls[key] = localStorage.getItem(key) || '';
			}
			localStorageData = ls;

			// 2. Cache Storage
			if ('caches' in window) {
				const cacheNames = await caches.keys();
				const cachesList = await Promise.all(
					cacheNames.map(async (name) => {
						const cache = await caches.open(name);
						const requests = await cache.keys();
						const contents = await Promise.all(
							requests.map(async (req) => {
								const res = await cache.match(req);
								const text = res ? await res.text() : '';
								return { url: req.url, content: text };
							})
						);
						return { name, contents };
					})
				);
				cacheData = cachesList;
			}

			// 3. IndexedDB
			if ('databases' in indexedDB) {
				const dbs = await indexedDB.databases();
				indexedDbData = await Promise.all(dbs.map((db) => readDatabase(db.name ?? '')));
			}

			// 4. File System (if connected)
			if (isConnected()) {
				const files = ['templates.json', 'ui.json'];
				const fs: Record<string, string> = {};
				for (const f of files) {
					try {
						const content = await readTextFile(f);
						if (content) fs[f] = content;
					} catch {
						// File might not exist
					}
				}
				fsData = fs;
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			isLoading = false;
		}
	}

	onMount(() => {
		// Listen for handle from parent
		const handleMessage = async (e: MessageEvent) => {
			if (e.origin === location.origin && e.data?.type === 'DIR_HANDLE') {
				setDirHandle(e.data.handle);
				await refreshStorage();
			}
		};
		window.addEventListener('message', handleMessage);

		// Request handle
		window.parent.postMessage({ type: 'REQUEST_HANDLE' }, location.origin);

		refreshStorage();

		return () => window.removeEventListener('message', handleMessage);
	});

	let selectedNode: { type: string; key: string; value: string } | null = $state(null);

	const parityMatches = $derived.by(() => {
		if (!selectedNode) return [];
		const matches: { type: string; key: string; value: string }[] = [];
		const searchKey = selectedNode.key;

		// Check LS
		if (selectedNode.type !== 'ls' && localStorageData[searchKey]) {
			matches.push({ type: 'ls', key: searchKey, value: localStorageData[searchKey] });
		}

		// Check FS
		if (selectedNode.type !== 'fs' && fsData[searchKey]) {
			matches.push({ type: 'fs', key: searchKey, value: fsData[searchKey] });
		}

		// Check Cache
		if (selectedNode.type !== 'cache') {
			for (const cache of cacheData) {
				const item = cache.contents.find(
					(c) => c.url === searchKey || c.url.endsWith('/' + searchKey)
				);
				if (item) {
					matches.push({ type: 'cache', key: item.url, value: item.content });
				}
			}
		}

		// Check IDB
		if (selectedNode.type !== 'idb') {
			for (const db of indexedDbData) {
				for (const store of db.stores) {
					const item = store.items.find((i) => i.key === searchKey);
					if (item) {
						matches.push({ type: 'idb', key: item.key, value: item.value });
					}
				}
			}
		}

		return matches;
	});

	function formatJson(str: string) {
		try {
			return JSON.stringify(JSON.parse(str), null, 2);
		} catch {
			return str;
		}
	}
</script>

<div class="storage-viewer">
	<div class="viewer-header">
		<div class="flex items-center gap-2">
			<button class="refresh-btn" onclick={refreshStorage} disabled={isLoading}>
				{isLoading ? 'Refreshing...' : '🔄 Refresh'}
			</button>
			{#if error}
				<div class="error-msg">{error}</div>
			{/if}
		</div>
		<button
			class="settings-btn"
			onclick={() => window.parent.postMessage({ type: 'OPEN_SETTINGS' }, location.origin)}
			title="Settings"
		>
			⚙️ Settings
		</button>
	</div>

	<div class="viewer-layout">
		<div class="storage-tree">
			<!-- Local Storage -->
			<div class="storage-section">
				<h3>Local Storage</h3>
				<div class="node-list">
					{#each Object.entries(localStorageData) as [key, value] (key)}
						<button
							class="node-btn"
							class:active={selectedNode?.key === key && selectedNode?.type === 'ls'}
							onclick={() => (selectedNode = { type: 'ls', key, value })}
						>
							<span class="icon">📦</span>
							<span class="name">{key}</span>
						</button>
					{/each}
				</div>
			</div>

			<!-- FS Storage -->
			{#if isConnected()}
				<div class="storage-section">
					<h3>File System</h3>
					<div class="node-list">
						{#each Object.entries(fsData) as [key, value] (key)}
							<button
								class="node-btn"
								class:active={selectedNode?.key === key && selectedNode?.type === 'fs'}
								onclick={() => (selectedNode = { type: 'fs', key, value })}
							>
								<span class="icon">📁</span>
								<span class="name">{key}</span>
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<!-- Cache Storage -->
			<div class="storage-section">
				<h3>Cache Storage</h3>
				{#each cacheData as cache (cache.name)}
					<div class="sub-section">
						<h4>{cache.name}</h4>
						<div class="node-list">
							{#each cache.contents as item (item.url)}
								<button
									class="node-btn"
									class:active={selectedNode?.key === item.url && selectedNode?.type === 'cache'}
									onclick={() =>
										(selectedNode = { type: 'cache', key: item.url, value: item.content })}
								>
									<span class="icon">🌐</span>
									<span class="name">{item.url.split('/').pop() || item.url}</span>
								</button>
							{/each}
						</div>
					</div>
				{/each}
				{#if cacheData.length === 0}
					<div class="empty">No caches found</div>
				{/if}
			</div>

			<!-- IndexedDB -->
			<div class="storage-section">
				<h3>IndexedDB</h3>
				{#each indexedDbData as db (db.name)}
					<div class="sub-section">
						<h4>{db.name}</h4>
						{#each db.stores as store (store.name)}
							<div class="sub-section pl-2">
								<h5 class="mb-1 text-sm font-bold text-gray-500">{store.name}</h5>
								<div class="node-list">
									{#each store.items as item (item.key)}
										<button
											class="node-btn"
											class:active={selectedNode?.key === item.key && selectedNode?.type === 'idb'}
											onclick={() =>
												(selectedNode = { type: 'idb', key: item.key, value: item.value })}
										>
											<span class="icon">🗄️</span>
											<span class="name">{item.key}</span>
										</button>
									{/each}
									{#if store.items.length === 0}
										<div class="pl-2 text-xs text-gray-400">Empty store</div>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				{/each}
				{#if indexedDbData.length === 0}
					<div class="empty">No databases found</div>
				{/if}
			</div>
		</div>

		<div class="content-preview">
			{#if selectedNode}
				<div class="preview-header">
					<h3>{selectedNode.key}</h3>
					<span class="badge">{selectedNode.type.toUpperCase()}</span>
				</div>
				<div class="preview-scroll">
					<pre class="content-body"><code>{formatJson(selectedNode.value)}</code></pre>

					{#if parityMatches.length > 0}
						<div class="parity-section">
							<div class="parity-header">
								<h4>Data Parity (Matches found in other layers)</h4>
							</div>
							<div class="parity-list">
								{#each parityMatches as match (match.type + match.key)}
									<div class="parity-item">
										<div class="parity-info">
											<span class="badge">{match.type.toUpperCase()}</span>
											<span class="key">{match.key}</span>
											{#if match.value === selectedNode.value}
												<span class="match-status success">✅ Content Matches</span>
											{:else}
												<span class="match-status warning">⚠️ Content Differs</span>
											{/if}
										</div>
										<details class="parity-details">
											<summary>View Content</summary>
											<pre><code>{formatJson(match.value)}</code></pre>
										</details>
									</div>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<div class="empty-state">Select a storage item to view its content</div>
			{/if}
		</div>
	</div>
</div>

<style>
	.storage-viewer {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: var(--bg-main, white);
		color: var(--text-main, #1e293b);
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			BlinkMacSystemFont,
			'Segoe UI',
			Roboto,
			'Helvetica Neue',
			Arial,
			sans-serif;
	}

	.viewer-header {
		padding: 0.75rem 1rem;
		border-bottom: 1px solid var(--line, #e2e8f0);
		display: flex;
		align-items: center;
		justify-content: space-between;
		background: var(--bg-2, #f8fafc);
	}

	.refresh-btn {
		padding: 0.4rem 0.8rem;
		background: var(--accent, #0f172a);
		color: white;
		border: none;
		border-radius: 6px;
		cursor: pointer;
		font-size: 0.85rem;
		font-weight: 500;
		transition: background 0.2s;
	}

	.refresh-btn:hover {
		background: color-mix(in srgb, var(--accent) 80%, black);
	}

	.settings-btn {
		padding: 0.4rem 0.8rem;
		background: var(--bg-main, #f1f5f9);
		color: var(--text-secondary, #475569);
		border: 1px solid var(--line, #e2e8f0);
		border-radius: 6px;
		cursor: pointer;
		font-size: 0.85rem;
		font-weight: 500;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		transition: all 0.2s;
	}

	.settings-btn:hover {
		background: var(--bg-2, #e2e8f0);
		color: var(--text-main, #0f172a);
	}

	.viewer-layout {
		display: flex;
		flex: 1;
		overflow: hidden;
	}

	.storage-tree {
		width: 320px;
		border-right: 1px solid var(--line, #e2e8f0);
		overflow-y: auto;
		background: var(--bg-2, #f8fafc);
		padding: 1rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.storage-section h3 {
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--text-secondary, #64748b);
		margin: 0 0 0.75rem 0;
		font-weight: 600;
	}

	.sub-section h4 {
		font-size: 0.8rem;
		color: var(--text-main, #475569);
		margin: 0.75rem 0 0.5rem 0.5rem;
		font-weight: 600;
	}

	.node-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.node-btn {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem 0.6rem;
		border: none;
		background: transparent;
		border-radius: 4px;
		cursor: pointer;
		text-align: left;
		width: 100%;
		font-size: 0.85rem;
		color: var(--text-main, #334155);
		transition: all 0.2s;
	}

	.node-btn:hover {
		background: var(--bg-main, #f1f5f9);
		color: var(--text-main, #0f172a);
	}

	.node-btn.active {
		background: var(--accent, #e2e8f0);
		color: white;
		font-weight: 500;
	}

	.node-btn .icon {
		font-size: 1rem;
		opacity: 0.7;
	}

	.node-btn .name {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.content-preview {
		flex: 1;
		display: flex;
		flex-direction: column;
		background: var(--bg-main, white);
		overflow: hidden;
	}

	.preview-header {
		padding: 0.75rem 1rem;
		border-bottom: 1px solid var(--line, #e2e8f0);
		display: flex;
		align-items: center;
		justify-content: space-between;
		background: var(--bg-2, #f8fafc);
	}

	.preview-header h3 {
		margin: 0;
		font-size: 0.9rem;
		color: var(--text-main, #0f172a);
		font-weight: 600;
		word-break: break-all;
	}

	.preview-scroll {
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
	}

	.badge {
		font-size: 0.7rem;
		padding: 0.2rem 0.4rem;
		background: var(--bg-2, #e2e8f0);
		color: var(--text-secondary, #475569);
		border-radius: 4px;
		font-weight: 600;
	}

	.content-body {
		margin: 0;
		padding: 1rem;
		background: var(--bg-main, #ffffff);
		font-family:
			ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
			monospace;
		font-size: 0.85rem;
		line-height: 1.5;
		border-bottom: 1px solid var(--line, #e2e8f0);
	}

	.content-body code {
		display: block;
		color: var(--text-main, #334155);
		white-space: pre-wrap;
		word-break: break-all;
	}

	.parity-section {
		padding: 1rem;
		background: var(--bg-2, #f8fafc);
	}

	.parity-header h4 {
		margin: 0 0 1rem 0;
		font-size: 0.8rem;
		color: var(--text-secondary, #64748b);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.parity-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.parity-item {
		background: var(--bg-main, white);
		border: 1px solid var(--line, #e2e8f0);
		border-radius: 6px;
		padding: 0.75rem;
	}

	.parity-info {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.5rem;
		flex-wrap: wrap;
	}

	.parity-info .key {
		font-size: 0.85rem;
		color: var(--text-secondary, #475569);
		font-family: ui-monospace, monospace;
		flex: 1;
	}

	.match-status {
		font-size: 0.75rem;
		font-weight: 600;
		padding: 0.1rem 0.4rem;
		border-radius: 4px;
	}

	.match-status.success {
		color: #15803d;
		background: #f0fdf4;
	}

	.match-status.warning {
		color: #b45309;
		background: #fffbeb;
	}

	.parity-details summary {
		font-size: 0.75rem;
		color: var(--text-secondary, #64748b);
		cursor: pointer;
		user-select: none;
		outline: none;
	}

	.parity-details summary:hover {
		color: var(--text-main, #0f172a);
	}

	.parity-details pre {
		margin-top: 0.5rem;
		padding: 0.5rem;
		background: var(--bg-2, #f1f5f9);
		border-radius: 4px;
		font-size: 0.75rem;
		overflow-x: auto;
	}

	.empty-state {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text-muted, #94a3b8);
		font-size: 0.9rem;
	}

	.empty {
		font-size: 0.8rem;
		color: var(--text-muted, #94a3b8);
		padding-left: 0.5rem;
		font-style: italic;
	}
</style>
