import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, FilterChip, FilterPanel, FilterRow, LoadState, Panel } from '@altterisk/game-hub';
import { displayName, img, useCharacters } from '../data';
import {
  CATEGORY_LABEL, SOURCE_LABEL, effectLabel, lowerIsBetter, useBuffRows, type BuffCategory, type BuffRow, type BuffSource,
} from '../buffRows';

const CATEGORIES = Object.keys(CATEGORY_LABEL) as BuffCategory[];
const SOURCES = Object.keys(SOURCE_LABEL) as BuffSource[];
/** Receivers, bucketed from the effect's target. */
const REACH: [string, string, (r: BuffRow) => boolean][] = [
  ['self', 'Self', (r) => !r.who],
  ['range', 'In range', (r) => !!r.who && /in range|Same tile/i.test(r.who)],
  ['all', 'All allies / formation', (r) => !!r.who && /All allies|Formation|Everyone/i.test(r.who)],
  ['enemy', 'Enemies', (r) => !!r.who && /enem|Target|Boss/i.test(r.who)],
  ['token', 'Tokens', (r) => !!r.who && /token/i.test(r.who)],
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

  if (!rows || !chars) return <LoadState loading={loading || !rows} error={error} />;
  const label = effectLabel;
  const activeCount = sources.length + reaches.length;

  return (
    <>
      <h1 className="montd-page-title">Buffs</h1>
      <p className="montd-note">Who gives the biggest of each effect, read from the game's own talent data. Skills count at their max level.</p>
      <FilterPanel open={open} onToggle={() => setOpen(!open)} activeCount={activeCount} phoneOnly
        more={{
          summary: 'Receiver, Source', active: activeCount,
          content: (
            <>
              <FilterRow label="Receiver">
                {REACH.map(([k, l]) => <FilterChip key={k} active={reaches.includes(k)} onClick={() => toggle('to', reaches, k)}>{l}</FilterChip>)}
              </FilterRow>
              <FilterRow label="Source">
                {SOURCES.map((s) => <FilterChip key={s} active={sources.includes(s)} onClick={() => toggle('source', sources, s)}>{SOURCE_LABEL[s]}</FilterChip>)}
              </FilterRow>
            </>
          ),
        }}>
        <FilterRow label="Type">
          {CATEGORIES.map((c) => (
            <FilterChip key={c} active={c === cat} count={unitsIn(byCat.get(c) ?? [])} onClick={() => set({ cat: c === 'offense' ? null : c, k: null })}>
              {CATEGORY_LABEL[c]}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Effect">
          {keys.slice(0, 40).map(([k, list]) => (
            <FilterChip key={k} active={k === key} count={unitsIn(list)} onClick={() => set({ k })}>{label(k)}</FilterChip>
          ))}
          {!keys.length && <span className="montd-muted">Nothing matches.</span>}
        </FilterRow>
      </FilterPanel>
      {!groups.length && <EmptyState title="No buffs match" hint="Change the filters." />}
      <div className="montd-stack">
        {groups.map(({ src, ranked }) => {
          const id = `${src}|${key}`;
          const all = expanded.has(id);
          return (
            <Panel key={src} title={SOURCE_LABEL[src]} note={`${label(key!)} · ${ranked.length} characters${lowerIsBetter(key!) ? ' · smaller is stronger' : ''}`}>
              <div className="hub-table-wrap">
                <table className="hub-table hub-table--stack">
                  <thead><tr><th scope="col">#</th><th scope="col">Character</th><th scope="col">Effect</th><th scope="col">Receiver</th><th scope="col">When</th><th scope="col">From</th></tr></thead>
                  <tbody>
                    {(all ? ranked : ranked.slice(0, PREVIEW)).map((r, i) => {
                      const c = byId.get(r.u);
                      return (
                        <tr key={`${r.u}-${r.who}-${i}`}>
                          <td data-label="#" className="montd-muted">{i + 1}</td>
                          <td data-label="Character" className="montd-cell-name">
                            <Link to={`/characters/${r.u}${TAB[r.src]}`} className="montd-inline-icon">
                              <img src={img.char(r.u, 0, true)} alt="" loading="lazy" />{c ? displayName(c) : `#${r.u}`}
                            </Link>
                          </td>
                          <td data-label="Effect"><strong>{r.text}</strong></td>
                          <td data-label="Receiver">{r.who ?? 'Self'}</td>
                          <td data-label="When" className="montd-muted">{r.when ?? '—'}</td>
                          <td data-label="From" className="montd-muted">{r.from}</td>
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
                }}>{all ? 'Show fewer' : `Show all ${ranked.length}`}</button>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
