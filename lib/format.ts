// Launch Radar: the small shared helpers — clamping, rounding, day counts and the money
// strings the farm plans quote. Pure functions of their arguments; nothing here reads a clock,
// a file or the network, so a run's bytes never depend on when it runs.

/** Clamp `n` into the closed range lo..hi. */
export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Round to four decimal places: the precision the board's model breakdown is stated at. */
export const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** Round to two decimal places, for ratios the dashboard prints. */
export const round2 = (n: number): number => Math.round(n * 100) / 100;

const DAY_MS = 86_400_000;

/** A whole day count from `listed_at` to `as_of`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** A dollar figure the way a plan quotes it: whole dollars from $100 up, cents below. */
export const money = (n: number): string =>
  n >= 100 ? `$${Math.round(n)}` : `$${n.toFixed(2).replace(/\.?0+$/, '')}`;

/** A compact dollar figure for the model's own text: $1.2M, $340K, $95. */
export function moneyShort(n: number): string {
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (Math.abs(n) >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return money(n);
}

/** Whole-percent text with a sign, for growth figures quoted inside a sentence. */
export function pctText(n: number | null): string {
  if (n === null) return 'unreported';
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;
}
