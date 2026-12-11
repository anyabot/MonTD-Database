import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, FilterChip, FilterPanel, FilterRow, ListToolbar, LoadState, Pager, SearchBox } from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { img, useEffectNames, useEnemies, useNames, useStages, type Enemy } from '../data';
import { tribeEn } from '../enemyParts';
import { HUB, tx } from '../i18n';

const PAGE_SIZE = 100;

/** "880" or "880–3,080" over an enemy's versions. */
function span(list: Enemy[], key: 'life' | 'power' | 'defense' | 'mdef' | 'range'): string {
  const v = list.map((e) => e[key]);
  const [lo, hi] = [Math.min(...v), Math.max(...v)];
  return lo === hi ? lo.toLocaleString() : `${lo.toLocaleString()}–${hi.toLocaleString()}`;
}

/** Every enemy that appears in a stage, with its base stats (stages scale HP and attack by their strength %). */
export default function Enemies() {
  const { data, loading, error } = useEnemies();
  const { data: names } = useNames();
  const { data: fxNames } = useEffectNames();
  const { data: stages } = useStages();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const q = params.get('q') ?? '';
  const element = params.get('element') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    if (key !== 'page') n.delete('page');
    setParams(n, { replace: true });
  };
  // one row per enemy name: the game gives a returning enemy a new id (own stats or abilities) in many stages
  const all = useMemo(() => {
    const byName = new Map<string, (Enemy & { id: number; versions: (Enemy & { id: number })[] })>();
    for (const [id, e] of Object.entries(data ?? {})) {
      const v = { id: Number(id), ...e };
      const g = byName.get(e.name);
      if (g) g.versions.push(v); else byName.set(e.name, { ...v, versions: [v] });
    }
    return [...byName.values()];
  }, [data]);
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    return all.filter((e) => (!element || String(e.element) === element) && (!w || `${e.versions.map((v) => v.id).join(' ')} ${e.name} ${e.nick ?? ''} ${e.tribe ?? ''}`.toLowerCase().includes(w)));
  }, [all, q, element]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const items = paginate(shown, cur, PAGE_SIZE);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set('page', p > 1 ? String(p) : null)} labels={HUB.pager} />;
  const stageName = (id: number) => stages?.find((s) => s.id === id)?.name ?? `#${id}`;
  const elements = [...new Set(all.map((e) => e.element))].sort((a, b) => a - b);

  return (
    <>
      <h1 className="montd-page-title">{tx('Enemies', '敵')}</h1>
      {elements.length > 1 && (
      <FilterPanel labels={HUB.filters} open={open} onToggle={() => setOpen(!open)} activeCount={element ? 1 : 0} phoneOnly>
        <FilterRow label={tx('Element', '属性')}>
          {elements.map((el) => (
            <FilterChip key={el} active={element === String(el)} onClick={() => set('element', element === String(el) ? null : String(el))}
              count={all.filter((e) => e.element === el).length}>
              <img className="montd-chip-icon" src={img.type(el)} alt="" />{names?.elementEn[el] ?? names?.element[el] ?? el}
            </FilterChip>
          ))}
        </FilterRow>
      </FilterPanel>
      )}
      <ListToolbar
        labels={HUB.toolbar}
        search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder={tx('Search by name, tribe or ID', '名前・種族・IDで検索')} label={tx('Search enemies', '敵を検索')} />}
        count={tx(`${shown.length} enemies (${shown.reduce((n, e) => n + e.versions.length, 0)} versions)`, `${shown.length}体（${shown.reduce((n, e) => n + e.versions.length, 0)}バージョン）`)}
      />
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {data && !shown.length && <EmptyState title={tx('No enemies match', '該当する敵がいません')} hint={tx('Change the search or the element.', '検索か属性を変えてください。')} />}
      {pages > 1 && pager}
      <div className="hub-table-wrap">
        <table className="hub-table hub-table--stack">
          <thead><tr><th scope="col">{tx('Enemy', '敵')}</th><th scope="col">HP</th><th scope="col">{tx('Attack', '攻撃力')}</th><th scope="col">{tx('Defense', '物理防御')}</th><th scope="col">{tx('Magic def.', '魔法防御')}</th><th scope="col">{tx('Range', '射程')}</th><th scope="col">{tx('Appears in', '出現ステージ')}</th></tr></thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id}>
                <td data-label={tx('Enemy', '敵')} className="montd-cell-name">
                  <span className="montd-inline-icon"><img src={img.char(e.icon, 0, true)} alt="" loading="lazy" />
                    <span><Link to={`/enemies/${e.id}`}>{e.name}</Link> <span className="hub-id">#{e.id}</span>
                      {e.versions.length > 1 && <span className="montd-muted"> · {tx(`${e.versions.length} versions`, `${e.versions.length}バージョン`)}</span>}<span className="montd-muted"> {[names?.elementEn[e.element] ?? names?.element[e.element], tribeEn(e.tribe, fxNames ?? undefined)].filter(Boolean).join(' · ')}</span></span>
                  </span>
                </td>
                <td data-label="HP">{span(e.versions, 'life')}</td>
                <td data-label={tx('Attack', '攻撃力')}>{span(e.versions, 'power')}</td>
                <td data-label={tx('Defense', '物理防御')}>{span(e.versions, 'defense')}</td>
                <td data-label={tx('Magic def.', '魔法防御')}>{span(e.versions, 'mdef')}</td>
                <td data-label={tx('Range', '射程')}>{span(e.versions, 'range')}</td>
                <td data-label={tx('Appears in', '出現ステージ')} className="montd-cell-wide">
                  {(() => {
                    const st = [...new Set(e.versions.flatMap((v) => v.stages ?? []))];
                    return (
                      <>
                        {st.slice(0, 3).map((sid, i) => (
                          <span key={sid}>{i > 0 && ', '}<Link to={`/stages/${sid}`}>{stageName(sid)}</Link></span>
                        ))}
                        {st.length > 3 && <span className="montd-muted"> +{st.length - 3}</span>}
                      </>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && pager}
    </>
  );
}
