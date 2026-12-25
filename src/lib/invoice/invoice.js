// The one place invoices are defined, totalled, checked and drawn.
// Plain JavaScript with no dependencies: used by the web editor and by cli.js.

/** Blank on purpose, because this code is public. Your details go in my-details.json. */
const SELLER = {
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

export const THEME = {
	accent: '#111827',
	accent2: '#334155',
	payment: '#4c1d95',
	link: '#111827',
	bg1: '#ffffff',
	bg2: '#f8fafc'
};

/** What the editor puts in a new heading or note. Never belongs on a finished invoice. */
export const PLACEHOLDERS = { title: 'Section title', note: 'Note text' };

const DEFAULTS = {
	labels: { invoiceTitle: 'INVOICE', payment: 'Payment Instructions' },
	meta: { invNumber: '1', poRef: '', invDate: '', dueDate: '' },
	ui: {
		dueEnabled: false,
		showSmallSupplier: false,
		showQuestions: false,
		panelW: 420,
		theme: THEME
	},
	brand: {
		/** Shown beside the mark. Empty means the seller's name. */
		company: '',
		subtitle: '',
		/** Make the mark from the company name, such as 1CI. */
		autoMark: true,
		markText: '',
		markSize: 44,
		logoData: null,
		footerLogoData: null
	},
	seller: SELLER,
	buyer: { org: '', dept: '', addr1: '', city: '', prov: '', postal: '', ap: '' },
	tax: { enabled: false, label: 'HST/GST', rate: 13 },
	currency: '$',
	items: [],
	/** Amounts taken off after tax, such as a deposit already paid. */
	credits: [],
	texts: {
		/** Made from the seller's details unless it is given. */
		payment: '',
		notes: '',
		smallSupplier: 'If not registered to collect HST/GST (small supplier), no tax is charged.',
		questions: ''
	}
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function merge(base, over) {
	if (!isObject(base)) return over === undefined ? structuredClone(base) : structuredClone(over);
	const out = {};
	for (const k of new Set([...Object.keys(base), ...Object.keys(over ?? {})]))
		out[k] = k in base ? merge(base[k], over?.[k]) : structuredClone(over[k]);
	return out;
}

/** Today in local time, or a number of days from now, as YYYY-MM-DD. */
export function today(addDays = 0) {
	const d = new Date();
	d.setDate(d.getDate() + addDays);
	return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** Initials for the mark: "Maple Web Design" gives MWD, "Acme" gives Ac. */
export function markText(company) {
	const words = String(company || '')
		.split(/\s+/)
		.filter(Boolean);
	if (words.length > 1)
		return words
			.slice(0, 3)
			.map((w) => w[0])
			.join('')
			.toUpperCase();
	const s = (words[0] ?? '').replace(/[^\p{L}\p{N}]/gu, '');
	return s.slice(0, 1).toUpperCase() + s.slice(1, 2).toLowerCase();
}

/** The first editor (saved as invoiceTemplates_v2) described the brand differently. */
function brandFrom(old) {
	const { name = '', short = '', logoText = '', logoUrl, useLogoImage, taglineTpl, ...brand } = old;
	const mark = logoText.trim() || short.trim();
	if (name && !brand.company) brand.company = name;
	if (mark && brand.markText === undefined)
		Object.assign(brand, { autoMark: false, markText: mark });
	if (useLogoImage && logoUrl && !brand.logoData) brand.logoData = logoUrl;
	if (taglineTpl && !brand.subtitle)
		brand.subtitle = taglineTpl
			.replace(/\{\{\s*name\s*\}\}/g, name)
			.replace(/\{\{\s*short\s*\}\}/g, mark);
	return brand;
}

/** Payment lines from whatever details the seller gave. */
function payTo({ email, company, name }) {
	const payee = company || name;
	return [email && `e-Transfer to: ${email}`, payee && `Cheque payable to: ${payee}`]
		.filter(Boolean)
		.join('\n');
}

/**
 * Fill anything missing, first from your own details, then from the defaults. Takes partial
 * JSON, a JSON export from the editor ({ state, profile }) and templates saved by either
 * older editor. `own` is the contents of my-details.json: any part of an invoice.
 */
export function invoice(data = {}, own = {}) {
	const source = data.state ?? data;
	const inv = merge(merge(DEFAULTS, own), {
		...source,
		brand: brandFrom(source.brand ?? {}),
		seller: { ...source.seller, ...(data.state && data.profile) }
	});
	for (const it of inv.items)
		if (it.type === 'note' && !it.label && it.text) {
			it.label = it.text;
			delete it.text;
		}
	if ((source.texts?.payment ?? own.texts?.payment) === undefined)
		inv.texts.payment = payTo(inv.seller);
	inv.meta.invDate ||= today();
	return inv;
}

const cents = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100);

const isPriced = (it) => !it.type || it.type === 'item';

/**
 * All totals in cents, so lines always add up to the total shown.
 * Discounts come off before tax. Credits, such as a deposit already paid, come off after tax.
 */
export function totals(inv) {
	let subtotal = 0;
	const lines = inv.items.map((it) => {
		if (it.hidden) return null;
		if (it.type === 'subtotal') return subtotal;
		const amount = isPriced(it)
			? cents(Number(it.qty || 0) * Number(it.rate || 0))
			: it.type === 'discount'
				? -cents(it.amount)
				: null;
		subtotal += amount ?? 0;
		return amount;
	});
	const tax = inv.tax.enabled ? Math.round((subtotal * Number(inv.tax.rate || 0)) / 100) : 0;
	const credits = inv.credits.map((c) => cents(c.amount));
	return {
		lines,
		subtotal,
		tax,
		credits,
		due: subtotal + tax - credits.reduce((a, b) => a + b, 0)
	};
}

export function money(c, currency = '$') {
	const n = (Math.abs(c) / 100).toLocaleString('en-CA', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	return (c < 0 ? '-' : '') + currency + n;
}

/** Problems that should stop an invoice going out. */
export function problems(inv) {
	const out = [];
	const need = (ok, msg) => ok || out.push(msg);
	const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
	const isNumber = (v) => v !== '' && v !== null && Number.isFinite(Number(v));
	need(inv.seller.company || inv.seller.name, 'seller: company or name is missing');
	need(inv.buyer.org, 'buyer.org is missing');
	need(String(inv.meta.invNumber).trim(), 'meta.invNumber is missing');
	need(isDate(inv.meta.invDate), 'meta.invDate must be YYYY-MM-DD');
	need(!inv.ui.dueEnabled || isDate(inv.meta.dueDate), 'meta.dueDate must be YYYY-MM-DD');
	need(
		inv.items.some((it) => !it.hidden && isPriced(it)),
		'items is empty'
	);
	inv.items.forEach((it, i) => {
		if (it.hidden) return;
		if (isPriced(it)) {
			need(it.description?.trim(), `items[${i}].description is missing`);
			need(isNumber(it.qty) && isNumber(it.rate), `items[${i}] needs a numeric qty and rate`);
		} else if (it.type === 'title' || it.type === 'note') {
			need(
				it.label?.trim() && it.label.trim() !== PLACEHOLDERS[it.type],
				`items[${i}] is a ${it.type} with no text of its own`
			);
		} else if (it.type === 'discount') {
			need(isNumber(it.amount) && Number(it.amount) >= 0, `items[${i}].amount must be 0 or more`);
		} else {
			need(
				it.type === 'divider' || it.type === 'subtotal',
				`items[${i}].type "${it.type}" is not known`
			);
		}
	});
	inv.credits.forEach((c, i) => {
		need(c.description?.trim(), `credits[${i}].description is missing`);
		need(isNumber(c.amount) && Number(c.amount) >= 0, `credits[${i}].amount must be 0 or more`);
	});
	need(!inv.tax.enabled || inv.seller.taxNumber, 'tax is on but seller.taxNumber is missing');
	need(!inv.tax.enabled || isNumber(inv.tax.rate), 'tax.rate must be a number');
	need(inv.texts.payment.trim(), 'texts.payment is missing');
	need(
		!/####|example\.com|\[(accounts payable contact|ap email)\]/i.test(render(inv)),
		'placeholder text is still in the invoice'
	);
	need(totals(inv).due >= 0, 'the total due is below zero');
	return out;
}

const esc = (s) =>
	String(s ?? '').replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
	);
const text = (s) => esc(s).replace(/\n/g, '<br>');
const line = (s, tag = 'div') => (s ? `<${tag}>${esc(s)}</${tag}>` : '');
const colour = (c, fallback) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : fallback);

function phone(v) {
	const d = String(v || '')
		.replace(/\D/g, '')
		.replace(/^1(?=\d{10}$)/, '');
	return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : v;
}
const image = (src) => (/^(data:image\/|https?:\/\/|blob:)/i.test(src ?? '') ? esc(src) : '');
function mark(b, company) {
	if (image(b.logoData)) return `<img alt="" src="${image(b.logoData)}">`;
	return esc((!b.autoMark && b.markText) || markText(company));
}
const place = (p) =>
	[p.city, [p.prov, p.postal].filter(Boolean).join(' ')].filter(Boolean).join(', ');

/** The invoice itself, as HTML. Every value is escaped. */
export function render(inv) {
	const { seller: s, buyer: b, meta: m, brand, tax } = inv;
	const t = totals(inv);
	const $ = (c) => esc(money(c, inv.currency));
	const company = brand.company || s.company || s.name;
	const taxLabel = tax.label || 'Tax';
	const meta = (label, value) =>
		value ? `<div><dt>${label}:</dt><dd>${esc(value)}</dd></div>` : '';
	const total = (label, value, cls = '') =>
		`<tr class="total ${cls}"><td colspan="3">${esc(label)}</td><td>${value}</td></tr>`;
	const row = (it, i) => {
		if (it.hidden) return '';
		if (it.type === 'title' || it.type === 'note')
			return `<tr class="${it.type}"><td colspan="4">${text(it.label)}</td></tr>`;
		if (it.type === 'divider') return '<tr class="divider"><td colspan="4"><hr></td></tr>';
		if (it.type === 'subtotal') return total(it.label || 'Subtotal', $(t.lines[i]), 'running');
		if (it.type === 'discount') return total(it.label || 'Discount', $(t.lines[i]), 'discount');
		return `<tr><td>${text(it.description)}</td><td>${esc(Number(it.qty || 0))}</td><td>${$(cents(it.rate))}</td><td>${$(t.lines[i])}</td></tr>`;
	};
	const size = Math.min(96, Math.max(28, Number(brand.markSize) || 44));
	return `<article class="invoice" style="--accent:${colour(inv.ui.theme.accent, THEME.accent)};--pay:${colour(inv.ui.theme.payment, THEME.payment)};--link:${colour(inv.ui.theme.link, THEME.link)};--mark:${size}px">
<div class="brand"><span class="mark">${mark(brand, company)}</span><div><strong>${esc(company)}</strong>${line(brand.subtitle, 'small')}</div></div>
<h1>${esc(inv.labels.invoiceTitle || 'INVOICE')}</h1>
<dl class="meta">${meta('Invoice #', m.invNumber)}${meta('Invoice Date', m.invDate)}${inv.ui.dueEnabled ? meta('Due Date', m.dueDate) : ''}${meta('PO/Ref #', m.poRef)}</dl>
<div class="parties"><section><h2>From</h2><strong>${esc(s.company)}</strong>${line(s.name)}${line(s.street)}${line(place(s))}${line(phone(s.phone))}${s.email ? `<div><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></div>` : ''}${s.corpNo ? `<div class="muted">Corp #: ${esc(s.corpNo)}</div>` : ''}${tax.enabled && s.taxNumber ? `<div class="muted">${esc(taxLabel)} #: ${esc(s.taxNumber)}</div>` : ''}</section>
<section><h2>Bill To</h2><strong>${esc(b.org)}</strong>${line(b.dept)}${line(b.addr1)}${line(place(b))}${line(b.ap)}</section></div>
<table><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
<tbody>${inv.items.map(row).join('')}</tbody>
<tfoot>${total('Subtotal', $(t.subtotal))}${tax.enabled ? total(`${taxLabel} (${Number(tax.rate)}%)`, $(t.tax)) : ''}${inv.credits.map((c, i) => total(c.description, $(-t.credits[i]))).join('')}${total('Total Due', $(t.due), 'due')}</tfoot></table>
<section class="pay"><h2>${esc(inv.labels.payment || 'Payment Instructions')}</h2><p>${text(inv.texts.payment)}</p>${image(brand.footerLogoData) ? `<img class="footer-logo" alt="" src="${image(brand.footerLogoData)}">` : ''}</section>
${inv.texts.notes ? `<p class="note">${text(inv.texts.notes)}</p>` : ''}${inv.ui.showSmallSupplier ? `<p class="note">${text(inv.texts.smallSupplier)}</p>` : ''}${inv.ui.showQuestions && inv.texts.questions ? `<p class="note">${text(inv.texts.questions)}</p>` : ''}
</article>`;
}

/** A complete, self-contained page. Pass the contents of invoice.css. */
export function page(inv, css) {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(`Invoice ${inv.meta.invNumber} - ${inv.seller.company}`)}</title><style>body{margin:0}${css}</style></head><body>${render(inv)}</body></html>`;
}
