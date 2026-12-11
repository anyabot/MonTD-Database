import { tlName } from './gameText';
import { LANG, tx } from './i18n';
// Quick search entries and link hover cards for the hub shell (SiteShell search, EntityPreview).
import { PreviewCard, querySuggest, type SearchEntry } from '@altterisk/game-hub';
import { computeBuffRows } from './buffRows';
import { compileCharQuery } from './charQuery';
import type { EffectNames } from './effects';
import type { Talents } from './talentText';
import { displayName, img, loader, type Character, type Names } from './data';

const chars = () => loader.load<Character[]>(tlName('characters', LANG));
const names = () => loader.load<Names>(tlName('names', LANG));

/** Every character and outfit (name, kana, title, ID), the named equipment, and the site's pages. */
export async function searchEntries(pages: [href: string, label: string][]): Promise<SearchEntry[]> {
  const [cs, n] = await Promise.all([chars(), names()]);
  const out: SearchEntry[] = pages.map(([href, name]) => ({ name, href, kind: tx('Page', 'ページ') }));
  for (const c of cs) {
    out.push({
      name: c.outfit ? `${displayName(c)} (${c.outfit})` : displayName(c),
      alt: [c.name, c.kana, c.titleEn, c.title, c.searchEn, String(c.id)].filter((x): x is string => !!x),
      kind: c.outfit ? tx('Outfit', '衣装') : tx('Character', 'キャラクター'),
      href: `/characters/${c.id}`,
      icon: img.char(c.id, 0, true),
    });
  }
  for (const [id, e] of Object.entries(n.equipment)) {
    out.push({ name: e.name, alt: [id], kind: tx('Equipment', '装備'), href: `/equipment?q=${encodeURIComponent(e.name)}`, icon: img.eq(Number(id)) });
  }
  return out;
}

/** /characters/10006 -> "c:10006"; every other link gets no card. */
export function previewKey(url: URL): string | null {
  const m = url.pathname.match(/^\/characters\/(\d+)\/?$/);
  return m ? `c:${m[1]}` : null;
}

export interface Preview { c: Character; n: Names }

export async function loadPreview(key: string): Promise<Preview | null> {
  const id = Number(key.split(':')[1]);
  const [cs, n] = await Promise.all([chars(), names()]);
  const c = cs.find((x) => x.id === id);
  return c ? { c, n } : null;
}

export function renderPreview({ c, n }: Preview) {
  const facts: [string, string][] = [];
  if (c.rarity) facts.push([tx('Rarity', 'レアリティ'), n.rarity[c.rarity] ?? c.rarity]);
  if (c.element != null && n.element[c.element]) facts.push([tx('Element', '属性'), n.elementEn?.[c.element] ?? n.element[c.element]]);
  if (c.class != null && n.class[c.class]) facts.push([tx('Class', 'クラス'), n.class[c.class].en ?? n.class[c.class].name]);
  if (c.tribe) facts.push([tx('Species', '種族'), c.tribeEn ?? c.tribe]);
  if (c.cost != null) facts.push([tx('Cost', 'コスト'), String(c.cost)]);
  return (
    <PreviewCard
      art={<img src={img.char(c.id, 0, true)} alt="" width={64} height={64} />}
      title={displayName(c)}
      subtitle={[(c.titleEn ?? c.title) && `【${c.titleEn ?? c.title}】`, c.outfit, c.name].filter(Boolean).join(' ') || undefined}
      facts={facts}
    />
  );
}

/** A keyword query typed in the site search (r:SSR buff:attack>=50): one entry for the whole list, then the matches. */
export function charQuerySuggest(text: string): Promise<SearchEntry[]> {
  return querySuggest(text, {
    items: async () => (await chars()).filter((c) => !c.outfit && c.card),
    compile: (q, _items, data: { n: Names; t: Talents; b: ReturnType<typeof computeBuffRows>['byUnit'] } | null) =>
      compileCharQuery(q, { names: data?.n, talents: data?.t, buffs: data?.b ?? new Map() }),
    load: async () => {
      const [cs, n, t, fx] = await Promise.all([chars(), names(), loader.load<Talents>(tlName('talents', LANG)), loader.load<EffectNames>(tlName('effectnames', LANG))]);
      return { n, t, b: computeBuffRows(cs, t, fx).byUnit };
    },
    sort: (a, b) => (b.rarity ?? '').length - (a.rarity ?? '').length || a.id - b.id,
    list: (count, label) => ({ name: tx(`${count} characters: ${label}`, `${count}体: ${label}`), kind: tx('List', '一覧'), href: `/characters?q=${encodeURIComponent(text)}` }),
    entry: (c) => ({ name: displayName(c), alt: [c.titleEn ?? c.title ?? ''].filter(Boolean), kind: tx('Character', 'キャラクター'), href: `/characters/${c.id}`, icon: img.char(c.id, 0, true) }),
  });
}
