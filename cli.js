#!/usr/bin/env node
// node cli.js <invoice.json> [--out folder] [--name "File name"] [--details file] [--no-pdf]
import {
	readFileSync,
	writeFileSync,
	mkdirSync,
	mkdtempSync,
	existsSync,
	statSync,
	rmSync
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { invoice, money, page, problems, totals } from './src/lib/invoice/invoice.js';

const fail = (error) => {
	console.error(JSON.stringify({ ok: false, error }, null, 2));
	process.exit(1);
};

function browser() {
	const win = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
		.filter(Boolean)
		.flatMap((p) => [
			join(p, 'Microsoft/Edge/Application/msedge.exe'),
			join(p, 'Google/Chrome/Application/chrome.exe')
		]);
	return [
		process.env.INVOICE_BROWSER,
		...win,
		'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
		'/usr/bin/google-chrome',
		'/usr/bin/chromium'
	].find((p) => p && existsSync(p));
}

async function pdf(html, file) {
	const exe = browser();
	if (!exe) fail('No Edge or Chrome found. Set INVOICE_BROWSER, or use --no-pdf.');
	const profile = mkdtempSync(join(tmpdir(), 'invoice-'));
	rmSync(file, { force: true });
	spawnSync(
		exe,
		[
			'--headless=new',
			'--disable-gpu',
			'--no-first-run',
			`--user-data-dir=${profile}`,
			'--no-pdf-header-footer',
			`--print-to-pdf=${file}`,
			pathToFileURL(html).href
		],
		{ timeout: 60000 }
	);
	// Edge can return before the file is written, so wait for a complete PDF.
	for (let i = 0; i < 100; i++) {
		if (
			existsSync(file) &&
			statSync(file).size &&
			readFileSync(file).subarray(-32).includes('%%EOF')
		) {
			try {
				rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
			} catch {
				/* still closing */
			}
			return;
		}
		await new Promise((r) => setTimeout(r, 200));
	}
	fail('The browser did not produce a PDF.');
}

let args;
try {
	args = parseArgs({
		allowPositionals: true,
		options: {
			out: { type: 'string' },
			name: { type: 'string' },
			details: { type: 'string' },
			'no-pdf': { type: 'boolean' }
		}
	});
} catch (e) {
	fail(e.message);
}
const [source] = args.positionals;
if (!source)
	fail(
		'Usage: node cli.js <invoice.json> [--out folder] [--name "File name"] [--details file] [--no-pdf]'
	);

const read = (file) => {
	try {
		return JSON.parse(readFileSync(file, 'utf8'));
	} catch (e) {
		return fail(`${file}: ${e.message}`);
	}
};
// Your own company details. They stay out of git, so a fresh copy of this repo has none.
const details = args.values.details ?? fileURLToPath(new URL('./my-details.json', import.meta.url));
const hasDetails = args.values.details !== undefined || existsSync(details);

const inv = invoice(read(source), hasDetails ? read(details) : {});
const found = problems(inv);
if (found.length && !hasDetails)
	found.push('my-details.json is missing: copy examples/my-details.json here and fill it in');
if (found.length) fail(found);

const out = resolve(args.values.out ?? dirname(source));
const name = args.values.name ?? basename(source, '.json');
mkdirSync(out, { recursive: true });
const html = join(out, `${name}.html`);
writeFileSync(
	html,
	page(inv, readFileSync(new URL('./src/lib/invoice/invoice.css', import.meta.url), 'utf8'))
);
const file = join(out, `${name}.pdf`);
if (!args.values['no-pdf']) await pdf(html, file);
const t = totals(inv);
const $ = (c) => money(c, inv.currency);
console.log(
	JSON.stringify(
		{
			ok: true,
			invoice: inv.meta.invNumber,
			billTo: inv.buyer.org,
			subtotal: $(t.subtotal),
			tax: $(t.tax),
			due: $(t.due),
			html,
			pdf: args.values['no-pdf'] ? null : file
		},
		null,
		2
	)
);
