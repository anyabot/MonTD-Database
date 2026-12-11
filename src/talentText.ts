// Fills the game's [..] text tags with the values at a skill level.
import type { Fx } from './effects';

/** Per talent: [param, maxParam, addMaxParam], each a list of num[] per param index. */
export type TalentParams = number[][][][];

export interface SkillDef {
  name: string;
  text: string;
  maxLevel: number;
  /** add_max_level: from this level on, values climb from maxParam towards addMaxParam. 0 = none. */
  addMax: number;
  cool: [number, number];
  duration: [number, number];
  cost: [number, number];
  talents: TalentParams;
  /** The OC (overcharge) skill that comes with this one. */
  oc?: number;
  /** Skills this one turns into (ChangeSkill: the next use; SkillRandom: one of them at random). */
  next?: number[];
  fx?: Fx[];
  /** Bonuses the text states that the unit's ability or its tokens grant while the skill runs: one per enemy hit, or
   *  one per summoned token. */
  also?: { per: 'hit' | 'token'; token?: number; talents: TalentParams; fx: Fx[] }[];
}

export interface AbilityDef {
  name: string;
  text: string;
  talents: TalentParams;
  fx?: Fx[];
  /** levelled abilities (Divine Beast passives) */
  maxLevel?: number;
}

export interface Talents {
  skills: Record<string, SkillDef>;
  abilities: Record<string, AbilityDef>;
  /** charge skills (ACT gauge) of classes */
  classActions: Record<string, SkillDef>;
}

const FPS = 60;

/** [rate, addRate] for a skill level. */
export function skillRates(s: SkillDef, level: number): [number, number] {
  const L = s.maxLevel;
  if (L <= 1) return [1, 0];
  const X = s.addMax;
  if (X <= 0) return [level > 0 ? (level - 1) / (L - 1) : 0, 0];
  if (level >= X) return [1, L > X ? (level - X) / (L - X) : 0];
  return [level > 0 ? (level - 1) / (X - 1) : 0, 0];
}

/** The value at a rate; round when rounding moves it by at most 0.1. */
export function talentValue(t: TalentParams[number] | undefined, p: number, sub: number, rate: number, addRate: number): number | null {
  if (!t) return null;
  const base = t[0]?.[p]?.[sub];
  if (base === undefined) return null;
  const max = t[1]?.[p]?.[sub] ?? 0;
  if (!max) return base;
  const add = t[2]?.[p]?.[sub];
  const v = addRate > 0 && add !== undefined ? max + (add - max) * addRate : base * (1 - rate) + max * rate;
  const r = Math.round(v);
  return r - v <= 0.1 ? r : Math.trunc(v);
}

const lerp = ([a, b]: [number, number], rate: number) => a * (1 - rate) + b * rate;

const num = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

const STAT_NAME: Record<string, string> = { hp: 'HP', attack: '攻撃力', defense: '防御力', mdefense: '魔法耐性' };
const STAT_NAME_EN: Record<string, string> = { hp: 'HP', attack: 'ATK', defense: 'DEF', mdefense: 'MDEF' };
const JA = /[\u3040-\u30ff\u4e00-\u9fff]/;

export interface TextPart {
  text: string;
  /** a filled-in value (shown highlighted) */
  value?: boolean;
  /** shown only when awakened / not awakened */
  awake?: 'awaked' | 'notawaked';
}

/** One tag's content -> text; null when the tag cannot be read. */
/** `ofStat`: the tag sits in a stat tag ([attack,[MAG,i,j]]), where the value is a share of that stat: MAG there is
 *  value/100 (a 4/s regen reads "attack×0.04", a 100 heal "HP×1", as the effects compute them), not 1 + value/100. */
function tagValue(cmd: string, talents: TalentParams, rate: number, addRate: number, skill?: SkillDef, ofStat = false): string | null {
  const parts = cmd.split(',').map((x) => x.trim());
  if (skill) {
    if (cmd === 'duration') return String(Math.trunc(lerp(skill.duration, rate) / FPS));
    if (cmd === 'cool_time') return num(lerp(skill.cool, rate) / FPS);
    if (cmd === 'first_time') return num(lerp(skill.cool, rate) / FPS);
    if (cmd === 'cost') return String(Math.trunc(lerp(skill.cost, rate)));
  }
  if (parts.length < 3) return null;
  const [kind, ti, pi] = parts;
  const v = talentValue(talents[Number(ti)], Number(pi), 0, rate, addRate);
  if (v === null) return null;
  if (kind === 'MAG') return num(ofStat ? v / 100 : v / 100 + 1);
  if (kind === 'SEC') return num(v / FPS);
  return String(v);
}

const TAG = /\[(.+?)(\]\]|\])/g;

/** The text with every tag filled in for a level (skills) or as listed (abilities: rate 0). */
export function fillText(text: string, talents: TalentParams, level?: number, skill?: SkillDef): TextPart[] {
  const [rate, addRate] = skill && level !== undefined ? skillRates(skill, level) : [0, 0];
  const out: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(TAG)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    last = m.index! + m[0].length;
    const body = m[1];
    const awake = /^(awaked|notawaked),(.*)$/s.exec(body);
    if (awake) {
      out.push({ text: awake[2], awake: awake[1] as 'awaked' | 'notawaked' });
      continue;
    }
    const stat = /^(hp|attack|defense|mdefense),\[(.+)$/.exec(body);
    if (stat) {
      const v = tagValue(stat[2], talents, rate, addRate, skill, true);
      out.push({ text: v ? `${(JA.test(text) ? STAT_NAME : STAT_NAME_EN)[stat[1]]}×${v}` : m[0], value: !!v });
      continue;
    }
    const v = tagValue(body, talents, rate, addRate, skill);
    out.push(v === null ? { text: m[0] } : { text: v, value: true });
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Cool time and duration in seconds at a level. */
export function skillTimes(s: SkillDef, level: number) {
  const [rate] = skillRates(s, level);
  return { cool: lerp(s.cool, rate) / FPS, duration: lerp(s.duration, rate) / FPS, cost: Math.trunc(lerp(s.cost, rate)) };
}

// ---- unit stats

export type StatKey = 'life' | 'power' | 'defense' | 'magicDefense';

/** trunc((classMin + (classMax - classMin) * levelRate) * card% / 100); levelRate = clamp((lv - 1) / maxLevel, 0, 1). */
export function unitStat(range: [number, number], cardRate: number, level: number, maxLevel: number): number {
  const rate = maxLevel > 0 ? Math.min(1, Math.max(0, (level - 1) / maxLevel)) : 0;
  return Math.trunc((range[0] + (range[1] - range[0]) * rate) * cardRate / 100);
}
