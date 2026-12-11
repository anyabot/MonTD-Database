import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LoadState, Panel } from '@altterisk/game-hub';
import { displayName, img, useCharacters, useEffectNames, useEnemies, useTalents } from '../data';
import { effectsOf, type Fx } from '../effects';
import { EffectList } from '../unitParts';
import { HUB, JA, tx } from '../i18n';

interface Source { kind: 'char' | 'enemy'; id: number; name: string; icon: number; via: string; versions?: number }

/** Every weather: what it does (its effect versions) and who brings it or benefits from it. */
export default function Weather() {
  const [params, setParams] = useSearchParams();
  const { data: names, loading, error } = useEffectNames();
  const { data: talents } = useTalents();
  const { data: chars } = useCharacters();
  const { data: enemies } = useEnemies();

  const info = useMemo(() => {
    if (!names || !talents) return null;
    const changeId = Number(Object.entries(names.action).find(([, v]) => v === 'ChangeWeather')?.[0]);
    const weatherCond = Number(Object.entries(names.cond).find(([, v]) => v === 'Weather')?.[0]);
    // which skills / abilities set a weather (with the effect version they use), and which react to one
    const sets = new Map<number, Map<string, number>>(); // weather -> "skills:id" -> effect version
    const likes = new Map<number, Set<string>>();
    for (const kind of ['skills', 'abilities'] as const) {
      for (const [k, d] of Object.entries(talents[kind])) {
        (d.fx ?? []).forEach((f: Fx, i) => {
          if (f[0] === changeId) {
            const w = d.talents[i]?.[0]?.[0]?.[0];
            const v = d.talents[i]?.[0]?.[1]?.[0] ?? 0;
            if (w) { if (!sets.has(w)) sets.set(w, new Map()); sets.get(w)!.set(`${kind}:${k}`, v); }
          }
          for (const c of [...f[3], ...f[4]]) {
            if (c[0] === weatherCond && c[2][0] !== '!') for (const w of c[1]) { if (!likes.has(w)) likes.set(w, new Set()); likes.get(w)!.add(`${kind}:${k}`); }
          }
        });
      }
    }
    const owners = (keys: Iterable<string>): Source[] => {
      const out: Source[] = [];
      const want = new Set(keys);
      for (const c of chars ?? []) {
        if (c.outfit) continue;
        const hit = [...(c.skills ?? []).map((s) => `skills:${s.id}`), ...(c.abilities ?? []).map((a) => `abilities:${a.id}`)].find((k) => want.has(k));
        if (hit) out.push({ kind: 'char', id: c.id, name: displayName(c), icon: c.id, via: talents[hit.startsWith('skills') ? 'skills' : 'abilities'][hit.split(':')[1]]?.name ?? '' });
      }
      // one entry per enemy name: the same enemy comes back with its own id in many stages
      const byName = new Map<string, Source>();
      for (const [eid, e] of Object.entries(enemies ?? {})) {
        const hit = (e.abilities ?? []).map((a) => `abilities:${a}`).find((k) => want.has(k));
        if (!hit) continue;
        const seen = byName.get(e.name);
        if (seen) { seen.versions = (seen.versions ?? 1) + 1; continue; }
        byName.set(e.name, { kind: 'enemy', id: Number(eid), name: e.name, icon: e.icon, via: talents.abilities[hit.split(':')[1]]?.name ?? '' });
      }
      return [...out, ...byName.values()];
    };
    return Object.entries(names.weather ?? {}).map(([wid, [jp, en]]) => {
      const w = Number(wid);
      const versions = Object.entries(names.weatherFx ?? {}).filter(([, x]) => (x.nameJa ?? x.name) === `天候変化(${jp})`);
      return { w, jp, en, versions, by: owners(sets.get(w)?.keys() ?? []), likes: owners(likes.get(w) ?? []) };
    });
  }, [names, talents, chars, enemies]);

  return (
    <>
      <h1 className="montd-page-title">{tx('Weather', '天候')}</h1>
      <p className="montd-muted">{tx('Some skills and enemy abilities change the weather for a while. Each weather has its own effects, and some units get stronger in a given weather.', '一部のスキルや敵のアビリティは一定時間天候を変えます。天候ごとに効果があり、天候で強くなるユニットもいます。')}</p>
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {info && (() => {
        const cur = info.find((x) => String(x.w) === params.get('w')) ?? info[0];
        if (!cur) return null;
        const [first, ...rest] = cur.versions;
        const version = ([vid, v]: (typeof cur.versions)[number]) => (
          <div key={vid} className="montd-weather-fx">
            <p className="montd-ttext">{v.text}</p>
            {names && <EffectList items={effectsOf(v.talents, v.fx, names)} />}
          </div>
        );
        return (
          <>
            <div className="montd-weather-pick" role="group" aria-label={tx('Weather', '天候')}>
              {info.map((x) => (
                <button key={x.w} type="button" className={`hub-btn hub-btn--sm${x.w === cur.w ? ' hub-btn--primary' : ''}`} aria-pressed={x.w === cur.w}
                  onClick={() => { const n = new URLSearchParams(params); if (x.w === info[0].w) n.delete('w'); else n.set('w', String(x.w)); setParams(n, { replace: true }); }}>
                  {JA ? x.jp : x.en}{x.by.length + x.likes.length > 0 && <span className="montd-muted"> {x.by.length + x.likes.length}</span>}
                </button>
              ))}
            </div>
            <div>
              <Panel title={JA ? cur.jp : `${cur.en} · ${cur.jp}`}>
                {first ? version(first) : <p className="montd-muted">{tx('No effect data in the game files.', 'ゲームのファイルに効果データがありません。')}</p>}
                {rest.length > 0 && (
                  <details className="montd-gacha__all">
                    <summary>{tx(`${rest.length} other version${rest.length > 1 ? 's' : ''} (same weather from other skills, with other numbers or targets)`, `ほか${rest.length}種（他のスキルによる同じ天候で、数値や対象が異なる）`)}</summary>
                    {rest.map(version)}
                  </details>
                )}
                <SourceList title={tx('Brought by', '天候を変える')} list={cur.by} />
                <SourceList title={tx('Stronger in it', 'この天候で強化')} list={cur.likes} />
              </Panel>
            </div>
          </>
        );
      })()}
    </>
  );
}

function SourceList({ title, list }: { title: string; list: Source[] }) {
  if (!list.length) return null;
  return (
    <div className="montd-weather-src">
      <h3 className="montd-subhead">{title} <span className="montd-muted">({list.length})</span></h3>
      <ul className="montd-chiplinks">
        {list.map((s) => (
          <li key={`${s.kind}${s.id}`}>
            <Link to={s.kind === 'char' ? `/characters/${s.id}` : `/enemies/${s.id}`} className="montd-inline-icon"
              title={s.versions ? `${s.via} · ${s.versions} enemy versions (other stats or stages); this links the first` : s.via}>
              <img src={img.char(s.icon, 0, true)} alt="" loading="lazy" />{s.name}
              {s.versions && <span className="montd-muted">×{s.versions}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
