// The character list's search keywords for game-hub's compileQuery: r:SSR e:火 c:ヒーラー buff:attack>=50 ...
import {
  compileQuery, isQueryEquality, queryCompare, queryFlagField, queryNorm, queryNumberField, queryOptionField, queryTextField,
  splitQueryComparison, type QueryFieldHandler, type QuerySpec, type QuerySyntaxRow,
} from '@altterisk/game-hub';
import { RARITIES, displayName, type Character, type Names } from './data';
import type { BuffRow } from './buffRows';
import type { Talents } from './talentText';

export interface CharQueryData {
  names: Names | undefined;
  talents: Talents | undefined;
  /** buff rows per character, once loaded */
  buffs: Map<number, BuffRow[]>;
}

type H = QueryFieldHandler<Character>;

/** buff:attack  buff:attack>=50  buff:"damage taken"  — the character gives an effect whose name holds the words. */
function buffField(data: CharQueryData): H {
  return (op, value) => {
    if (!isQueryEquality(op)) return 'put the comparison after the effect: buff:attack>=50.';
    const cmp = splitQueryComparison(value);
    const words = queryNorm(cmp.name).split(/\s+/).filter(Boolean);
    if (!words.length) return 'name an effect: buff:attack, buff:"damage taken".';
    const neg = op === '!=';
    const match = (r: BuffRow) => {
      // the effect's name from its start: buff:attack is Attack, not Attack speed (name that one in full)
      const k = queryNorm(r.key.replace(/[+\-=×]?N%?/g, '')).trim();
      const want = words.join(' ');
      // equal, or followed by a non-letter ("attack (…)"), so "attack" does not match "attack speed"
      if (!(k === want || (k.startsWith(want) && !/^\s*\p{L}/u.test(k.slice(want.length))))) return false;
      if (cmp.op === undefined) return true;
      return r.amount !== null && queryCompare(cmp.op, Math.abs(r.amount), cmp.num!);
    };
    return {
      test: (c) => {
        const id = c.base ?? c.id;
        const hit = (data.buffs.get(id) ?? []).some(match);
        return neg ? !hit : hit;
      },
      label: `${neg ? 'no ' : ''}buff "${words.join(' ')}"${cmp.op ? ` ${cmp.op} ${cmp.num}` : ''}`,
    };
  };
}

export function charQuerySpec(data: CharQueryData): QuerySpec<Character> {
  const n = data.names;
  /** option names: English label, then the game's Japanese name and the id */
  const opt = (values: [string, string][], also: (k: string) => string = () => '') => () =>
    values.map(([value, label]) => ({ value, label, names: [label, also(value), value].filter(Boolean) }));
  const elements = Object.entries(n?.element ?? {}).map(([k, v]): [string, string] => [k, v]);
  const elementsEn = Object.entries(n?.elementEn ?? {}).map(([k, v]): [string, string] => [k, v]);
  const weapons = Object.entries(n?.weapon ?? {}).map(([k, w]): [string, string] => [k, w.en ?? w.name]);
  const classes = Object.entries(n?.class ?? {}).map(([k, c]): [string, string] => [k, c.en ?? c.name]);
  const jp = (m: Record<string, { name: string }> | undefined) => (k: string) => m?.[k]?.name ?? '';
  // every class the character can reach (its weapon subclass's chain)
  const chainOf = (c: Character) => (c.class != null ? (n?.chains[Math.floor(c.class / 10)] ?? [c.class]).map(String) : []);
  const skillText = (c: Character) => (c.skills ?? []).flatMap((s) => {
    const sk = data.talents?.skills[s.id];
    return sk ? [sk.name, sk.text] : [];
  });
  return {
    fields: {
      r: queryOptionField('rarity', () => RARITIES.map((x) => ({ value: x, label: n?.rarity[x] ?? x, names: [x, n?.rarity[x] ?? x] })), (c) => (c.rarity ? [c.rarity] : [])),
      e: queryOptionField('element', opt(elementsEn, (k) => elements.find(([x]) => x === k)?.[1] ?? ''), (c) => (c.element != null ? [String(c.element)] : [])),
      c: queryOptionField('class', opt(classes, jp(n?.class)), chainOf),
      w: queryOptionField('weapon', opt(weapons, jp(n?.weapon)), (c) => (c.weapon != null ? [String(c.weapon)] : [])),
      t: queryTextField('tribe', (c) => [c.tribe, c.tribeEn]),
      trait: queryTextField('trait', (c) => [...(c.traits ?? []), ...(c.traitsEn ?? [])]),
      cost: queryNumberField('cost', (c) => c.cost),
      skill: queryTextField('skill', skillText),
      buff: buffField(data),
      is: queryFlagField<Character>({
        outfit: { label: 'outfit', test: (c) => !!c.outfit },
        ex2: { label: 'has EX skill II', test: (c) => (c.skills?.length ?? 0) > 1 },
        uw: { label: 'has exclusive equipment', test: (c) => !!c.unique?.length },
        sprite: { label: 'has a battle sprite', test: (c) => !!c.battle },
        story: { label: 'has story art', test: (c) => !!c.poses?.length },
        voice: { label: 'has voice', test: (c) => !!c.voices?.length },
      }, { exclusive: 'uw', battle: 'sprite' }),
    },
    aliases: { rarity: 'r', element: 'e', class: 'c', weapon: 'w', tribe: 't', traits: 'trait', skills: 'skill', buffs: 'buff', effect: 'buff' },
    text: (value) => {
      const w = queryNorm(value);
      return {
        test: (c) => queryNorm([displayName(c), c.name, c.kana, c.title, c.titleEn, c.outfit, c.tribe, c.tribeEn, c.id].filter(Boolean).join(' ')).includes(w),
        label: `"${value}"`,
      };
    },
  };
}

export const compileCharQuery = (q: string, data: CharQueryData) => compileQuery(q, charQuerySpec(data));

export const CHAR_QUERY_ROWS: QuerySyntaxRow[] = [
  { code: 'rin  リン  10006', text: 'name (English or Japanese), title or ID' },
  { code: 'r:legend  r:epic', text: 'rarity' },
  { code: 'e:fire  e:水', text: 'element' },
  { code: 'c:healer  w:spear', text: 'class (any rank of the chain) or weapon' },
  { code: 't:slime  trait:demi', text: 'species or trait' },
  { code: 'cost<=12', text: 'deploy cost' },
  { code: 'skill:スタン', text: 'words in a skill name or text' },
  { code: 'buff:attack>=50  buff:"damage taken"', text: 'gives an effect (see the Buffs page for names)' },
  { code: 'is:ex2  is:uw  is:outfit', text: 'has EX skill II, exclusive equipment; is an outfit' },
  { code: '-e:dark  r:legend or r:epic', text: 'leave out with -, either with or' },
];
export const CHAR_QUERY_EXAMPLES = ['r:legend buff:"damage taken"', 'e:water c:healer', 'buff:attack>=100', 'cost<=10 is:uw'];
