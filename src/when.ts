import { tx } from './i18n';
/** Game dates are Japan time. Some tables store years 1000 early (1026 = 2026). */
export function jst(s: string | undefined | null): number {
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T]?(\d{1,2}:\d{2}(?::\d{2})?)?/.exec(s ?? '');
  if (!m) return NaN;
  const year = Number(m[1]) < 2000 ? Number(m[1]) + 1000 : Number(m[1]);
  const time = (m[4] ?? '00:00').split(':').map((x) => x.padStart(2, '0'));
  while (time.length < 3) time.push('00');
  return Date.parse(`${year}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T${time.join(':')}+09:00`);
}

/** "2026-12-10" (Japan time), or "" when the date cannot be read. */
export function day(s: string | undefined | null): string {
  const t = jst(s);
  return Number.isNaN(t) ? '' : new Date(t + 9 * 3600_000).toISOString().slice(0, 10);
}

/** "2026-12-10 – 2026-12-17", "From 2026-12-10", "Until 2026-12-17" or "". */
export function period(start?: string | null, end?: string | null): string {
  const a = day(start);
  const b = always(end) ? '' : day(end);
  return a && b ? `${a} – ${b}` : a ? tx(`From ${a}`, `${a}〜`) : b ? tx(`Until ${b}`, `〜${b}`) : '';
}

/** No end, or an end so far ahead the game means "permanent". */
const always = (end?: string | null) => !end || jst(end) > Date.UTC(2090, 0, 1);

export type Status = 'now' | 'always' | 'soon' | 'ended';

/** Where a dated thing stands at `now`: open now (with an end), always open, not started, or over. */
export function statusOf(start: string | undefined | null, end: string | undefined | null, now: number): Status {
  if (start && jst(start) > now) return 'soon';
  if (always(end)) return 'always';
  return jst(end) <= now ? 'ended' : 'now';
}
