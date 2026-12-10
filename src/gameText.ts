import { createJsonLoader, type JsonLoader } from '@altterisk/game-hub/data';
import { createSetting } from '@altterisk/game-hub/persist';

/** Game text language: English where a translation exists, else the game's Japanese. */
export type GameText = 'en' | 'ja';
export const gameTextSetting = createSetting<GameText>({
  key: 'montd.gameText',
  initial: 'en',
  sanitize: (v) => (v === 'ja' ? 'ja' : 'en'),
});
export const useGameText = (): GameText => gameTextSetting.use()[0];

type Tl = (s: string | undefined) => string | undefined;
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Per data file: put English into the fields players read; the Japanese stays as `<field>Ja` where code needs it. */
const FIELDS: Record<string, (d: Any, tl: Tl) => void> = {
  wallets: (d, tl) => { for (const k in d) d[k] = [tl(d[k][0]), d[k][1]]; },
  shops: (d, tl) => { for (const s of d) { s.nameJa = s.name; s.name = tl(s.name); for (const it of s.items) it.name = tl(it.name); } },
  events: (d, tl) => { for (const e of d) e.name = tl(e.name); },
  gachas: (d, tl) => { for (const g of d) { g.titleJa = g.title; g.title = tl(g.title); } },
  stages: (d, tl) => { for (const s of d) { s.name = tl(s.name); s.text = tl(s.text); } },
  enemies: (d, tl) => { for (const k in d) { d[k].nameJa = d[k].name; d[k].name = tl(d[k].name); d[k].nick = tl(d[k].nick); } },
  talents: (d, tl) => { for (const g of Object.values(d) as Any[]) for (const x of Object.values(g) as Any[]) { x.nameJa = x.name; x.name = tl(x.name); x.text = tl(x.text); } },
  enemyhelp: (d, tl) => { for (const h of Object.values(d) as Any[]) h.parts = h.parts.map(([k, v]: [string, string]) => [k, k === 't' ? tl(v) : v]); },
  missions: (d, tl) => { for (const m of d) m[2] = tl(m[2]); },
  characters: (d, tl) => { for (const c of d) { c.text = tl(c.text); c.awakeBonus = tl(c.awakeBonus); } },
  beasts: (d, tl) => { for (const b of d.beasts) b.text = tl(b.text); },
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
        p = fix
          ? Promise.all([raw.load(base), raw.load<Record<string, string>>(`tl/${base}`).catch(() => ({}))]).then(([d, map]) => {
            const c = structuredClone(d);
            fix(c, (s) => (typeof s === 'string' ? (map as Record<string, string>)[s] ?? s : s));
            return c;
          })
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
export const tlName = (name: string, lang: GameText) => (lang === 'en' && FIELDS[name] ? `${name}@en` : name);
