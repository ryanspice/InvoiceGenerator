<script lang="ts">
	import { invoice, markText, page, problems } from '$lib/invoice/invoice.js';
	import css from '$lib/invoice/invoice.css?raw';
	import { dirHandle } from '$lib/invoice/fileSystem';
	import * as storage from '$lib/invoice/storage';
	import {
		getCachedTheme,
		getCurrentTemplateId,
		getStorageMode,
		getTemplates,
		initStorage,
		KEY_TEMPLATES,
		setCurrentTemplateId,
		setStorageMode,
		setTemplates
	} from '$lib/invoice/storage';
	import { myDetails } from '$lib/invoice/defaults';
	import { applyTheme } from '$lib/invoice/theme';
	import type { InvoiceState, Profile, TemplateMap } from '$lib/invoice/types';
	import { onMount, untrack } from 'svelte';
	// Components
	import { viewerState } from '$lib/components/viewer/store.svelte';
	import { getPendingChanges, type ChangeItem } from '$lib/invoice/diff';
	import ColorPanel from '../common/ColorPanel.svelte';
	import Frame from '../common/Frame.svelte';
	import Modal from '../common/Modal.svelte';
	import Toasts from '../common/Toasts.svelte';
	import BrandModal from './BrandModal.svelte';
	import ChangesSummaryModal from './ChangesSummaryModal.svelte';
	import DirtyBubbles from './DirtyBubbles.svelte';
	import FabStack from './FabStack.svelte';
	import Header, { type ViewMode } from './Header.svelte';
	import ImportModal from './ImportModal.svelte';
	import LeftFabStack from './LeftFabStack.svelte';
	import LineItemsModal from './LineItemsModal.svelte';
	import PreviewModal from './PreviewModal.svelte';
	import ProfileModal from './ProfileModal.svelte';
	import SettingsModal from './SettingsModal.svelte';
	import TemplateManager from './TemplateManager.svelte';
	import ThemeToolbar from './ThemeToolbar.svelte';

	// State
	let templates: TemplateMap = $state({});
	let currentId: string = $state('base');
	let isFsMode = $state(false);
	let invoiceState: InvoiceState | null = $state(null);
	let profile: Profile | null = $state(null);
	let snapshot: InvoiceState | null = $state(null);

	// UI state
	let showSettings = $state(false);
	let showProfile = $state(false);
	let showBrand = $state(false);
	let showLineItems = $state(false);
	let showImport = $state(false);
	let showManager = $state(false);
	let showColorPanel = $state(false);
	let showChanges = $state(false);
	let showLab = $state(false);
	let isChangingTemplate = $state(false);
	let isInitializing = $state(true);

	// Preview & View Mode State
	let viewMode: ViewMode = $state('wide');
	let showPreview = $state(false);
	let previewType: 'html' | 'json' = $state('html');
	let previewContent = $state('');

	let previewIframe: HTMLIFrameElement | null = $state(null);
	let contentReady = $state(false);

	let toastItems: { id: number; message: string; type: 'ok' | 'err' | 'loading' }[] = $state([]);
	let toastId = 0;

	const issues = $derived(invoiceState ? problems(invoiceState) : []);

	// Dirty counts and list
	const pendingChanges = $derived(
		invoiceState && profile && snapshot ? getPendingChanges(invoiceState, profile, snapshot) : []
	);

	const dirtyCounts = $derived(calculateDirtyCountsFromChanges(pendingChanges));

	function calculateDirtyCountsFromChanges(changes: ChangeItem[]) {
		const counts = { settings: 0, profile: 0, brand: 0 };
		for (const c of changes) {
			if (c.section === 'Brand') counts.brand++;
			else if (c.section === 'Profile') counts.profile++;
			else counts.settings++;
		}
		return counts;
	}

	function addToast(message: string, type: 'ok' | 'err' | 'loading' = 'ok') {
		const id = ++toastId;
		toastItems = [...toastItems, { id, message, type }];
		if (type !== 'loading') {
			setTimeout(() => {
				removeToast(id);
			}, 2500);
		}
		return id;
	}

	function removeToast(id: number) {
		toastItems = toastItems.filter((t) => t.id !== id);
	}

	function pop() {
		try {
			const AudioContextCtor =
				window.AudioContext ||
				(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
			if (!AudioContextCtor) return;

			const ctx = new AudioContextCtor();
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = 'sine';
			osc.frequency.setValueAtTime(440, ctx.currentTime);
			osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);
			gain.gain.setValueAtTime(0.1, ctx.currentTime);
			gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start();
			osc.stop(ctx.currentTime + 0.1);
		} catch {
			/* ignore */
		}
	}

	async function reloadTemplates() {
		templates = await getTemplates();
		if (!templates[currentId]) {
			currentId = 'base';
			setCurrentTemplateId('base');
		}
		const tpl = templates[currentId];
		invoiceState = $state.snapshot(tpl.state);
		profile = $state.snapshot(tpl.profile);
		snapshot = $state.snapshot(tpl.snapshot ?? tpl.state);
		applyTheme(invoiceState.ui.theme);
	}

	async function handleConnectFS() {
		if (isFsMode) {
			if (confirm('Disconnect from local folder and revert to browser storage?')) {
				await setStorageMode('local');
				isFsMode = false;
				await reloadTemplates();
			}
		} else {
			const tid = addToast('Connecting...', 'loading');
			await new Promise((r) => setTimeout(r, 50));
			try {
				const mode = await setStorageMode('fs');
				removeToast(tid);
				if (mode === 'fs') {
					isFsMode = true;
					await reloadTemplates();
					addToast('Connected to local folder');
				}
			} catch {
				removeToast(tid);
				addToast('Connection failed', 'err');
			}
		}
	}

	async function officialSave() {
		if (!templates[currentId]) return;
		if (!invoiceState || !profile) return;
		const s = $state.snapshot(invoiceState);
		const p = $state.snapshot(profile);
		const changed = pendingChanges.length > 0;

		const isReserved = Object.values(storage.RESERVED).includes(currentId);
		let targetId = currentId;

		if (isReserved) {
			// If it's a reserved/base template, we save as a NEW template
			targetId = storage.generateId();
			templates[targetId] = {
				name: `${templates[currentId].name} (Modified)`,
				deletable: true,
				state: s,
				profile: p,
				snapshot: s,
				updatedAt: Date.now(),
				history: []
			};
			currentId = targetId;
			storage.setCurrentTemplateId(targetId);
		} else {
			// Update existing template and add to history
			const entry = templates[targetId];
			if (!entry.history) entry.history = [];

			// Check if there are actual changes before pushing to history
			if (changed) {
				// Push current state to history before updating
				entry.history.push({
					timestamp: entry.updatedAt || Date.now(),
					state: $state.snapshot(entry.snapshot ?? entry.state),
					profile: $state.snapshot((entry.snapshot ?? entry.state).seller)
				});

				// Limit history to 10 versions
				if (entry.history.length > 10) entry.history.shift();
			}

			entry.state = s;
			entry.profile = p;
			entry.snapshot = s;
			entry.updatedAt = Date.now();
		}

		await setTemplates(templates);
		snapshot = s;
		pop();

		if (changed) {
			addToast(`Saved as "${templates[targetId].name}"`);
		} else {
			addToast('No changes needed');
		}
	}

	async function handleSelectTemplate(id: string) {
		if (id === '__new__') {
			const currentName = templates[currentId]?.name || 'New Template';
			const name = prompt('Name for new template?', currentName);
			if (!name) return;
			if (invoiceState) await addTemplate(name, $state.snapshot(invoiceState));
			addToast('New template created');
		} else {
			isChangingTemplate = true;
			try {
				await new Promise((r) => setTimeout(r, 200));
				const nextId = templates[id] ? id : 'base';
				const tpl = templates[nextId];
				if (!tpl) {
					addToast('Failed to switch template', 'err');
					return;
				}
				currentId = nextId;
				setCurrentTemplateId(nextId);
				invoiceState = $state.snapshot(tpl.state);
				profile = $state.snapshot(tpl.profile);
				snapshot = $state.snapshot(tpl.snapshot ?? tpl.state);
				applyTheme(invoiceState.ui.theme);
				addToast(nextId === id ? 'Switched template' : 'Template unavailable, switched to base');
			} catch (err) {
				console.error('Template switch failed', err);
				addToast('Failed to switch template', 'err');
			} finally {
				await new Promise((r) => setTimeout(r, 100));
				isChangingTemplate = false;
			}
		}
	}

	/** An id that is not in use, made from a name. */
	function freeId(name: string) {
		const base =
			name
				.toLowerCase()
				.replace(/\s+/g, '-')
				.replace(/[^a-z0-9-]/g, '') || 'template';
		let id = base;
		for (let n = 2; templates[id]; n++) id = `${base}-${n}`;
		return id;
	}

	async function addTemplate(name: string, state: InvoiceState) {
		const id = freeId(name);
		templates[id] = {
			name,
			deletable: true,
			state,
			profile: structuredClone(state.seller),
			snapshot: structuredClone(state),
			updatedAt: Date.now()
		};
		await setTemplates(templates);
		currentId = id;
		setCurrentTemplateId(id);
		invoiceState = structuredClone(state);
		profile = structuredClone(state.seller);
		snapshot = structuredClone(state);
		applyTheme(state.ui.theme);
	}

	/** Opens as its own template, so it never replaces the one on screen. */
	async function handleLoadJSON(file: File) {
		try {
			const data = JSON.parse(await file.text());
			if (!data || typeof data !== 'object' || Array.isArray(data))
				throw new Error('not an invoice');
			await addTemplate(file.name.replace(/\.json$/i, ''), invoice(data, myDetails));
			addToast('JSON loaded as a new template');
		} catch {
			addToast('That file is not a valid invoice', 'err');
		}
	}

	async function handleDeleteTemplate() {
		if (!templates[currentId].deletable) return;
		if (confirm(`Delete template "${templates[currentId].name}"? This cannot be undone.`)) {
			const oldId = currentId;
			delete templates[oldId];
			await setTemplates(templates);
			currentId = 'base';
			setCurrentTemplateId('base');
			const tpl = templates['base'];
			invoiceState = $state.snapshot(tpl.state);
			profile = $state.snapshot(tpl.profile);
			snapshot = $state.snapshot(tpl.snapshot ?? tpl.state);
			applyTheme(invoiceState.ui.theme);
			addToast('Template deleted');
		}
	}

	/** Uses the browser's own print window, so the PDF has real text and needs no download. */
	function handlePrint() {
		if (
			issues.length &&
			!confirm(`This invoice is not ready to send:\n\n- ${issues.join('\n- ')}\n\nPrint it anyway?`)
		)
			return;
		const frame = previewIframe?.contentWindow;
		if (!frame) return;
		// The page title becomes the suggested file name.
		frame.document.title = getFilename('').replace(/\.$/, '');
		const own = document.title;
		document.title = frame.document.title;
		frame.print();
		document.title = own;
	}

	function getJSONContent() {
		return JSON.stringify({ state: invoiceState, profile }, null, 2);
	}

	function getHTMLContent() {
		return invoiceState ? page($state.snapshot(invoiceState), css) : '';
	}

	function handleOpenPreview(type: 'html' | 'json') {
		previewType = type;
		previewContent = type === 'html' ? getHTMLContent() : getJSONContent();
		showPreview = true;
	}

	function getFilename(ext: string) {
		const business = invoiceState?.seller?.company || invoiceState?.seller?.name || 'Business';
		const invNumber = invoiceState?.meta?.invNumber || 'draft';
		// "Corp" usually refers to the client/buyer in this filename context
		const corp = invoiceState?.buyer?.org || invoiceState?.buyer?.dept || 'Client';

		// Sanitize filename components
		const safe = (str: string) => str.replace(/[^a-z0-9\s-]/gi, '').trim();

		return `${safe(business)} - Invoice - ${safe(invNumber)} - ${safe(corp)}.${ext}`;
	}

	function handleDownloadDirect(type: 'html' | 'json') {
		const content = type === 'html' ? getHTMLContent() : getJSONContent();
		const mime = type === 'html' ? 'text/html' : 'application/json';

		const blob = new Blob([content], { type: mime });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = getFilename(type);
		a.click();
		URL.revokeObjectURL(url);
	}

	function handleImport(newTemplates: TemplateMap) {
		// Never replace a template that already has the same id
		for (const [id, entry] of Object.entries(newTemplates)) templates[freeId(id)] = entry;
		setTemplates(templates);
		addToast(`Imported ${Object.keys(newTemplates).length} templates`);
	}

	function handleRenameTemplate(id: string, newName: string) {
		if (templates[id]) {
			templates[id].name = newName;
			templates[id].updatedAt = Date.now();
			setTemplates(templates);
			addToast(`Template renamed to "${newName}"`);
		}
	}

	onMount(() => {
		// 1. Immediate synchronous theme load from cache to prevent flash
		const cachedTheme = getCachedTheme();
		if (cachedTheme) applyTheme(cachedTheme);

		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				showSettings = false;
				showProfile = false;
				showBrand = false;
				showImport = false;
				showColorPanel = false;
				showLab = false;
			}
		};
		window.addEventListener('keydown', handleKeyDown);

		const handleMessage = (e: MessageEvent) => {
			if (e.origin !== location.origin) return;
			if (e.data?.type === 'INVOICE_CONTENT_READY') {
				contentReady = true;
			}
			if (e.data?.type === 'OPEN_SETTINGS') {
				showSettings = true;
			}
			if (e.data?.type === 'REQUEST_HANDLE' && dirHandle) {
				// Send handle to iframe
				// We need to find the iframe. Since we don't have a direct ref easily (it's in Frame inside Modal),
				// we can reply to source if possible, or broadcast to all iframes.
				// e.source is the window that sent the message.
				if (e.source) {
					(e.source as Window).postMessage(
						{ type: 'DIR_HANDLE', handle: dirHandle },
						{ targetOrigin: location.origin }
					);
				}
			}
		};
		window.addEventListener('message', handleMessage);

		// 2. Async initialization
		const init = async () => {
			const tid = addToast('Initializing...', 'loading');
			isInitializing = true;

			try {
				// Initialize storage and templates in parallel where possible
				await initStorage();
				isFsMode = getStorageMode() === 'fs';

				const fetchedTemplates = await getTemplates();
				templates = fetchedTemplates;

				// Determine current template
				let tid_to_load = getCurrentTemplateId();
				if (!templates[tid_to_load]) {
					tid_to_load = 'base';
					setCurrentTemplateId('base');
				}
				currentId = tid_to_load;

				// Apply template state
				const tpl = templates[currentId];
				if (tpl) {
					invoiceState = $state.snapshot(tpl.state);
					profile = $state.snapshot(tpl.profile);
					snapshot = $state.snapshot(tpl.snapshot ?? tpl.state);

					// Re-apply theme from the actual loaded state (might be newer than cache)
					applyTheme(invoiceState.ui.theme);
				}

				// Legacy check
				checkLegacyImport();
			} catch (err) {
				console.error('Initialization failed', err);
				addToast('Failed to load data', 'err');
			} finally {
				removeToast(tid);
				isInitializing = false;
			}
		};

		init();

		return () => {
			window.removeEventListener('keydown', handleKeyDown);
			window.removeEventListener('message', handleMessage);
		};
	});

	function checkLegacyImport() {
		const hasSeenImport = localStorage.getItem('invoice_import_seen') === '1';
		if (hasSeenImport) return;

		let found = false;
		for (let i = 0; i < localStorage.length; i++) {
			const k = localStorage.key(i);
			if (k?.startsWith('invoiceTemplates_') && k !== KEY_TEMPLATES) {
				found = true;
				break;
			}
		}
		if (found) showImport = true;
	}

	$effect(() => {
		if (!profile || !invoiceState) return;
		const p = $state.snapshot(profile);
		untrack(() => {
			if (invoiceState) {
				invoiceState.seller = p;
			}
		});
	});

	$effect(() => {
		if (!invoiceState) return;
		const autoMark = invoiceState.brand.autoMark;
		const company = invoiceState.brand.company;
		if (!autoMark) return;
		const next = markText(company || invoiceState.seller.company);
		untrack(() => {
			if (invoiceState && invoiceState.brand.markText !== next) {
				invoiceState.brand.markText = next;
			}
		});
	});

	// Persist on any change
	$effect(() => {
		if (!invoiceState || !profile || isInitializing) return;
		// Track state and profile
		const s = $state.snapshot(invoiceState);
		const p = $state.snapshot(profile);
		untrack(() => {
			const saved = templates[currentId];
			if (saved && JSON.stringify([saved.state, saved.profile]) !== JSON.stringify([s, p])) {
				templates[currentId].state = s;
				templates[currentId].profile = p;
				templates[currentId].updatedAt = Date.now();
				setTemplates(templates);
			}
		});
	});

	// Sync with iframe
	$effect(() => {
		if (!previewIframe || !previewIframe.contentWindow || !invoiceState || !contentReady) return;

		const payload = {
			type: 'UPDATE_INVOICE',
			invoiceState: $state.snapshot(invoiceState),
			viewMode,
			isLoading: isChangingTemplate || isInitializing,
			applyToInvoice: viewerState.settings.applyToInvoice
		};

		previewIframe.contentWindow.postMessage(payload, location.origin);
	});
</script>

<div class="app-container" style="--panel-w: {invoiceState?.ui?.panelW ?? 420}px">
	<Header
		{templates}
		{currentId}
		{isFsMode}
		bind:viewMode
		onSelectTemplate={handleSelectTemplate}
		onPrint={handlePrint}
		onLoadJSON={handleLoadJSON}
		onOpenPreview={handleOpenPreview}
		onDownloadDirect={handleDownloadDirect}
		onOpenManager={() => (showManager = true)}
		onRenameTemplate={handleRenameTemplate}
		onOpenSettings={() => (showSettings = true)}
		onOpenLab={() => (showLab = true)}
	/>

	<ThemeToolbar />

	{#if issues.length && !isInitializing}
		<ul class="issues" aria-label="Before you send this">
			{#each issues as issue (issue)}<li>{issue}</li>{/each}
		</ul>
	{/if}

	<div class="frame-wrapper">
		<Frame
			src="/invoice/content"
			title="Invoice Preview"
			bind:iframe={previewIframe}
			hideHeader={true}
			hideContainer={true}
		/>
	</div>

	<LeftFabStack {isFsMode} onConnectFS={handleConnectFS} />

	<FabStack
		deletable={templates[currentId]?.deletable ?? false}
		onOpenProfile={() => (showProfile = true)}
		onOpenColor={() => (showColorPanel = !showColorPanel)}
		onOpenBrand={() => (showBrand = true)}
		onOpenSettings={() => (showSettings = true)}
		onOpenLineItems={() => (showLineItems = true)}
		onDelete={handleDeleteTemplate}
		changesCount={pendingChanges.length}
		onOpenChanges={() => (showChanges = true)}
	/>

	<DirtyBubbles
		settingsCount={dirtyCounts.settings}
		profileCount={dirtyCounts.profile}
		brandCount={dirtyCounts.brand}
	/>

	<ChangesSummaryModal bind:show={showChanges} changes={pendingChanges} onSave={officialSave} />

	<SettingsModal bind:show={showSettings} bind:invoiceState {snapshot} onSave={officialSave} />

	{#if invoiceState && profile && snapshot}
		<ProfileModal bind:show={showProfile} bind:profile {snapshot} onSave={officialSave} />

		<BrandModal
			bind:show={showBrand}
			bind:brand={invoiceState.brand}
			{snapshot}
			onSave={officialSave}
		/>

		<LineItemsModal bind:show={showLineItems} bind:invoiceState {snapshot} onSave={officialSave} />
	{/if}

	{#if invoiceState}
		<ColorPanel bind:show={showColorPanel} bind:theme={invoiceState.ui.theme} />
	{/if}

	<ImportModal
		bind:isOpen={showImport}
		onImport={handleImport}
		onConnectFS={handleConnectFS}
		{isFsMode}
	/>

	<PreviewModal
		bind:isOpen={showPreview}
		type={previewType}
		content={previewContent}
		filename={`invoice-${invoiceState?.meta?.invNumber || 'draft'}`}
		onClose={() => (showPreview = false)}
	/>

	<TemplateManager
		isOpen={showManager}
		onClose={() => {
			showManager = false;
			reloadTemplates(); // Refresh order/names
		}}
		onSelect={handleSelectTemplate}
	/>

	<Modal
		isOpen={showLab}
		onClose={() => (showLab = false)}
		title="Storage Explorer"
		width="900px"
		minWidth={900}
		minHeight={600}
		noPadding={true}
	>
		<Frame src="/invoice/storage" title="Storage Explorer" hideHeader={true} hideContainer={true} />
	</Modal>

	<Toasts items={toastItems} />
</div>

<style>
	:global(body) {
		margin: 0;
		/* Font family is handled by ThemedLayout classes on body/root */
		background: var(--bg-2, #f8fafc);
		color: var(--text-main, #1e293b);
		-webkit-font-smoothing: antialiased;
	}

	.app-container {
		--panel-w: 420px;

		min-height: 100vh;
		display: flex;
		flex-direction: column;
	}

	.issues {
		margin: 0;
		padding: 0.6rem 1rem 0.6rem 2.25rem;
		list-style: disc;
		font-size: 0.85rem;
		color: #92400e;
		background: #fffbeb;
		border-bottom: 1px solid #fcd34d;
	}

	.frame-wrapper {
		flex: 1;
		display: flex;
		flex-direction: column;
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	:global(.btn) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 1rem;
		border-radius: 0.375rem;
		font-weight: 500;
		font-size: 0.875rem;
		cursor: pointer;
		transition: all 0.2s;
		border: 1px solid var(--line);
		background: var(--bg-main, white);
		color: var(--text-main, #1e293b);
	}
	:global(.btn:hover) {
		background: var(--bg-2, #f1f5f9);
	}
	:global(.btn.primary) {
		background: var(--accent);
		color: white; /* Keep white for contrast on accent */
		border-color: var(--accent);
	}
	:global(.btn.primary:hover) {
		filter: brightness(1.2);
	}
	:global(.btn.ghost) {
		background: transparent;
		border-color: transparent;
	}
	:global(.btn.danger) {
		color: #ef4444;
	}
	:global(.btn.danger:hover) {
		background: #fef2f2;
		border-color: #fecaca;
	}

	:global(.field) {
		margin-bottom: 1rem;
	}
	:global(.field label) {
		display: block;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text-secondary, #64748b);
		opacity: 0.8;
		margin-bottom: 0.35rem;
		text-transform: uppercase;
		letter-spacing: 0.025em;
	}
	:global(.field input:not([type='checkbox']), .field textarea, .field select) {
		width: 100%;
		padding: 0.625rem;
		border: 1px solid var(--line);
		border-radius: 0.375rem;
		font-size: 0.875rem;
		transition: border-color 0.2s;
		background: var(--bg-main, white);
		color: var(--text-main, #1e293b);
	}
	:global(.field input:focus, .field textarea:focus, .field select:focus) {
		outline: none;
		border-color: var(--accent);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent);
	}

	:global(.field input[type='checkbox']) {
		color: var(--accent);
		border-color: var(--line);
		border-radius: 4px;
	}

	:global(.field input[type='checkbox']:checked) {
		background-color: var(--accent);
		border-color: var(--accent);
	}

	:global(.field input[type='checkbox']:focus) {
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent);
	}

	:global(.field-row) {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	:global(.section-title) {
		font-size: 0.75rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--text-main, #94a3b8);
		opacity: 0.6;
		margin: 1.5rem 0 0.75rem 0;
		padding-bottom: 0.25rem;
		border-bottom: 1px solid var(--line);
	}

	:global(.small) {
		font-size: 0.75rem;
		color: var(--text-main, #64748b);
		opacity: 0.8;
	}

	:global([data-dirty='true']) {
		position: relative;
	}
</style>
