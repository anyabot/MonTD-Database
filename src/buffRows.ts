// Every effect a character gives, as rows: the Buffs page ranks them, the character search filters on them.
import { useMemo } from 'react';
import { useCharacters, useEffectNames, useTalents, type Character } from './data';
import { effectsOf, type EffectNames } from './effects';
import type { Talents } from './talentText';
import { tx } from './i18n';

export type BuffSource = 'skill' | 'ability' | 'awakening' | 'unique';
export type BuffCategory = 'offense' | 'defense' | 'cost' | 'debuff' | 'status' | 'other';

export interface BuffRow {
  /** character (icon id) */
  u: number;
  key: string;
  text: string;
  amount: number | null;
  who?: string;
  when?: string;
  src: BuffSource;
  /** skill / ability name it comes from */
  from: string;
  cat: BuffCategory;
}

export const SOURCE_LABEL: Record<BuffSource, string> = {
  skill: tx('Skill (max level)', 'スキル（最大レベル）'), ability: tx('Ability', 'アビリティ'), awakening: tx('Awakening', '覚醒'), unique: tx('Exclusive equipment', '専用装備'),
};
export const CATEGORY_LABEL: Record<BuffCategory, string> = {
  offense: tx('Offense', '攻撃'), defense: tx('Defense', '防御'), cost: tx('Cost & timing', 'コスト・時間'), debuff: tx('On enemies', '敵へ'), status: tx('Status', '状態'), other: tx('Other', 'その他'),
};

const OFFENSE = /^(Attack|Damage dealt|Critical|Range|Targets|Attack speed|Attack count|Hits N|N% chance of up to|Damage over time|Damage equal|Damage:|N damage|Ignores|Rapid fire|Same-element)/;
const DEFENSE = /^(Max HP|Defense|Magic defense|Damage taken|Evade|Heal|Heals|HP regeneration|Regenerate|Barrier|Revives|Invincible|Indomitable|Reflect|Drain|Takes N%|Block)/;
const COST = /^(Deploy cost|Cost|Skill wait|Redeploy|ACT gauge|Retreat refund|Token stock|Does not count)/;
const STATUS = /^(Immune to|Covert|Draws enemy|Stops enemies|Cannot be healed|Cannot receive buffs|Skills sealed|(Stun|Poison|Burn|Freeze|Petrif\w*|Darkness|Launch|Flinch|Scratch|Spider web|Blow[- ]away|Knock[- ]back|Cannot move|Held by tentacles|Tentacle|Curse)\b)/i;

export function categoryOf(key: string, who?: string): BuffCategory {
  if (who && /enem|Target|Boss/i.test(who) && !/^(Heal|Heals)/.test(key)) return 'debuff';
  if (STATUS.test(key)) return 'status';
  if (OFFENSE.test(key)) return 'offense';
  if (DEFENSE.test(key)) return 'defense';
  if (COST.test(key)) return 'cost';
  return 'other';
}

/** Effects where a smaller number is better (damage taken ×0.7 beats ×0.9, cost -3 beats -1). */
export const lowerIsBetter = (key: string) => /^Damage taken|^Deploy cost N$|^Cost recovery/.test(key) || /-N/.test(key);

/** All rows from loaded data (outfits share their character's rows). */
export function computeBuffRows(chars: readonly Character[], talents: Talents, names: EffectNames): { rows: BuffRow[]; byUnit: Map<number, BuffRow[]> } {
    const byUnit = new Map<number, BuffRow[]>();
    const rows: BuffRow[] = [];
    const add = (c: Character, src: BuffSource, from: string, lines: ReturnType<typeof effectsOf>) => {
      for (const l of lines) {
        const r: BuffRow = { u: c.id, key: l.key, text: l.text, amount: l.amount, who: l.who, when: l.when, src, from, cat: categoryOf(l.key, l.who) };
        rows.push(r);
        const list = byUnit.get(c.id) ?? [];
        list.push(r);
        byUnit.set(c.id, list);
      }
    };
    for (const c of chars) {
      if (c.outfit || !c.card) continue;
      for (const s of c.skills ?? []) {
        const sk = talents.skills[s.id];
        if (!sk) continue;
        add(c, 'skill', sk.name, effectsOf(sk.talents, sk.fx, names, sk.maxLevel, sk));
        const oc = sk.oc ? talents.skills[sk.oc] : undefined;
        if (oc) add(c, 'skill', oc.name, effectsOf(oc.talents, oc.fx, names, sk.maxLevel, oc));
      }
      for (const a of c.abilities ?? []) {
        const ab = talents.abilities[a.id];
        if (ab) add(c, 'ability', ab.name, effectsOf(ab.talents, ab.fx, names));
      }
      for (const id of c.awakening ?? []) {
        const ab = talents.abilities[id];
        if (ab) add(c, 'awakening', ab.name, effectsOf(ab.talents, ab.fx, names));
      }
      const top = c.unique?.[c.unique.length - 1];
      const ab = top?.ability ? talents.abilities[top.ability] : undefined;
      if (ab) add(c, 'unique', top!.name, effectsOf(ab.talents, ab.fx, names));
    }
    return { rows, byUnit };
}

/** All rows, once characters, talents and effect names have loaded. */
export function useBuffRows(): { rows: BuffRow[] | null; byUnit: Map<number, BuffRow[]> } {
  const { data: chars } = useCharacters();
  const { data: talents } = useTalents();
  const { data: names } = useEffectNames();
  return useMemo(() => (chars && talents && names ? computeBuffRows(chars, talents, names) : { rows: null, byUnit: new Map() }), [chars, talents, names]);
}

/** "Attack +N%" -> "Attack %", "Attack +N" -> "Attack (flat)", "Range = N" -> "Range (set)", "×N" -> "×". */
export function effectLabel(key: string): string {
  return key
    .replace(/ \+N%$/, ' %').replace(/ -N%$/, ' − %')
    .replace(/ \+N$/, ' (flat)').replace(/ -N$/, ' − (flat)')
    .replace(/ = N$/, ' (set)')
    .replace(/×N/g, '×').replace(/N/g, '…');
}
