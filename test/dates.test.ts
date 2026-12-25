import test from 'node:test';
import assert from 'node:assert/strict';
import { inDateRange } from '../src/lib/invoice/dates.ts';

test('days are read in local time, both ends included', () => {
	const at = (h: number, m = 0) => new Date(2026, 0, 15, h, m).getTime();
	for (const t of [at(0), at(3), at(23, 59)]) assert.ok(inDateRange(t, '2026-01-15', '2026-01-15'));
	assert.ok(!inDateRange(at(0) - 1, '2026-01-15', ''));
	assert.ok(!inDateRange(at(24), '', '2026-01-15'));
	assert.ok(inDateRange(at(3), '', ''));
});
