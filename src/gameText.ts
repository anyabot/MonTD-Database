import { createJsonLoader, type JsonLoader } from '@altterisk/game-hub/data';
import { LANG, type Lang } from './i18n';

/** Game text language = the site's language: English where a translation exists, else the game's Japanese. */
export type GameText = Lang;
export const useGameText = (): GameText => LANG;

type Tl = (s: string | undefined) => string | undefined;
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const STORY = /^story\/(?!index$)/;

/** Per data file: put English into the fields players read; the Japanese stays as `<field>Ja` where code needs it. */
const FIELDS: Record<string, (d: Any, tl: Tl) => void> = {
  wallets: (d, tl) => { for (const k in d) d[k] = [tl(d[k][0]), d[k][1]]; },
  shops: (d, tl) => { for (const s of d) { s.nameJa = s.name; s.name = tl(s.name); for (const it of s.items) it.name = tl(it.name); } },
  events: (d, tl) => { for (const e of d) e.name = tl(e.name); },
  gachas: (d, tl) => { for (const g of d) { g.titleJa = g.title; g.title = tl(g.title); } },
  stages: (d, tl) => {
    for (const s of d) {
      s.name = tl(s.name); s.text = tl(s.text);
      for (const u of s.units ?? []) { if (u.name) { u.nameJa = u.name; u.name = tl(u.name); } if (u.nick) u.nick = tl(u.nick); }
    }
  },
  enemies: (d, tl) => { for (const k in d) { d[k].nameJa = d[k].name; d[k].name = tl(d[k].name); d[k].nick = tl(d[k].nick); } },
  talents: (d, tl) => { for (const g of Object.values(d) as Any[]) for (const x of Object.values(g) as Any[]) { x.nameJa = x.name; x.name = tl(x.name); x.text = tl(x.text); } },
  enemyhelp: (d, tl) => {
    for (const h of Object.values(d) as Any[]) { h.title = tl(h.title); h.parts = h.parts.map(([k, v]: [string, string]) => [k, k === 't' ? tl(v) : v]); }
  },
  missions: (d, tl) => { for (const m of d) m[2] = tl(m[2]); },
  characters: (d, tl) => { for (const c of d) { c.text = tl(c.text); c.awakeBonus = tl(c.awakeBonus); } },
  beasts: (d, tl) => { for (const b of d.beasts) b.text = tl(b.text); },
  storyart: (d, tl) => { for (const e of d) { e.namesJa = e.names; e.names = e.names.map(tl); } },
  // chapter stays (stories are grouped and matched by it); chapterEn is shown
  'story/index': (d, tl) => { for (const e of d) { e.title = tl(e.title); e.group = tl(e.group); e.sub = tl(e.sub); if (e.chapter) e.chapterEn = tl(e.chapter); } },
  // the Japanese maps (tribe, element, trait, jobSystem) stay: code finds ids by them; their English maps get filled
  effectnames: (d, tl) => {
    for (const k of ['traitEn', 'tribeEn', 'jobSystemEn', 'token', 'skillName', 'card']) for (const id in d[k] ?? {}) d[k][id] = tl(d[k][id]);
    for (const q of Object.values(d.quest ?? {}) as Any[]) q[1] = tl(q[1]);
    for (const k of ['status', 'curse', 'weatherFx']) for (const x of Object.values(d[k] ?? {}) as Any[]) {
      x.nameJa = x.name; x.name = tl(x.name); x.text = tl(x.text);
    }
  },
  names: (d, tl) => {
    for (const k of ['rarity', 'subRarity', 'unique', 'items']) for (const id in d[k] ?? {}) d[k][id] = tl(d[k][id]);
    for (const x of Object.values(d.equipment ?? {}) as Any[]) { x.name = tl(x.name); x.text = tl(x.text); }
    for (const x of Object.values(d.class ?? {}) as Any[]) if (!x.en) x.en = tl(x.name);
  },
  charms: (d, tl) => {
    for (const c of d.charms ?? []) { c.name = tl(c.name); c.rarityName = tl(c.rarityName); }
    for (const l of d.lines ?? []) { l.name = tl(l.name); l.text = tl(l.text); }
  },
};

/** Japanese pages: the hand-made English names give way to the game's own (pages read `nameEn ?? name`, and the
 *  English maps become the Japanese ones). */
const JA_FIELDS: Record<string, (d: Any) => void> = {
  characters: (d) => {
    for (const c of d) {
      // the English names stay searchable ("rin" finds リン)
      c.searchEn = [c.nameEn, c.titleEn, c.tribeEn, ...(c.traitsEn ?? [])].filter(Boolean).join(' ');
      delete c.nameEn; delete c.titleEn; delete c.traitsEn; delete c.tribeEn;
    }
  },
  beasts: (d) => { for (const b of d.beasts) { delete b.nameEn; delete b.titleEn; } },
  names: (d) => {
    d.elementEn = { ...d.element };
    for (const x of Object.values(d.class ?? {}) as Any[]) delete x.en;
    for (const x of Object.values(d.weapon ?? {}) as Any[]) delete x.en;
  },
  effectnames: (d) => {
    for (const k of ['element', 'trait', 'tribe', 'jobSystem']) if (d[k]) d[`${k}En`] = { ...d[k] };
    for (const id in d.weather ?? {}) d.weather[id] = [d.weather[id][0], d.weather[id][0]];
    if (d.cardJa) d.card = d.cardJa;
  },
  charms: (d) => { for (const c of d.charms ?? []) c.rarityEn = c.rarityName; },
};

/** A loader over `raw`: "<file>@en" gives the file with English filled in (from tl/<file>), any other name the
 *  file as it is. */
export function translatingLoader(raw: JsonLoader): JsonLoader {
  const done = new Map<string, unknown>();
  const pending = new Map<string, Promise<unknown>>();
  return {
    load<T>(name: string): Promise<T> {
      let p = pending.get(name);
      if (!p) {
        const [base, lang] = name.split('@');
        const fix = lang === 'en' ? FIELDS[base] : undefined;
        const jaFix = lang === 'ja' ? JA_FIELDS[base] : undefined;
        p = lang === 'en' && STORY.test(base)
          // a story's English copy, else the story as it is
          ? raw.load(`${base}.en`).catch(() => raw.load(base))
          : fix
          ? Promise.all([raw.load(base), raw.load<Record<string, string>>(`tl/${base}`).catch(() => ({}))]).then(([d, map]) => {
            const c = structuredClone(d);
            fix(c, (s) => (typeof s === 'string' ? (map as Record<string, string>)[s] ?? s : s));
            return c;
          })
          : jaFix
          ? raw.load(base).then((d) => { const c = structuredClone(d); jaFix(c); return c; })
          : raw.load(base);
        p = p.then((v) => { done.set(name, v); return v; });
        pending.set(name, p);
      }
      return p as Promise<T>;
    },
    peek<T>(name: string) { return done.get(name) as T | undefined; },
    forget(name?: string) {
      if (name === undefined) { done.clear(); pending.clear(); } else { done.delete(name); pending.delete(name); }
      raw.forget(name?.split('@')[0]);
    },
  };
}

export const rawLoader = createJsonLoader({ urls: (name) => [`/data/${name}.json`] });

/** "shops" -> "shops@en" in English mode, for files that carry game text. */
export const tlName = (name: string, lang: GameText) => (lang === 'en' && (FIELDS[name] || STORY.test(name)) ? `${name}@en`
  : lang === 'ja' && JA_FIELDS[name] ? `${name}@ja` : name);
