import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ListToolbar, LoadState, Pager, Panel, SearchBox, TabPanel, UrlTabs } from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { useNow } from '@altterisk/game-hub/time';
import { jst, period, statusOf } from '../when';
import { displayName, img, useCharacters, useGachas, useWallets } from '../data';
import { WalletIcon, walletOf } from '../rewards';

const PAGE_SIZE = 20;
type When = 'now' | 'soon' | 'ended';
const TABS: { id: When; label: string }[] = [{ id: 'now', label: 'Running' }, { id: 'soon', label: 'Coming' }, { id: 'ended', label: 'Ended' }];

/** Character gachas, newest first: period, cost, featured characters and line-up. Rates are not in the game files. */
export default function Gachas() {
  const { data, loading, error } = useGachas();
  const { data: chars } = useCharacters();
  const { data: wallets } = useWallets();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    if (key !== 'page') n.delete('page');
    setParams(n, { replace: true });
  };
  const now = useNow(60_000) ?? Date.now();
  const byId = useMemo(() => new Map((chars ?? []).map((c) => [c.id, c])), [chars]);
  const whenOf = (g: { start?: string; end?: string }): When => {
    const st = statusOf(g.start, g.end, now);
    return st === 'always' ? 'now' : st;
  };
  const counts = useMemo(() => {
    const c: Record<When, number> = { now: 0, soon: 0, ended: 0 };
    for (const g of data ?? []) c[whenOf(g)] += 1;
    return c;
  }, [data, now]);
  const asked = params.get('when') as When | null;
  const when: When = asked && TABS.some((t) => t.id === asked) ? asked : counts.now ? 'now' : 'ended';
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    const list = (data ?? []).filter((g) => whenOf(g) === when
      && (!w || `${g.title} ${(g.pickup ?? []).map((id) => byId.get(id)?.name ?? '').join(' ')}`.toLowerCase().includes(w)));
    // running: ending soonest first; coming: starting soonest first; ended: newest first (the data's order)
    if (when === 'now') list.sort((a, b) => jst(a.end) - jst(b.end));
    if (when === 'soon') list.sort((a, b) => jst(a.start) - jst(b.start));
    return list;
  }, [data, q, byId, when, now]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set('page', p > 1 ? String(p) : null)} />;
  const Unit = ({ id }: { id: number }) => {
    const c = byId.get(id);
    return <Link to={`/characters/${id}`} title={c ? displayName(c) : String(id)}><img src={img.char(id, 0, true)} alt={c ? displayName(c) : ''} loading="lazy" /></Link>;
  };

  return (
    <>
      <h1 className="montd-page-title">Gachas</h1>
      <p className="montd-muted">Rates are shown in game from the server and are not in the game files.</p>
      <UrlTabs label="Gacha period" idBase="montd-gachas" active={when} onChange={(v) => set('when', v === 'now' ? null : v)}
        tabs={TABS.map((t) => ({ ...t, count: counts[t.id] }))} />
      <TabPanel tab={when} idBase="montd-gachas">
      <ListToolbar
        search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder="Search by gacha or featured character" label="Search gachas" />}
        count={`${shown.length} gachas`}
      />
      <LoadState loading={loading} error={error} />
      {data && !shown.length && <EmptyState title="No gachas match" hint="Change the search." />}
      {pages > 1 && pager}
      <div className="montd-gachas">
        {paginate(shown, cur, PAGE_SIZE).map((g) => {
          const cost = g.cost ? walletOf(wallets, g.cost[0], g.cost[1]) : undefined;
          return (
            <Panel key={g.id} title={g.title} note={[period(g.start, g.end), g.steps && g.steps > 1 ? `${g.steps} steps` : '', g.limit ? `${g.limit} per account` : ''].filter(Boolean).join(' · ')}>
              {cost && g.cost && (
                <p className="montd-inline-icon"><WalletIcon src={cost.icon} />{`${g.cost[2].toLocaleString()} ${cost.name} for ${g.draw ?? 1} draw${(g.draw ?? 1) > 1 ? 's' : ''}`}</p>
              )}
              {!!g.pickup?.length && (
                <div className="montd-gacha__row"><span className="montd-field__label">Featured</span><span className="montd-gacha__units montd-gacha__units--big">{g.pickup.map((id) => <Unit key={id} id={id} />)}</span></div>
              )}
              <details className="montd-gacha__all">
                <summary>All {g.units?.length ?? 0} characters</summary>
                <span className="montd-gacha__units">{(g.units ?? []).map((id) => <Unit key={id} id={id} />)}</span>
              </details>
              {g.text && <details className="montd-gacha__all"><summary>Notice</summary><p className="montd-ttext montd-muted">{g.text}</p></details>}
            </Panel>
          );
        })}
      </div>
      {pages > 1 && pager}
      </TabPanel>
    </>
  );
}
