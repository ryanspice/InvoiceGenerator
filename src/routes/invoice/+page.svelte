<script lang="ts">
	// SvelteKit / Svelte 5
	import { browser } from '$app/environment';

	/* =========================
	   Types
	========================= */
	type Theme = {
		accent: string;
		accent2: string;
		payment: string;
		link: string;
		bg1: string;
		bg2: string;
	};

	type Brand = {
		/** Human name that replaces any "Black Label" literals everywhere */
		name: string;
		/** Optional short mark or initials; auto-derived if empty */
		short?: string;
		/** Explicit badge text; overrides short if set */
		logoText?: string;
		/** Optional logo URL for the badge block */
		logoUrl?: string;
		/** When true and logoUrl exists, show image instead of text mark */
		useLogoImage: boolean;
		/** Tagline template. Supports {{name}} and {{short}} tokens. */
		taglineTpl: string;
		/** Optional registered company name for "From" block */
		company?: string;
	};

	type Seller = {
		company?: string;
		name: string;
		email: string;
		phone: string;
		street: string;
		city: string;
		prov: string;
		postal: string;
		corpNo?: string;
		taxNumber?: string;
	};

	type Buyer = {
		org: string;
		dept: string;
		addr1: string;
		city: string;
		prov: string;
		postal: string;
		ap: string;
	};

	type Tax = { enabled: boolean; label: string; rate: number };
	type Item = { description: string; qty: number; rate: number };
	type Meta = { invNumber: string; poRef: string; invDate: string; dueDate: string };
	type UI = {
		dueEnabled: boolean;
		showSmallSupplier: boolean;
		showQuestions: boolean;
		panelW: number;
		theme: Theme;
	};
	type Texts = { payment: string; smallSupplier: string; questions: string };

	type InvoiceState = {
		labels: { invoiceTitle: string; payment: string };
		meta: Meta;
		ui: UI;
		brand: Brand;
		seller: Seller;
		buyer: Buyer;
		tax: Tax;
		currency: string;
		items: Item[];
		texts: Texts;
	};

	type Template = { name: string; deletable: boolean; state: InvoiceState; snapshot: InvoiceState };

	/* =========================
	   Constants / Storage Keys
	========================= */
	const KEY_TEMPLATES = 'invoiceTemplates_v2';
	const KEY_CURRENT_TPL = 'invoiceCurrentTemplate_v2';
	const RESERVED = { BASE: 'base', EMPTY: 'empty' } as const;

	const defaultTheme: Theme = {
		accent: '#b45309',
		accent2: '#f59e0b',
		payment: '#92400e',
		link: '#b45309',
		bg1: '#fff7ed',
		bg2: '#fef3c7'
	};

	/* =========================
	   Date helpers
	========================= */
	function toISO(date: Date) {
		// lock to local date w/o TZ drift
		const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
		return d.toISOString().slice(0, 10);
	}
	function todayISO() {
		return toISO(new Date());
	}
	function plusDays(n: number) {
		const d = new Date();
		d.setDate(d.getDate() + n);
		return toISO(d);
	}

	/* =========================
	   String / Formatting helpers
	========================= */
	function escapeHtml(str: any) {
		return String(str).replace(
			/[&<>"']/g,
			(s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[s]!
		);
	}
	function escapeAttr(str: any) {
		return String(str).replace(/"/g, '&quot;');
	}
	function fmtMoney(n: number, cur: string) {
		return (cur || '$') + Number(n || 0).toFixed(2);
	}
	function formatPhone(val: string) {
		const d = String(val || '').replace(/\D+/g, '');
		if (!d) return '';
		if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
		if (d.length === 11 && d.startsWith('1'))
			return `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
		return val;
	}
	function deriveShort(name: string) {
		const n = String(name || '').trim();
		if (!n) return 'BL';
		const parts = n.split(/\s+/).filter(Boolean);
		if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
		if (parts[0].length >= 2) return parts[0][0].toUpperCase() + parts[0][1].toLowerCase();
		return parts[0][0].toUpperCase();
	}
	function computeBadgeText(brand: Brand) {
		const txt = brand.logoText?.trim();
		if (txt) return txt;
		const s = brand.short?.trim();
		if (s) return s;
		return deriveShort(brand.name);
	}
	function computeTagline(brand: Brand) {
		return (brand.taglineTpl || '')
			.replace(/\{\{\s*name\s*\}\}/g, brand.name || '')
			.replace(/\{\{\s*short\s*\}\}/g, brand.short || deriveShort(brand.name || ''));
	}

	/* =========================
	   Baselines
	========================= */
	function baseSeller(): Seller {
		return {
			company: '15712874 Canada Inc.',
			name: 'Ryan Spice-Finnie',
			email: 'spice.ryan@hotmail.com',
			phone: '',
			street: '2 -695 King St',
			city: 'London',
			prov: 'ON',
			postal: 'N5W 2X2',
			corpNo: '15712874',
			taxNumber: '762963353 RT0001'
		};
	}
	function blankSeller(): Seller {
		return {
			company: '',
			name: '',
			email: '',
			phone: '',
			street: '',
			city: '',
			prov: '',
			postal: '',
			corpNo: '',
			taxNumber: ''
		};
	}
	function baseState(): InvoiceState {
		const invDate = todayISO();
		const seller = baseSeller();

		return {
			labels: { invoiceTitle: 'INVOICE', payment: 'Payment Instructions' },
			meta: {
				invNumber: `BL-${seller.corpNo || 'CORP'}-${invDate.replaceAll('-', '')}-001`,
				poRef: '',
				invDate,
				dueDate: plusDays(30)
			},
			ui: {
				dueEnabled: false,
				showSmallSupplier: false,
				showQuestions: false,
				panelW: 420,
				theme: structuredClone(defaultTheme)
			},
			brand: {
				name: 'Black Label',
				short: '',
				logoText: '',
				logoUrl: '',
				useLogoImage: false,
				taglineTpl: 'Web & Software — {{name}}',
				company: seller.company
			},
			seller,
			buyer: {
				org: 'CAMH — Wellness Department',
				dept: 'Bell Gateway Building',
				addr1: '100 Stokes Street',
				city: 'Toronto',
				prov: 'ON',
				postal: 'M6J 1H4',
				ap: 'info@camh.ca'
			},
			tax: { enabled: false, label: 'HST/GST', rate: 13 },
			currency: '$',
			items: [
				{ description: `Yoga instruction session — Service date: ${invDate}`, qty: 1, rate: 50 }
			],
			texts: {
				payment:
					`e-Transfer to: ${seller.email}\n` +
					`Cheque payable to: ${seller.company || seller.name}\n` +
					`EFT/ACH: Account ####, Transit #####, Institution ###`,
				smallSupplier: 'If not registered to collect HST/GST (small supplier), no tax is charged.',
				questions:
					'Questions: [Accounts Payable Contact], [AP Email] • Terms: Net 30 from invoice date.'
			}
		};
	}
	function emptyState(): InvoiceState {
		const invDate = todayISO();
		return {
			labels: { invoiceTitle: 'INVOICE', payment: 'Payment Instructions' },
			meta: {
				invNumber: `INV-${invDate.replaceAll('-', '')}-001`,
				poRef: '',
				invDate,
				dueDate: plusDays(30)
			},
			ui: {
				dueEnabled: false,
				showSmallSupplier: false,
				showQuestions: false,
				panelW: 420,
				theme: structuredClone(defaultTheme)
			},
			brand: {
				name: '',
				short: '',
				logoText: '',
				logoUrl: '',
				useLogoImage: false,
				taglineTpl: 'Web & Software — {{name}}',
				company: ''
			},
			seller: blankSeller(),
			buyer: { org: '', dept: '', addr1: '', city: '', prov: '', postal: '', ap: '' },
			tax: { enabled: false, label: 'Tax', rate: 0 },
			currency: '$',
			items: [],
			texts: { payment: '', smallSupplier: '', questions: '' }
		};
	}

	/* =========================
	   State (runes)
	========================= */
	let TPLS = $state<Record<string, Template>>({});
	let tplId = $state<string>(RESERVED.BASE);
	let state = $state<InvoiceState>(baseState());
	let snapshot = $state<InvoiceState>(structuredClone(state));

	// UI toggles
	let showSettings = $state(false);
	let showProfile = $state(false);
	let showColorPanel = $state(false);

	// Toasts
	type Toast = { id: number; text: string; kind?: 'ok' | 'err' };
	let toasts = $state<Toast[]>([]);
	let toastInc = 0;
	function toast(text: string, kind: 'ok' | 'err' = 'ok', ms = 2200) {
		const id = ++toastInc;
		toasts.push({ id, text, kind });
		setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), ms);
	}

	/* =========================
	   Derived calculations
	========================= */
	let subtotal = $derived(
		state.items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.rate || 0), 0)
	);
	let taxRate = $derived(state.tax.enabled ? Number(state.tax.rate || 0) : 0);
	let taxAmt = $derived((subtotal * taxRate) / 100);
	let total = $derived(subtotal + (state.tax.enabled ? taxAmt : 0));

	const badgeText = $derived(computeBadgeText(state.brand));
	const tagline = $derived(computeTagline(state.brand));

	/* =========================
	   LocalStorage bootstrap
	========================= */
	function loadTemplates(): Record<string, Template> {
		if (!browser) return {};
		try {
			const raw = localStorage.getItem(KEY_TEMPLATES);
			if (raw) return JSON.parse(raw);
		} catch {}
		const base = baseState();
		const empty = emptyState();
		const tpls: Record<string, Template> = {
			[RESERVED.BASE]: {
				name: 'Base (Ryan)',
				deletable: false,
				state: base,
				snapshot: structuredClone(base)
			},
			[RESERVED.EMPTY]: {
				name: 'Empty',
				deletable: false,
				state: empty,
				snapshot: structuredClone(empty)
			}
		};
		localStorage.setItem(KEY_TEMPLATES, JSON.stringify(tpls));
		localStorage.setItem(KEY_CURRENT_TPL, RESERVED.BASE);
		return tpls;
	}
	function persistTemplates() {
		if (!browser) return;
		localStorage.setItem(KEY_TEMPLATES, JSON.stringify(TPLS));
	}
	function setCurrentTemplate(id: string) {
		if (!browser) return;
		localStorage.setItem(KEY_CURRENT_TPL, id);
	}
	function getCurrentTemplate(): string {
		if (!browser) return RESERVED.BASE;
		return localStorage.getItem(KEY_CURRENT_TPL) || RESERVED.BASE;
	}

	if (browser) {
		TPLS = loadTemplates();
		tplId = getCurrentTemplate();
		const cur = TPLS[tplId];
		if (cur) {
			state = structuredClone(cur.state);
			snapshot = structuredClone(cur.snapshot);
		}
	}

	/* =========================
	   Effects
	========================= */
	// Apply theme to :root CSS vars
	$effect(() => {
		if (!browser) return;
		const t = state.ui.theme || defaultTheme;
		const root = document.documentElement;
		root.style.setProperty('--accent', t.accent);
		root.style.setProperty('--accent-2', t.accent2);
		root.style.setProperty('--payment-accent', t.payment);
		root.style.setProperty('--link-color', t.link);
		root.style.setProperty('--bg-grad-1', t.bg1);
		root.style.setProperty('--bg-grad-2', t.bg2);
		root.style.setProperty('--panel-w', (state.ui.panelW || 420) + 'px');
	});

	// Persist current template silently on any state change
	$effect(() => {
		if (!browser) return;
		if (!TPLS[tplId]) return;
		TPLS[tplId].state = structuredClone(state);
		persistTemplates();
	});

	/* =========================
	   Diff / Dirty indicators
	========================= */
	function diffCount(a: any, b: any, ignore: Set<string> = new Set()) {
		function walk(x: any, y: any, path: string): number {
			if (ignore.has(path)) return 0;
			if (x === y) return 0;
			if (typeof x !== 'object' || x === null) return typeof y !== 'object' || y === null ? 1 : 1;
			if (typeof y !== 'object' || y === null) return 1;
			if (Array.isArray(x) || Array.isArray(y)) {
				if (!Array.isArray(x) || !Array.isArray(y)) return 1;
				let c = x.length !== y.length ? 1 : 0;
				const len = Math.max(x.length, y.length);
				for (let i = 0; i < len; i++) c += walk(x[i], y[i], `${path}[${i}]`);
				return c;
			}
			const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
			let c = 0;
			keys.forEach((k) => (c += walk(x[k], y[k], path ? `${path}.${k}` : k)));
			return c;
		}
		return walk(a, b, '');
	}
	const dirtySettings = $derived(() => {
		const ignore = new Set<string>([
			'ui.theme',
			'ui.theme.accent',
			'ui.theme.accent2',
			'ui.theme.payment',
			'ui.theme.link',
			'ui.theme.bg1',
			'ui.theme.bg2'
		]);
		const snap = structuredClone(snapshot);
		const cur = structuredClone(state);
		// Treat seller changes as "profile" not settings
		snap.seller = {} as any;
		cur.seller = {} as any;
		return diffCount(snap, cur, ignore);
	});
	const dirtyProfile = $derived(() => diffCount(snapshot?.seller || {}, state?.seller || {}));

	function markSnapshot() {
		if (!TPLS[tplId]) return;
		snapshot = structuredClone(state);
		TPLS[tplId].snapshot = structuredClone(state);
		persistTemplates();
		toast('Saved', 'ok');
	}

	/* =========================
	   Template switching / CRUD
	========================= */
	function createFromCurrent(name: string) {
		const id = name
			.toLowerCase()
			.replace(/\s+/g, '-')
			.replace(/[^a-z0-9\-]/g, '');
		if (TPLS[id]) {
			alert('A template with that id already exists.');
			return;
		}
		TPLS[id] = {
			name,
			deletable: true,
			state: structuredClone(state),
			snapshot: structuredClone(state)
		};
		persistTemplates();
		tplId = id;
		setCurrentTemplate(tplId);
		toast('New template created', 'ok');
	}

	function switchTemplate(id: string) {
		if (!TPLS[id]) return;
		tplId = id;
		setCurrentTemplate(tplId);
		state = structuredClone(TPLS[id].state);
		snapshot = structuredClone(TPLS[id].snapshot);
		toast(`Switched: ${TPLS[id].name}`, 'ok');
	}

	function deleteCurrentTemplate() {
		const tpl = TPLS[tplId];
		if (!tpl?.deletable) return;
		if (!confirm(`Delete template "${tpl.name}"?`)) return;
		delete TPLS[tplId];
		persistTemplates();
		tplId = RESERVED.BASE;
		setCurrentTemplate(tplId);
		state = structuredClone(TPLS[tplId].state);
		snapshot = structuredClone(TPLS[tplId].snapshot);
		toast('Template deleted', 'ok');
	}

	/* =========================
	   UI handlers
	========================= */
	function addItem() {
		state.items.push({ description: '', qty: 1, rate: 0 });
	}
	function removeItem(idx: number) {
		state.items.splice(idx, 1);
	}

	function download(blob: Blob, filename: string) {
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		setTimeout(() => {
			URL.revokeObjectURL(a.href);
			a.remove();
		}, 0);
	}

	function exportJSON() {
		const blob = new Blob([JSON.stringify({ state }, null, 2)], { type: 'application/json' });
		download(blob, `${TPLS[tplId]?.name || tplId}-invoice-data.json`);
		toast('JSON exported');
	}

	function exportHTML() {
		const el = document.getElementById('invoice');
		const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice</title></head><body>${el?.outerHTML || ''}</body></html>`;
		const blob = new Blob([doc], { type: 'text/html' });
		download(blob, `${TPLS[tplId]?.name || tplId}-invoice.html`);
		toast('HTML exported');
	}

	function exportDoc() {
		const el = document.getElementById('invoice');
		const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice</title></head><body>${el?.outerHTML || ''}</body></html>`;
		const blob = new Blob([doc], { type: 'application/msword' });
		download(blob, `${TPLS[tplId]?.name || tplId}-invoice.doc`);
		toast('DOC exported');
	}

	function setPanelWidth(px: number) {
		const clamped = Math.max(
			320,
			Math.min((browser ? window.innerWidth : 1200) - 32, Math.round(px))
		);
		state.ui.panelW = clamped;
	}

	let resizing = false;
	let startX = 0;
	let startW = 420;
	function onResizerDown(e: MouseEvent) {
		resizing = true;
		startX = e.clientX;
		startW = state.ui.panelW;
		window.addEventListener('mousemove', onResizerMove);
		window.addEventListener('mouseup', onResizerUp);
	}
	function onResizerMove(e: MouseEvent) {
		if (!resizing) return;
		setPanelWidth(startW + (startX - e.clientX));
	}
	function onResizerUp() {
		resizing = false;
		window.removeEventListener('mousemove', onResizerMove);
		window.removeEventListener('mouseup', onResizerUp);
	}

	/* =========================
	   Brand helpers (render-time)
	========================= */
	const brandBadgeIsImage = $derived(!!state.brand.useLogoImage && !!state.brand.logoUrl);
	const brandBadgeText = $derived(badgeText);

	/* =========================
	   Select options
	========================= */
	function templateOptions(): { id: string; name: string }[] {
		return Object.entries(TPLS).map(([id, t]) => ({ id, name: t.name }));
	}
</script>

<!-- =========================
     TOOLBAR  (COMPONENT CANDIDATE)
========================= -->
<div class="toolbar">
	<div class="toolbar-left">
		<label class="small" for="template" style="margin-right:.25rem;">Template</label>
		<select
			id="template"
			class="select"
			bind:value={tplId}
			on:change={(e) => switchTemplate((e.target as HTMLSelectElement).value)}
		>
			{#each templateOptions() as opt}
				<option value={opt.id}>{opt.name}</option>
			{/each}
			<option value="__new__">+ New template…</option>
		</select>
		{#if tplId === '__new__'}
			<!-- Immediately revert and prompt -->
			{@html (() => {
				tplId = getCurrentTemplate();
				const n = prompt('Name for new template?');
				if (n) createFromCurrent(n);
				return '';
			})()}
		{/if}
	</div>
	<div class="toolbar-right">
		<button class="btn primary" on:click={() => window.print()}>Print / Save PDF</button>
		<button class="btn" on:click={exportHTML}>Download HTML</button>
		<button class="btn" on:click={exportDoc}>Download .doc</button>
		<button class="btn" on:click={exportJSON} title="Download your saved data as JSON"
			>Data JSON</button
		>
	</div>
</div>

<!-- =========================
     PAGE WRAP
========================= -->
<div class="wrap" style="--panel-w:{state.ui.panelW}px">
	<!-- =========================
	     INVOICE CARD (COMPONENT CANDIDATE)
	========================= -->
	<div id="invoice" class="invoice" aria-label="Invoice">
		<!-- =========================
		     HEADER GRID (COMPONENT CANDIDATE)
		========================= -->
		<header>
			<!-- Brand / left column -->
			<div class="header-brand">
				<div class="brand">
					<div class="brand-mark" aria-label="Brand mark">
						{#if brandBadgeIsImage}
							<img alt={state.brand.name} src={state.brand.logoUrl!} />
						{:else}
							<span id="brandMarkText">{brandBadgeText}</span>
						{/if}
					</div>
					<div>
						<strong id="brandCompany">{state.seller.company}</strong><br />
						<span class="small" id="brandTag">{tagline}</span>
					</div>
				</div>
			</div>

			<!-- Meta / left column under brand -->
			<div class="header-meta">
				<h1 id="labelInvoiceTitle">{state.labels.invoiceTitle || 'INVOICE'}</h1>
				<div class="small">
					Invoice #:
					<span class="badge" id="invNumber">{state.meta.invNumber}</span>
				</div>
				<div class="small">Invoice Date: <strong id="invDate">{state.meta.invDate}</strong></div>
				{#if state.ui.dueEnabled}
					<div class="small" id="dueWrap">
						Due Date: <strong id="dueDate">{state.meta.dueDate}</strong>
					</div>
				{/if}
				<div class="small">
					PO/Ref #: <strong id="poRef">{state.meta.poRef || '\u00A0'}</strong>
				</div>
			</div>

			<!-- Right side = From + Bill To -->
			<div class="header-right">
				<!-- From -->
				<div>
					<div class="label">From</div>
					<div id="fromBlock">
						<strong id="sellerCompany">{state.seller.company}</strong><br />
						<span id="sellerName">{state.seller.name}</span><br />
						<span id="sellerStreet">{state.seller.street}</span><br />
						<span
							><span id="sellerCity">{state.seller.city}</span>,
							<span id="sellerProv">{state.seller.prov}</span>
							<span id="sellerPostal">{state.seller.postal}</span></span
						><br />
						<span id="sellerPhone">{formatPhone(state.seller.phone || '')}</span>
						{#if state.seller.phone && state.seller.email}<span aria-hidden="true"> • </span>{/if}
						{#if state.seller.email}<a id="sellerEmailLink" href={'mailto:' + state.seller.email}
								><span id="sellerEmail">{state.seller.email}</span></a
							><br />{/if}
						{#if state.seller.corpNo}<span id="corpRow"
								>Corporation #: <span id="sellerCorpNo">{state.seller.corpNo}</span></span
							><br />{/if}
						{#if state.tax.enabled && state.seller.taxNumber}<span id="taxRow"
								>HST/GST #: <span id="sellerTax">{state.seller.taxNumber}</span></span
							>{/if}
					</div>
				</div>
				<!-- Bill To -->
				<div>
					<div class="label">Bill To</div>
					<div id="toBlock">
						<strong id="buyerOrg">{state.buyer.org}</strong><br />
						<span id="buyerDept">{state.buyer.dept}</span><br />
						<span id="buyerAddr1">{state.buyer.addr1}</span><br />
						<span
							><span id="buyerCity">{state.buyer.city}</span>,
							<span id="buyerProv">{state.buyer.prov}</span>
							<span id="buyerPostal">{state.buyer.postal}</span></span
						><br />
						<span id="buyerAP">{state.buyer.ap}</span>
					</div>
				</div>
			</div>
		</header>

		<!-- =========================
		     ITEMS + TOTALS (COMPONENT CANDIDATE)
		========================= -->
		<section>
			<table aria-label="Line items">
				<thead>
					<tr><th>Description</th><th>Qty</th><th>Rate</th><th class="right">Amount</th></tr>
				</thead>
				<tbody id="itemsTbody">
					{#each state.items as it, idx}
						<tr>
							<td>{@html escapeHtml(it.description)}</td>
							<td>{Number(it.qty || 0)}</td>
							<td>{fmtMoney(Number(it.rate || 0), state.currency)}</td>
							<td class="right"
								>{fmtMoney(Number(it.qty || 0) * Number(it.rate || 0), state.currency)}</td
							>
						</tr>
					{/each}
				</tbody>
				<tfoot>
					<tr class="totals"
						><td colspan="3" class="right">Subtotal</td><td class="right" id="subtotalCell"
							>{fmtMoney(subtotal, state.currency)}</td
						></tr
					>
					{#if state.tax.enabled}
						<tr class="totals" id="taxRowFoot">
							<td colspan="3" class="right"
								><span id="taxLabel">{state.tax.label || 'Tax'}</span>
								<span id="taxPct">({state.tax.rate}%)</span></td
							>
							<td class="right" id="taxCell">{fmtMoney(taxAmt, state.currency)}</td>
						</tr>
					{/if}
					<tr
						><td colspan="3" class="right">Total Due</td><td class="right"
							><strong id="totalCell">{fmtMoney(total, state.currency)}</strong></td
						></tr
					>
				</tfoot>
			</table>

			<!-- Payment box -->
			<div class="paybox">
				<strong id="labelPayment">{state.labels.payment || 'Payment Instructions'}</strong><br />
				<span id="paymentText"
					>{@html escapeHtml(state.texts.payment || '').replace(/\n/g, '<br>')}</span
				>
			</div>

			<!-- Small supplier note -->
			{#if state.ui.showSmallSupplier}
				<p class="note" id="smallSupplierNote">
					{@html escapeHtml(state.texts.smallSupplier || '').replace(/\n/g, '<br>')}
				</p>
			{/if}
		</section>

		<!-- Questions / Terms -->
		{#if state.ui.showQuestions}
			<section class="small" id="questionsWrap">
				<div id="termsText">
					{@html escapeHtml(state.texts.questions || '').replace(/\n/g, '<br>')}
				</div>
			</section>
		{/if}
	</div>
</div>

<!-- =========================
     FLOATING ACTION BUTTONS  (COMPONENT CANDIDATE)
========================= -->
<button
	class="fab"
	id="profileBtn"
	aria-label="Profile"
	title="Profile"
	on:click={() => (showProfile = true)}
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
		<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
		<circle cx="12" cy="7" r="4"></circle>
	</svg>
</button>
<button
	class="fab alt"
	id="colorBtn"
	aria-label="Theme colors"
	title="Theme colors"
	on:click={() => (showColorPanel = !showColorPanel)}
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
		<path d="M12 22a10 10 0 1 1 10-10c0 3-2 4-4 4h-1a2 2 0 0 0-2 2v1c0 2-1 3-3 3z"></path>
		<circle cx="7.5" cy="10.5" r="1"></circle>
		<circle cx="12" cy="7.5" r="1"></circle>
		<circle cx="16.5" cy="10.5" r="1"></circle>
	</svg>
</button>
<button
	class="fab"
	id="gearBtn"
	aria-label="Edit invoice"
	title="Settings"
	on:click={() => (showSettings = true)}
	style="bottom:16px; right:16px;"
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
		<circle cx="12" cy="12" r="3"></circle>
		<path
			d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06A2 2 0 1 1 3.21 17l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H2a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06A2 2 0 1 1 5.04 3.2l.06.06a1.65 1.65 0 0 0 1.82.33h0A1.65 1.65 0 0 0 8.43 2H8.5a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82h0c.2.37.31.79.31 1.22s-.11.85-.31 1.22a1.65 1.65 0 0 0 .33 1.82z"
		></path>
	</svg>
</button>

<!-- Dirty counters (tiny bubbles) -->
{#if dirtyProfile > 0}
	<div class="bubble profile" title="Unsaved profile changes">{dirtyProfile}</div>
{/if}
{#if dirtySettings > 0}
	<div class="bubble settings" title="Unsaved invoice changes">{dirtySettings}</div>
{/if}

<!-- =========================
     DELETE FAB (only for deletable templates)
========================= -->
{#if TPLS[tplId]?.deletable}
	<button id="deleteTemplateFab" title="Delete current template" on:click={deleteCurrentTemplate}>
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
			<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
			></path>
			<line x1="10" y1="11" x2="10" y2="17"></line>
			<line x1="14" y1="11" x2="14" y2="17"></line>
		</svg>
	</button>
{/if}

<!-- =========================
     COLOR PANEL (COMPONENT CANDIDATE)
========================= -->
{#if showColorPanel}
	<div id="colorPanel" aria-label="Theme panel">
		<div class="cols">
			<div>
				<div class="row"><strong>Theme</strong><span></span></div>
				<div class="row">
					<label>Accent</label><input type="color" bind:value={state.ui.theme.accent} />
				</div>
				<div class="row">
					<label>Accent Alt</label><input type="color" bind:value={state.ui.theme.accent2} />
				</div>
				<div class="row">
					<label>Payment Accent</label><input type="color" bind:value={state.ui.theme.payment} />
				</div>
				<div class="row">
					<label>Link Color</label><input type="color" bind:value={state.ui.theme.link} />
				</div>
				<div class="row">
					<label>BG Grad 1</label><input type="color" bind:value={state.ui.theme.bg1} />
				</div>
				<div class="row">
					<label>BG Grad 2</label><input type="color" bind:value={state.ui.theme.bg2} />
				</div>
				<div class="righty">
					<button class="btn" on:click={() => (state.ui.theme = structuredClone(defaultTheme))}
						>Reset</button
					>
					<button class="btn primary" on:click={() => (showColorPanel = false)}>Close</button>
				</div>
				<div class="small" style="margin-top:.25rem">
					Aim for link/text contrast ≥ 4.5:1 (WCAG AA).
				</div>
			</div>
			<div>
				<div style="font-weight:600;margin-bottom:.25rem;">Presets</div>
				<div class="preset" on:click={() => (state.ui.theme = structuredClone(state.ui.theme))}>
					<div class="swatch" style={'background:' + state.ui.theme.accent}></div>
					<div>
						Custom (current)<br /><small>{state.ui.theme.accent} · {state.ui.theme.bg1}</small>
					</div>
				</div>
				<div
					class="preset"
					on:click={() =>
						(state.ui.theme = {
							accent: '#166534',
							accent2: '#22c55e',
							payment: '#14532d',
							link: '#166534',
							bg1: '#ecfdf5',
							bg2: '#d1fae5'
						})}
				>
					<div class="swatch" style="background:#166534"></div>
					<div>Forest<br /><small>#166534 · #ecfdf5</small></div>
				</div>
				<div
					class="preset"
					on:click={() =>
						(state.ui.theme = {
							accent: '#0e7490',
							accent2: '#06b6d4',
							payment: '#164e63',
							link: '#0e7490',
							bg1: '#e0f2fe',
							bg2: '#cffafe'
						})}
				>
					<div class="swatch" style="background:#0e7490"></div>
					<div>Ocean<br /><small>#0e7490 · #e0f2fe</small></div>
				</div>
				<div
					class="preset"
					on:click={() =>
						(state.ui.theme = {
							accent: '#6b21a8',
							accent2: '#a855f7',
							payment: '#4c1d95',
							link: '#6b21a8',
							bg1: '#eef2ff',
							bg2: '#f5f3ff'
						})}
				>
					<div class="swatch" style="background:#6b21a8"></div>
					<div>Midnight<br /><small>#6b21a8 · #eef2ff</small></div>
				</div>
				<div class="preset" on:click={() => (state.ui.theme = structuredClone(defaultTheme))}>
					<div class="swatch" style="background:#b45309"></div>
					<div>Autumn (default)<br /><small>#b45309 · #fff7ed</small></div>
				</div>
			</div>
		</div>
	</div>
{/if}

<!-- =========================
     SETTINGS MODAL (COMPONENT CANDIDATE)
========================= -->
{#if showSettings}
	<div
		class="modal"
		role="dialog"
		aria-modal="true"
		on:mousedown={(e) => e.currentTarget === e.target && (showSettings = false)}
	>
		<div class="panel" style="width:min(var(--panel-w), 96vw)">
			<div class="resizer" title="Drag to resize" on:mousedown={onResizerDown}></div>
			<header class="panel-head">
				<h2 id="modalTitle">Invoice Settings</h2>
				<div class="viewBtns">
					<button class="btn" on:click={() => setPanelWidth(360)}>Sidebar</button>
					<button
						class="btn"
						on:click={() => setPanelWidth(browser ? window.innerWidth * 0.5 : 600)}>Half</button
					>
					<button
						class="btn"
						on:click={() => setPanelWidth(browser ? window.innerWidth * 0.9 : 900)}>Full</button
					>
				</div>
				<button class="btn ghost" on:click={() => (showSettings = false)} aria-label="Close"
					>Close</button
				>
			</header>
			<div class="body">
				<!-- Labels -->
				<div class="field-row">
					<div class="field">
						<label>Invoice title label</label><input
							type="text"
							bind:value={state.labels.invoiceTitle}
							placeholder="INVOICE"
						/>
					</div>
					<div class="field">
						<label>Payment section label</label><input
							type="text"
							bind:value={state.labels.payment}
							placeholder="Payment Instructions"
						/>
					</div>
				</div>

				<hr />

				<!-- Meta -->
				<div class="field-row">
					<div class="field">
						<label>Invoice #</label><input type="text" bind:value={state.meta.invNumber} />
					</div>
					<div class="field">
						<label>PO / Ref #</label><input type="text" bind:value={state.meta.poRef} />
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label>Invoice date</label><input type="date" bind:value={state.meta.invDate} />
					</div>
					<div class="field">
						<label class="switch"
							><input type="checkbox" bind:checked={state.ui.dueEnabled} /> Show due date</label
						>
						<input type="date" bind:value={state.meta.dueDate} />
					</div>
				</div>

				<!-- Buyer -->
				<div class="section-title">Bill To</div>
				<div class="field-row">
					<div class="field">
						<label>Organization/Dept</label><input type="text" bind:value={state.buyer.org} />
					</div>
					<div class="field">
						<label>Attn / Building</label><input type="text" bind:value={state.buyer.dept} />
					</div>
				</div>
				<div class="field">
					<label>Address</label><input type="text" bind:value={state.buyer.addr1} />
				</div>
				<div class="field-row">
					<div class="field">
						<label>City</label><input type="text" bind:value={state.buyer.city} />
					</div>
					<div class="field">
						<label>Province</label><input type="text" bind:value={state.buyer.prov} />
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label>Postal Code</label><input type="text" bind:value={state.buyer.postal} />
					</div>
					<div class="field">
						<label>AP Email</label><input type="email" bind:value={state.buyer.ap} />
					</div>
				</div>

				<!-- Tax -->
				<div class="section-title">Tax</div>
				<div class="field-row">
					<div class="field">
						<label class="switch"
							><input type="checkbox" bind:checked={state.tax.enabled} /> Apply tax</label
						>
					</div>
					<div class="field">
						<label>Tax label</label><input
							type="text"
							bind:value={state.tax.label}
							placeholder="HST/GST"
						/>
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label>Tax rate %</label><input
							type="number"
							min="0"
							step="0.01"
							bind:value={state.tax.rate}
						/>
					</div>
					<div class="field">
						<label>Currency symbol</label><input
							type="text"
							bind:value={state.currency}
							placeholder="$"
						/>
					</div>
				</div>

				<!-- Line Items -->
				<div class="section-title">Line Items</div>
				<div class="items">
					{#each state.items as it, idx}
						<div class="item-row">
							<div class="field">
								<label>Description</label><input
									type="text"
									bind:value={state.items[idx].description}
								/>
							</div>
							<div class="field">
								<label>Qty</label><input
									type="number"
									min="0"
									step="1"
									bind:value={state.items[idx].qty}
								/>
							</div>
							<div class="field">
								<label>Rate</label><input
									type="number"
									min="0"
									step="0.01"
									bind:value={state.items[idx].rate}
								/>
							</div>
							<button
								class="remove"
								on:click={() => removeItem(idx)}
								aria-label="Remove item"
								title="Remove">&times;</button
							>
						</div>
					{/each}
					<button class="btn add-item" on:click={addItem} type="button">+ Add item</button>
				</div>

				<!-- Text blocks -->
				<div class="section-title">Text blocks</div>
				<div class="field">
					<label>Payment instructions</label>
					<textarea
						rows="5"
						bind:value={state.texts.payment}
						placeholder="e-Transfer to: email@example.com&#10;Cheque payable to: ...&#10;EFT/ACH: ..."
					></textarea>
				</div>
				<div class="field">
					<label>Small supplier note</label>
					<textarea
						rows="2"
						bind:value={state.texts.smallSupplier}
						placeholder="If not registered..."
					></textarea>
				</div>
				<div class="field">
					<label>Questions / Terms line</label>
					<textarea
						rows="2"
						bind:value={state.texts.questions}
						placeholder="Questions: ... • Terms: Net 30..."
					></textarea>
				</div>
				<div class="field-row">
					<div class="field">
						<label class="switch"
							><input type="checkbox" bind:checked={state.ui.showSmallSupplier} /> Show 'small supplier'
							note</label
						>
					</div>
					<div class="field">
						<label class="switch"
							><input type="checkbox" bind:checked={state.ui.showQuestions} /> Show 'questions' line</label
						>
					</div>
				</div>
			</div>
			<footer class="panel-foot">
				<button
					class="btn danger"
					on:click={() => {
						if (confirm('Reset this template to baseline?')) {
							state = TPLS[tplId]?.snapshot
								? structuredClone(TPLS[tplId].snapshot)
								: tplId === RESERVED.EMPTY
									? emptyState()
									: baseState();
						}
					}}>Reset</button
				>
				<div>
					<button class="btn" on:click={markSnapshot}>Save</button>
					<button
						class="btn primary"
						on:click={() => {
							markSnapshot();
							showSettings = false;
						}}>Save & Close</button
					>
				</div>
			</footer>
		</div>
	</div>
{/if}

<!-- =========================
     PROFILE / BRAND MODAL (COMPONENT CANDIDATE)
========================= -->
{#if showProfile}
	<div
		class="modal"
		role="dialog"
		aria-modal="true"
		on:mousedown={(e) => e.currentTarget === e.target && (showProfile = false)}
	>
		<div class="panel" style="width:min(520px,96vw)">
			<header class="panel-head">
				<h2>Your Profile</h2>
				<button class="btn ghost" on:click={() => (showProfile = false)} aria-label="Close"
					>Close</button
				>
			</header>
			<div class="body">
				<!-- Brand -->
				<div class="section-title">Brand</div>
				<div class="field-row">
					<div class="field">
						<label>Brand name</label><input
							type="text"
							bind:value={state.brand.name}
							placeholder="e.g., Black Label"
						/>
					</div>
					<div class="field">
						<label>Short / initials</label><input
							type="text"
							bind:value={state.brand.short}
							placeholder="Auto from name"
						/>
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label>Badge text</label><input
							type="text"
							bind:value={state.brand.logoText}
							placeholder="BL"
						/>
					</div>
					<div class="field">
						<label>Logo image URL</label><input
							type="text"
							bind:value={state.brand.logoUrl}
							placeholder="https://..."
						/>
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label class="switch"
							><input type="checkbox" bind:checked={state.brand.useLogoImage} /> Use image instead of
							text badge</label
						>
					</div>
					<div class="field">
						<label>Tagline template</label><input
							type="text"
							bind:value={state.brand.taglineTpl}
							placeholder="Web & Software — {{ name }}"
						/>
					</div>
				</div>

				<!-- Seller -->
				<div class="section-title">From</div>
				<div class="field-row">
					<div class="field">
						<label>Company</label><input type="text" bind:value={state.seller.company} />
					</div>
					<div class="field">
						<label>Full name</label><input type="text" bind:value={state.seller.name} />
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label>Email</label><input type="email" bind:value={state.seller.email} />
					</div>
					<div class="field">
						<label>Phone</label><input type="tel" bind:value={state.seller.phone} />
					</div>
				</div>
				<div class="field">
					<label>Street</label><input type="text" bind:value={state.seller.street} />
				</div>
				<div class="field-row">
					<div class="field">
						<label>City</label><input type="text" bind:value={state.seller.city} />
					</div>
					<div class="field">
						<label>Province</label><input type="text" bind:value={state.seller.prov} />
					</div>
				</div>
				<div class="field">
					<label>Postal Code</label><input type="text" bind:value={state.seller.postal} />
				</div>
				<div class="field-row">
					<div class="field">
						<label>Corporation #</label><input type="text" bind:value={state.seller.corpNo} />
					</div>
					<div class="field">
						<label>HST/GST #</label><input type="text" bind:value={state.seller.taxNumber} />
					</div>
				</div>
				<div class="small">
					Edits here apply immediately and count as unsaved until you **Save** in the Settings
					modal.
				</div>
			</div>
			<footer class="panel-foot">
				<button
					class="btn danger"
					on:click={() => {
						if (!confirm('Reset profile to template snapshot?')) return;
						const snap = TPLS[tplId]?.snapshot;
						if (snap) state.seller = structuredClone(snap.seller);
					}}>Reset Profile</button
				>
				<div>
					<button class="btn" on:click={markSnapshot}>Save</button>
					<button
						class="btn primary"
						on:click={() => {
							markSnapshot();
							showProfile = false;
						}}>Save & Close</button
					>
				</div>
			</footer>
		</div>
	</div>
{/if}

<!-- =========================
     TOASTS
========================= -->
<div class="toasts" aria-live="polite" aria-atomic="true">
	{#each toasts as t (t.id)}
		<div class="toast {t.kind === 'err' ? 'err' : ''}">{t.text}</div>
	{/each}
</div>

<style>
	:global(:root) {
		--ink: #0f172a;
		--muted: #64748b;
		--line: #e2e8f0;
		--accent: #b45309;
		--accent-2: #f59e0b;
		--payment-accent: #92400e;
		--link-color: #b45309;
		--bg-grad-1: #fff7ed;
		--bg-grad-2: #fef3c7;
		--panel-w: 420px;
	}
	* {
		box-sizing: border-box;
	}
	:global(body) {
		margin: 0;
		font-family:
			system-ui,
			-apple-system,
			Segoe UI,
			Roboto,
			Inter,
			Arial,
			sans-serif;
		color: var(--ink);
		background:
			radial-gradient(
				1200px 600px at -10% -20%,
				color-mix(in oklab, var(--bg-grad-1) 22%, transparent),
				transparent 60%
			),
			radial-gradient(
				1200px 600px at 110% 120%,
				color-mix(in oklab, var(--bg-grad-2) 22%, transparent),
				transparent 60%
			),
			linear-gradient(
				135deg,
				color-mix(in oklab, var(--bg-grad-1) 22%, transparent),
				color-mix(in oklab, var(--bg-grad-2) 22%, transparent)
			);
		background-attachment: fixed;
	}
	a {
		color: var(--link-color);
		text-decoration: none;
	}

	.toolbar {
		position: sticky;
		top: 0;
		z-index: 60;
		background: rgba(255, 255, 255, 0.75);
		backdrop-filter: blur(6px);
		border-bottom: 1px solid var(--line);
		padding: 0.75rem 1rem;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		justify-content: space-between;
	}
	.toolbar-left {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.toolbar-right {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.select {
		padding: 0.45rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		background: #fff;
		font-weight: 600;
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
	.btn.ghost {
		background: transparent;
		color: var(--accent);
		border-color: transparent;
	}
	.btn.danger {
		border-color: #ef4444;
		color: #ef4444;
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.wrap {
		padding: 2rem 1rem 6rem;
		max-width: 900px;
		margin: 0 auto;
	}
	.invoice {
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 2rem;
		background: #fff;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
	}
	/* Header grid per your spec */
	header {
		display: grid;
		grid-template-columns: minmax(360px, 1fr) minmax(420px, 1fr);
		grid-template-areas:
			'brand right'
			'meta  right';
		gap: 1rem 2rem;
		align-items: start;
	}
	.header-brand {
		grid-area: brand;
	}
	.header-meta {
		grid-area: meta;
	}
	.header-right {
		grid-area: right;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem 1.5rem;
		align-self: start;
	}

	h1 {
		margin: 0;
		font-size: 1.8rem;
		letter-spacing: 0.02em;
	}
	.label {
		color: var(--muted);
		font-size: 0.9rem;
	}
	.small {
		font-size: 0.9rem;
		color: var(--muted);
	}
	.grid2 {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem 2rem;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		margin-top: 1rem;
		background: #fff;
	}
	th,
	td {
		padding: 0.75rem;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
	}
	th {
		background: #f8fafc;
	}
	tfoot td {
		border-top: 2px solid var(--line);
		font-weight: 600;
	}
	.right {
		text-align: right;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.35rem;
	}
	.brand-mark {
		width: 36px;
		height: 36px;
		border-radius: 8px;
		border: 1px solid var(--line);
		background: linear-gradient(145deg, #fff, #f3f4f6);
		display: grid;
		place-items: center;
		font-weight: 900;
		color: var(--accent);
		overflow: hidden;
	}
	.brand-mark img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	#brandMarkText {
		font-weight: 900;
		letter-spacing: 0.5px;
	}

	.paybox {
		background: #fff;
		border: 1px solid var(--line);
		padding: 1rem;
		border-radius: 8px;
		margin-top: 1rem;
		position: relative;
	}
	.paybox::before {
		content: '';
		position: absolute;
		left: -1px;
		top: -1px;
		bottom: -1px;
		width: 6px;
		border-radius: 8px 0 0 8px;
		background: linear-gradient(
			180deg,
			var(--payment-accent),
			color-mix(in oklab, var(--payment-accent) 20%, white)
		);
	}
	#labelPayment {
		color: var(--payment-accent);
	}

	.note {
		margin-top: 1rem;
		font-size: 0.95rem;
		color: var(--muted);
	}
	.section-title {
		margin-top: 1rem;
		font-weight: 700;
	}

	/* FABs */
	.fab {
		position: fixed;
		right: 76px;
		bottom: 16px;
		z-index: 55;
		width: 48px;
		height: 48px;
		border-radius: 999px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: none;
		color: #fff;
		cursor: pointer;
		background: var(--accent);
		box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
	}
	.fab.alt {
		right: 140px;
		background: var(--accent-2);
	}
	#deleteTemplateFab {
		position: fixed;
		left: 16px;
		bottom: 16px;
		z-index: 55;
		width: 48px;
		height: 48px;
		border-radius: 999px;
		border: none;
		cursor: pointer;
		background: #ef4444;
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
	}
	.fab svg,
	#deleteTemplateFab svg {
		width: 22px;
		height: 22px;
	}

	/* Dirty bubbles */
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
	}
	.bubble.profile {
		bottom: 86px;
		right: 76px;
		background: #0ea5e9;
	}
	.bubble.settings {
		bottom: 86px;
		right: 16px;
		background: #111827;
	}

	/* Modal / Panels */
	.modal {
		position: fixed;
		inset: 0;
		background: rgba(15, 23, 42, 0.4);
		z-index: 80;
		display: flex;
		align-items: flex-end;
		justify-content: flex-end;
		padding: 2rem;
	}
	.panel {
		width: var(--panel-w);
		max-width: 98vw;
		max-height: 92vh;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 12px;
		overflow: hidden;
		display: grid;
		grid-template-rows: auto 1fr auto;
		position: relative;
	}
	.panel-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.6rem 0.75rem;
		border-bottom: 1px solid var(--line);
		gap: 0.5rem;
	}
	.panel-foot {
		display: flex;
		gap: 0.5rem;
		justify-content: space-between;
		padding: 0.75rem 1rem;
		border-top: 1px solid var(--line);
		background: #fafafa;
	}
	.body {
		padding: 1rem;
		overflow: auto;
		background: #fff;
	}
	.resizer {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 6px;
		cursor: ew-resize;
		background: linear-gradient(to right, transparent, rgba(0, 0, 0, 0.06));
	}
	.viewBtns {
		display: flex;
		gap: 0.35rem;
		align-items: center;
	}
	.viewBtns .btn {
		padding: 0.35rem 0.55rem;
		font-size: 0.85rem;
	}

	.field {
		margin-bottom: 0.75rem;
	}
	.field label {
		display: block;
		font-size: 0.9rem;
		color: var(--muted);
		margin-bottom: 0.25rem;
	}
	.field input[type='text'],
	.field input[type='email'],
	.field input[type='tel'],
	.field input[type='number'],
	.field input[type='date'],
	.field textarea,
	.field select {
		width: 100%;
		padding: 0.55rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		font-size: 0.95rem;
		background: #fff;
		color: var(--ink);
	}
	.field-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
	}
	.items {
		border: 1px dashed var(--line);
		padding: 0.5rem;
		border-radius: 0.5rem;
		background: #fcfcfc;
	}
	.item-row {
		display: grid;
		grid-template-columns: 1fr 64px 96px 28px;
		gap: 0.5rem;
		align-items: end;
		margin-bottom: 0.5rem;
	}
	.item-row .remove {
		background: transparent;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		height: 36px;
		cursor: pointer;
	}
	.item-row .remove:hover {
		border-color: #ef4444;
		color: #ef4444;
	}
	.add-item {
		margin-top: 0.25rem;
	}

	/* Color panel */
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
	#colorPanel .cols {
		display: grid;
		grid-template-columns: 1fr 180px;
		gap: 0.75rem;
	}
	#colorPanel .row {
		display: grid;
		grid-template-columns: 120px 1fr;
		gap: 0.5rem;
		align-items: center;
		margin-bottom: 0.5rem;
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
		margin-bottom: 0.5rem;
	}
	.swatch {
		width: 22px;
		height: 22px;
		border-radius: 4px;
		border: 1px solid var(--line);
	}
	.righty {
		display: flex;
		gap: 0.5rem;
		justify-content: flex-end;
		margin-top: 0.5rem;
	}

	/* Toasts */
	.toasts {
		position: fixed;
		left: 50%;
		transform: translateX(-50%);
		bottom: 20px;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		z-index: 90;
		pointer-events: none;
	}
	.toast {
		background: var(--accent);
		color: #fff;
		padding: 0.6rem 0.8rem;
		border-radius: 0.5rem;
		box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
		pointer-events: auto;
	}
	.toast.err {
		background: #7f1d1d;
	}

	/* Print */

	/* Responsive stack */
	@media (max-width: 860px) {
		header {
			grid-template-columns: 1fr;
			grid-template-areas:
				'brand'
				'right'
				'meta';
		}
		.header-right {
			grid-template-columns: 1fr;
		}
	}
</style>
