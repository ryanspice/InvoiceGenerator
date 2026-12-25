import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { invoice, markText, money, problems, render, totals } from '../src/lib/invoice/invoice.js';

const read = (n) =>
	JSON.parse(readFileSync(new URL(`../examples/${n}.json`, import.meta.url), 'utf8'));
const ME = {
	seller: {
		company: 'Maple Web Design',
		email: 'hello@maple.test',
		city: 'London',
		prov: 'ON',
		taxNumber: '123456789 RT0001'
	}
};
const example = (n) => invoice(read(n), ME);
const cli = (...a) =>
	spawnSync(process.execPath, ['cli.js', ...a], {
		cwd: new URL('..', import.meta.url),
		encoding: 'utf8'
	});

test('deposit has no tax line; the final invoice taxes the full price, then takes the deposit off', () => {
	assert.equal(totals(example('deposit')).due, 50000);
	assert.doesNotMatch(render(example('deposit')), /HST/);
	const t = totals(example('final'));
	assert.deepEqual([t.subtotal, t.tax, t.due], [100000, 13000, 63000]);
	assert.match(render(example('final')), /HST\/GST #: /);
});
test('lines add up to the subtotal in cents', () => {
	const t = totals(
		invoice({ items: Array(3).fill({ description: 'x', qty: 0.333, rate: 10.01 }) })
	);
	assert.equal(
		t.subtotal,
		t.lines.reduce((a, b) => a + b, 0)
	);
	assert.equal(totals(invoice({ items: [{ description: 'x', qty: 1, rate: 1.005 }] })).due, 101);
	assert.equal(money(-123456), '-$1,234.56');
});
test('values are escaped', () => {
	const inv = example('deposit');
	inv.buyer.org = '<img src=x onerror=alert(1)>';
	inv.ui.theme.accent = 'red;background:url(x)';
	assert.doesNotMatch(render(inv), /<img|url\(x\)/);
});
test("the code holds nobody's details; they come from my-details.json", () => {
	assert.equal(Object.values(invoice().seller).join(''), '');
	assert.match(problems(invoice(read('deposit'))).join(), /seller: company or name is missing/);
	const inv = example('deposit');
	assert.equal(inv.seller.company, 'Maple Web Design');
	assert.equal(
		inv.texts.payment,
		'e-Transfer to: hello@maple.test\nCheque payable to: Maple Web Design'
	);
	// The invoice itself wins over your details, and an emptied payment box stays empty.
	const other = invoice({ seller: { company: 'Other' }, texts: { payment: '' } }, ME);
	assert.deepEqual([other.seller.company, other.seller.city], ['Other', 'London']);
	assert.equal(other.texts.payment, '');
	assert.equal(invoice({}, { texts: { payment: 'Cash' } }).texts.payment, 'Cash');
});
test('the sample details are refused until they are filled in', () => {
	assert.deepEqual(problems(invoice(read('deposit'), read('my-details'))), [
		'placeholder text is still in the invoice'
	]);
});
test('incomplete invoices are refused', () => {
	assert.ok(problems(invoice()).length >= 2);
	assert.deepEqual(problems(example('deposit')), []);
	const bad = example('final');
	bad.items[0].rate = 'abc';
	bad.credits[0].amount = 99999;
	bad.seller.taxNumber = '';
	assert.equal(problems(bad).length, 3);
});
test('templates saved by the old editor still load', () => {
	const inv = invoice({
		state: {
			buyer: { org: 'Old' },
			items: [{ description: 'x', qty: 1, rate: 5 }],
			texts: { payment: 'p' }
		}
	});
	assert.deepEqual(inv.credits, []);
	assert.equal(totals(inv).due, 500);
});
test('headings, notes, dividers, subtotals and discounts', () => {
	const inv = invoice({
		buyer: { org: 'Client' },
		seller: ME.seller,
		tax: { enabled: true },
		items: [
			{ type: 'title', label: 'Design <b>' },
			{ description: 'Logo', qty: 1, rate: 100 },
			{ type: 'subtotal', label: 'Design total' },
			{ type: 'divider' },
			{ description: 'Hidden', qty: 1, rate: 999, hidden: true },
			{ description: 'Hosting', qty: 2, rate: 50 },
			{ type: 'note', label: 'Paid yearly' },
			{ type: 'discount', label: 'Friend', amount: 20 }
		],
		credits: [{ description: 'Deposit', amount: 50 }]
	});
	const t = totals(inv);
	assert.deepEqual(t.lines, [null, 10000, 10000, null, null, 10000, null, -2000]);
	// The discount lowers the tax; the deposit does not.
	assert.deepEqual([t.subtotal, t.tax, t.due], [18000, 2340, 15340]);
	assert.deepEqual(problems(inv), []);
	const html = render(inv);
	assert.match(html, /Design &lt;b&gt;/);
	assert.doesNotMatch(html, /Hidden/);
});
test('a heading left as "Section title" is refused', () => {
	const inv = example('deposit');
	inv.items.push({ type: 'title', label: 'Section title' });
	assert.equal(problems(inv).length, 1);
	inv.items[1].label = '';
	assert.equal(problems(inv).length, 1);
});
test('the mark comes from the company name unless it is set', () => {
	assert.equal(markText('Maple Web Design'), 'MWD');
	assert.equal(markText('1234567 Canada Inc.'), '1CI');
	assert.equal(markText('Acme'), 'Ac');
	assert.match(render(example('deposit')), /class="mark">MWD</);
	const inv = invoice({ brand: { autoMark: false, markText: 'RS' } });
	assert.match(render(inv), /class="mark">RS</);
});
test('exports and both older template shapes load', () => {
	const exported = invoice({ state: { seller: { company: 'A' } }, profile: { company: 'B' } });
	assert.equal(exported.seller.company, 'B');
	const first = invoice({ brand: { name: 'Black Label', short: 'BL', logoText: 'BLK' } });
	assert.deepEqual([first.brand.company, first.brand.markText], ['Black Label', 'BLK']);
	assert.equal(invoice({ items: [{ type: 'note', text: 'hi' }] }).items[0].label, 'hi');
});
test('the tax label is printed as written', () => {
	const inv = invoice({ tax: { enabled: true, label: 'HST/GST included', rate: 13 } }, ME);
	assert.match(render(inv), /HST\/GST included \(13%\)/);
	assert.match(render(inv), /HST\/GST included #: 123456789 RT0001/);
});
test('command line writes a page, and exits 1 with reasons on bad input', () => {
	const out = mkdtempSync(join(tmpdir(), 'invoice-test-'));
	const me = join(out, 'me.json');
	writeFileSync(me, JSON.stringify(ME));
	const ok = cli('examples/final.json', '--out', out, '--details', me, '--no-pdf');
	assert.equal(ok.status, 0, ok.stderr);
	assert.equal(JSON.parse(ok.stdout).due, '$630.00');
	assert.match(readFileSync(join(out, 'final.html'), 'utf8'), /Maple Web Design[^]*Total Due/);
	writeFileSync(join(out, 'bad.json'), '{}');
	const bad = cli(join(out, 'bad.json'), '--details', me, '--no-pdf');
	assert.equal(bad.status, 1);
	assert.equal(JSON.parse(bad.stderr).ok, false);
});
