import type { Gacha, GachaPull } from './data';

/** How a banner is paid for, from its pull buttons. */
export type GachaPay = 'any' | 'paid' | 'free' | 'money';
export const PAY_LABEL: Record<GachaPay, string> = {
  any: 'Paid or free crystals',
  paid: 'Paid crystals only',
  free: 'Free crystals',
  money: 'Direct purchase',
};

/** stone = either kind of crystal; paid_coin = paid ones only; free_coin = free ones; payment = real money. */
export function payOf(g: Gacha): GachaPay {
  const keys = new Set((g.pulls ?? []).filter((p) => p.cost[2] > 0 || p.cost[1] === 'payment').map((p) => p.cost[1]));
  if (keys.has('stone')) return 'any';
  if (keys.has('paid_coin')) return 'paid';
  if (keys.has('free_coin')) return 'free';
  return keys.has('payment') ? 'money' : 'any';
}

export type GachaKind = 'normal' | 'step' | 'select';
export const KIND_LABEL: Record<GachaKind, string> = { normal: 'Normal', step: 'Step-up', select: 'Select' };
export const kindOf = (g: Gacha): GachaKind => (g.type === 'step' ? 'step' : g.select ? 'select' : 'normal');

/** Special rules a banner can carry, each read from the data (pulls, flags, title). */
export const RULES = [
  { id: 'legend', label: 'Legend guaranteed', test: (g: Gacha) => !!g.pulls?.some((p) => p.sure === 'legend') },
  { id: 'epic', label: 'Epic+ guaranteed', test: (g: Gacha) => !!g.pulls?.some((p) => p.sure === 'epic') },
  { id: 'daily', label: 'Daily deal', test: (g: Gacha) => !!g.pulls?.some((p) => p.daily) },
  { id: 'limited', label: 'Limited pulls', test: (g: Gacha) => !!g.pulls?.some((p) => p.limit && !p.daily) },
  { id: 'medal', label: 'Gacha medals', test: (g: Gacha) => !!g.pulls?.some((p) => p.bonus?.some((b) => b[0] === 'gachamedal')) },
  { id: 'featured', label: 'Featured units', test: (g: Gacha) => !!g.pickup?.length },
  { id: 'rerun', label: 'Rerun', test: (g: Gacha) => (g.titleJa ?? g.title).includes('復刻') },
  { id: 'collab', label: 'Collab', test: (g: Gacha) => /コラボ/.test(g.titleJa ?? g.title) },
  { id: 'beginner', label: 'Beginner', test: (g: Gacha) => !!g.beginner },
] as const;
export type RuleId = (typeof RULES)[number]['id'];

/** "10 pulls", "1 pull". */
export const drawLabel = (p: GachaPull) => `${p.draw ?? 1} pull${(p.draw ?? 1) > 1 ? 's' : ''}`;

/** "Once a day", "3 times", "" (no limit). */
export const limitLabel = (p: GachaPull) =>
  !p.limit ? '' : p.daily ? (p.limit === 1 ? 'Once a day' : `${p.limit} a day`) : p.limit === 1 ? 'Once' : `${p.limit} times`;

export const SURE_LABEL = { epic: 'Epic or better guaranteed', legend: 'Legend guaranteed' } as const;
