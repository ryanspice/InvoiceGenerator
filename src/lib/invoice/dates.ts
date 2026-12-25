/**
 * Whether a moment falls between two days (YYYY-MM-DD, both included, either may be empty).
 * Days are read in local time: `new Date('2026-01-15')` would mean midnight UTC instead.
 */
export function inDateRange(timestamp: number, start: string, end: string): boolean {
	if (start && timestamp < new Date(`${start}T00:00:00`).getTime()) return false;
	if (end && timestamp > new Date(`${end}T23:59:59.999`).getTime()) return false;
	return true;
}
