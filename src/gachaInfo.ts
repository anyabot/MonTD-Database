import type { Gacha, GachaPull } from './data';
import { JA, tx } from './i18n';

/** How a banner is paid for, from its pull buttons. */
export type GachaPay = 'any' | 'paid' | 'free' | 'money';
export const PAY_LABEL: Record<GachaPay, string> = {
  any: tx('Paid or free crystals', '有償・無償クリスタル'),
  paid: tx('Paid crystals only', '有償クリスタル限定'),
  free: tx('Free crystals', '無償クリスタル'),
  money: tx('Direct purchase', '直接購入'),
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
export const KIND_LABEL: Record<GachaKind, string> = { normal: tx('Normal', '通常'), step: tx('Step-up', 'ステップアップ'), select: tx('Select', 'セレクト') };
export const kindOf = (g: Gacha): GachaKind => (g.type === 'step' ? 'step' : g.select ? 'select' : 'normal');

/** Special rules a banner can carry, each read from the data (pulls, flags, title). */
export const RULES = [
  { id: 'legend', label: tx('Legend guaranteed', 'レジェンド確定'), test: (g: Gacha) => !!g.pulls?.some((p) => p.sure === 'legend') },
  { id: 'epic', label: tx('Epic+ guaranteed', 'エピック以上確定'), test: (g: Gacha) => !!g.pulls?.some((p) => p.sure === 'epic') },
  { id: 'daily', label: tx('Daily deal', '1日限定'), test: (g: Gacha) => !!g.pulls?.some((p) => p.daily) },
  { id: 'limited', label: tx('Limited pulls', '回数限定'), test: (g: Gacha) => !!g.pulls?.some((p) => p.limit && !p.daily) },
  { id: 'medal', label: tx('Gacha medals', 'ガチャメダル'), test: (g: Gacha) => !!g.pulls?.some((p) => p.bonus?.some((b) => b[0] === 'gachamedal')) },
  { id: 'featured', label: tx('Featured units', 'ピックアップ'), test: (g: Gacha) => !!g.pickup?.length },
  { id: 'rerun', label: tx('Rerun', '復刻'), test: (g: Gacha) => (g.titleJa ?? g.title).includes('復刻') },
  { id: 'collab', label: tx('Collab', 'コラボ'), test: (g: Gacha) => /コラボ/.test(g.titleJa ?? g.title) },
  { id: 'beginner', label: tx('Beginner', 'ビギナー'), test: (g: Gacha) => !!g.beginner },
] as const;
export type RuleId = (typeof RULES)[number]['id'];

/** "10 pulls", "1 pull". */
export const drawLabel = (p: GachaPull) => (JA ? `${p.draw ?? 1}回` : `${p.draw ?? 1} pull${(p.draw ?? 1) > 1 ? 's' : ''}`);

/** "Once a day", "3 times", "" (no limit). */
export const limitLabel = (p: GachaPull) =>
  !p.limit ? '' : JA ? `${p.daily ? '1日' : ''}${p.limit}回まで`
    : p.daily ? (p.limit === 1 ? 'Once a day' : `${p.limit} a day`) : p.limit === 1 ? 'Once' : `${p.limit} times`;

export const SURE_LABEL = { epic: tx('Epic or better guaranteed', 'エピック以上確定'), legend: tx('Legend guaranteed', 'レジェンド確定') };
