import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, FilterChip, FilterPanel, FilterRow, LoadState, Panel } from '@altterisk/game-hub';
import { displayName, img, useCharacters } from '../data';
import { HUB, tn, tx } from '../i18n';
import { fxLabel, fxText, fxWhen, fxWho } from '../effectsJa';
import {
  CATEGORY_LABEL, SOURCE_LABEL, effectLabel, lowerIsBetter, useBuffRows, type BuffCategory, type BuffRow, type BuffSource,
} from '../buffRows';

const CATEGORIES = Object.keys(CATEGORY_LABEL) as BuffCategory[];
const SOURCES = Object.keys(SOURCE_LABEL) as BuffSource[];
/** Receivers, bucketed from the effect's target. */
const REACH: [string, string, (r: BuffRow) => boolean][] = [
  ['self', tx('Self', '自身'), (r) => !r.who],
  ['range', tx('In range', '範囲内'), (r) => !!r.who && /in range|Same tile/i.test(r.who)],
  ['all', tx('All allies / formation', '味方全体・編成'), (r) => !!r.who && /All allies|Formation|Everyone/i.test(r.who)],
  ['enemy', tx('Enemies', '敵'), (r) => !!r.who && /enem|Target|Boss/i.test(r.who)],
  ['token', tx('Tokens', 'トークン'), (r) => !!r.who && /token/i.test(r.who)],
];
const PREVIEW = 15;
/** The character page tab that shows each source. */
const TAB: Record<BuffSource, string> = { skill: '?tab=skills', awakening: '?tab=skills', unique: '?tab=growth', ability: '' };
const csv = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);

/** Who gives the biggest of each effect: one ranked list per effect and source. */
export default function Buffs() {
  const { rows } = useBuffRows();
  const { data: chars, loading, error } = useCharacters();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const set = (patch: Record<string, string | null>) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); }
    setParams(n, { replace: true });
  };
  const cat = (CATEGORIES.find((c) => c === params.get('cat')) ?? 'offense') as BuffCategory;
  const sources = csv(params.get('source'));
  const reaches = csv(params.get('to'));
  const byId = useMemo(() => new Map((chars ?? []).map((c) => [c.id, c])), [chars]);
  const toggle = (key: string, list: string[], v: string) =>
    set({ [key]: (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]).join(',') || null });

  const filtered = useMemo(() => (rows ?? []).filter((r) => (!sources.length || sources.includes(r.src))
    && (!reaches.length || REACH.some(([k, , t]) => reaches.includes(k) && t(r)))), [rows, sources.join(), reaches.join()]);
  const unitsIn = (list: BuffRow[]) => new Set(list.map((r) => r.u)).size;
  const byCat = useMemo(() => {
    const m = new Map<BuffCategory, BuffRow[]>();
    for (const r of filtered) m.set(r.cat, [...(m.get(r.cat) ?? []), r]);
    return m;
  }, [filtered]);
  const keys = useMemo(() => {
    const m = new Map<string, BuffRow[]>();
    for (const r of byCat.get(cat) ?? []) m.set(r.key, [...(m.get(r.key) ?? []), r]);
    return [...m.entries()].sort((a, b) => unitsIn(b[1]) - unitsIn(a[1]));
  }, [byCat, cat]);
  const key = keys.find(([k]) => k === params.get('k'))?.[0] ?? keys[0]?.[0];
  const groups = useMemo(() => {
    const list = keys.find(([k]) => k === key)?.[1] ?? [];
    const lower = key ? lowerIsBetter(key) : false;
    return SOURCES.map((src) => {
      const seen = new Set<string>();
      const ranked = list.filter((r) => r.src === src)
        // effects without a number (immunities, Covert) keep their order after the numbered ones
        .sort((a, b) => (a.amount === null || b.amount === null
          ? Number(a.amount === null) - Number(b.amount === null)
          : lower ? a.amount - b.amount : b.amount - a.amount))
        // one row per character and receiver: her narrower buff is not hidden by a stronger one for others
        .filter((r) => !seen.has(`${r.u}|${r.who ?? ''}`) && !!seen.add(`${r.u}|${r.who ?? ''}`));
      return { src, ranked };
    }).filter((g) => g.ranked.length);
  }, [keys, key]);

  if (!rows || !chars) return <LoadState loading={loading || !rows} error={error} labels={HUB.load} />;
  const label = (k: string) => fxLabel(effectLabel(k));
  const activeCount = sources.length + reaches.length;

  return (
    <>
      <h1 className="montd-page-title">{tx('Buffs', 'バフ')}</h1>
      <p className="montd-note">{tx('Who gives the biggest of each effect, read from the game\'s own talent data. Skills count at their max level.', '効果ごとに、最も大きな値を与えるキャラクター。ゲームのデータから算出し、スキルは最大レベルで計算しています。')}</p>
      <FilterPanel labels={HUB.filters} open={open} onToggle={() => setOpen(!open)} activeCount={activeCount} phoneOnly
        more={{
          summary: tx('Receiver, Source', '対象・効果元'), active: activeCount,
          content: (
            <>
              <FilterRow label={tx('Receiver', '対象')}>
                {REACH.map(([k, l]) => <FilterChip key={k} active={reaches.includes(k)} onClick={() => toggle('to', reaches, k)}>{l}</FilterChip>)}
              </FilterRow>
              <FilterRow label={tx('Source', '効果元')}>
                {SOURCES.map((s) => <FilterChip key={s} active={sources.includes(s)} onClick={() => toggle('source', sources, s)}>{SOURCE_LABEL[s]}</FilterChip>)}
              </FilterRow>
            </>
          ),
        }}>
        <FilterRow label={tx('Type', '種類')}>
          {CATEGORIES.map((c) => (
            <FilterChip key={c} active={c === cat} count={unitsIn(byCat.get(c) ?? [])} onClick={() => set({ cat: c === 'offense' ? null : c, k: null })}>
              {CATEGORY_LABEL[c]}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label={tx('Effect', '効果')}>
          {keys.slice(0, 40).map(([k, list]) => (
            <FilterChip key={k} active={k === key} count={unitsIn(list)} onClick={() => set({ k })}>{label(k)}</FilterChip>
          ))}
          {!keys.length && <span className="montd-muted">{tx('Nothing matches.', '該当なし')}</span>}
        </FilterRow>
      </FilterPanel>
      {!groups.length && <EmptyState title={tx('No buffs match', '該当するバフがありません')} hint={tx('Change the filters.', '絞り込みを変えてください。')} />}
      <div className="montd-stack">
        {groups.map(({ src, ranked }) => {
          const id = `${src}|${key}`;
          const all = expanded.has(id);
          return (
            <Panel key={src} title={SOURCE_LABEL[src]} note={`${label(key!)} · ${tn(ranked.length, 'character', 'characters', '体')}${lowerIsBetter(key!) ? tx(' · smaller is stronger', ' · 小さいほど強い') : ''}`}>
              <div className="hub-table-wrap">
                <table className="hub-table hub-table--stack">
                  <thead><tr><th scope="col">#</th><th scope="col">{tx('Character', 'キャラクター')}</th><th scope="col">{tx('Effect', '効果')}</th><th scope="col">{tx('Receiver', '対象')}</th><th scope="col">{tx('When', '条件')}</th><th scope="col">{tx('From', '効果元')}</th></tr></thead>
                  <tbody>
                    {(all ? ranked : ranked.slice(0, PREVIEW)).map((r, i) => {
                      const c = byId.get(r.u);
                      return (
                        <tr key={`${r.u}-${r.who}-${i}`}>
                          <td data-label="#" className="montd-muted">{i + 1}</td>
                          <td data-label={tx('Character', 'キャラクター')} className="montd-cell-name">
                            <Link to={`/characters/${r.u}${TAB[r.src]}`} className="montd-inline-icon">
                              <img src={img.char(r.u, 0, true)} alt="" loading="lazy" />{c ? displayName(c) : `#${r.u}`}
                            </Link>
                          </td>
                          <td data-label={tx('Effect', '効果')}><strong>{fxText(r.text)}</strong></td>
                          <td data-label={tx('Receiver', '対象')}>{r.who ? fxWho(r.who) : tx('Self', '自身')}</td>
                          <td data-label={tx('When', '条件')} className="montd-muted">{r.when ? fxWhen(r.when) : '—'}</td>
                          <td data-label={tx('From', '効果元')} className="montd-muted">{r.from}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {ranked.length > PREVIEW && (
                <button type="button" className="hub-btn montd-more" onClick={() => {
                  const n = new Set(expanded);
                  if (all) n.delete(id); else n.add(id);
                  setExpanded(n);
                }}>{all ? tx('Show fewer', '折りたたむ') : tx(`Show all ${ranked.length}`, `すべて表示（${ranked.length}）`)}</button>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
