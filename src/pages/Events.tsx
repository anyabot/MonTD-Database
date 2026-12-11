import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ListToolbar, LoadState, Pager, Panel, SearchBox, TabPanel, UrlTabs } from '@altterisk/game-hub';
import { useJson } from '@altterisk/game-hub/data';
import { paginate } from '@altterisk/game-hub/filters';
import { useNow } from '@altterisk/game-hub/time';
import { img, loader, useArt, useEvents, useStages, type GameEvent } from '../data';
import { jst, period, statusOf } from '../when';
import { HUB, tn, tx } from '../i18n';

const PAGE_SIZE = 24;
type When = 'now' | 'ended';
const TABS: { id: When; label: string }[] = [{ id: 'now', label: tx('Running', '開催中') }, { id: 'ended', label: tx('Past', '過去') }];

/** Events: those running now in full (banner, stages, shop), past ones as a grid of cards, newest first. */
export default function Events() {
  const { data, loading, error } = useEvents();
  const { data: art } = useArt();
  const { data: stages } = useStages();
  const { data: menu } = useJson<{ substory?: number[] }>(loader, 'stagemenu');
  const [params, setParams] = useSearchParams();
  const now = useNow(60_000) ?? Date.now();
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    if (key !== 'page') n.delete('page');
    setParams(n, { replace: true });
  };
  const files = useMemo(() => new Map((art?.events ?? []).map((e) => [e.id, e.files])), [art]);
  const bannerOf = (e: GameEvent) => {
    const f = e.banner ? files.get(e.banner)?.find((x) => x.startsWith('banner_event')) ?? files.get(e.banner)?.[0] : undefined;
    return f && e.banner ? img.event(e.banner, f) : null;
  };
  // running: opened and not yet closed (resident events with no real end count as running); soon-to-open ones too
  const whenOf = (e: GameEvent): When => (statusOf(e.open, e.close, now) === 'ended' ? 'ended' : 'now');
  const lists = useMemo(() => {
    const all = [...(data ?? [])].reverse();
    return {
      now: all.filter((e) => whenOf(e) === 'now').sort((a, b) => jst(a.close) - jst(b.close)),
      ended: all.filter((e) => whenOf(e) === 'ended').sort((a, b) => jst(b.close) - jst(a.close) || b.id - a.id),
    };
  }, [data, now]);
  const when: When = params.get('when') === 'ended' ? 'ended' : 'now';
  const w = q.trim().toLowerCase();
  const shown = lists[when].filter((e) => !w || e.name.toLowerCase().includes(w));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set('page', p > 1 ? String(p) : null)} labels={HUB.pager} />;
  const sub = new Set(menu?.substory ?? []);
  const stagesHref = (e: GameEvent) => `/stages?cat=${sub.has(e.id) ? 'substory' : 'event'}&ch=${e.id}`;

  return (
    <>
      <h1 className="montd-page-title">{tx('Events', 'イベント')}</h1>
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {data && (
        <>
          <UrlTabs label={tx('Event period', 'イベントの期間')} idBase="montd-events" active={when} onChange={(v) => set('when', v === 'now' ? null : v)}
            tabs={TABS.map((t) => ({ ...t, count: lists[t.id].length }))} />
          <TabPanel tab={when} idBase="montd-events">
            <ListToolbar
        labels={HUB.toolbar}
              search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder={tx('Search events', 'イベントを検索')} label={tx('Search events', 'イベントを検索')} />}
              count={tn(shown.length, 'event', 'events', '件')}
            />
            {!shown.length && <EmptyState title={tx('No events match', '該当するイベントがありません')} hint={tx('Change the search.', '検索を変えてください。')} />}
            {when === 'now' ? (
              <div className="montd-events">
                {shown.map((e) => {
                  const banner = bannerOf(e);
                  return (
                    <Panel key={e.id} title={e.name} note={period(e.open, e.close) || undefined}>
                      {banner && <img className="montd-events__banner" src={banner} alt="" loading="lazy" />}
                      {!!e.stages?.length && (
                        <ul className="montd-events__stages">
                          {e.stages.slice(0, 12).map((sid) => {
                            const s = stages?.find((x) => x.id === sid);
                            return <li key={sid}><Link to={`/stages/${sid}`}>{s?.name ?? `#${sid}`}</Link></li>;
                          })}
                          {e.stages.length > 12 && <li><Link to={stagesHref(e)}>{tx(`+${e.stages.length - 12} more`, `ほか${e.stages.length - 12}件`)}</Link></li>}
                        </ul>
                      )}
                      {e.shop && <Link className="hub-btn" to={`/exchange/${e.shop}`}>{tx('Exchange shop', '交換所')}</Link>}
                    </Panel>
                  );
                })}
              </div>
            ) : (
              <>
                {pages > 1 && pager}
                <div className="montd-cards">
                  {paginate(shown, cur, PAGE_SIZE).map((e) => {
                    const banner = bannerOf(e);
                    return (
                      <div key={e.id} className="montd-card montd-card--static">
                        {banner ? <img className="montd-card__art" src={banner} alt="" loading="lazy" /> : <span className="montd-card__art montd-card__art--none" />}
                        <span className="montd-card__body">
                          <span className="montd-card__title">{e.name}</span>
                          <span className="montd-muted">{period(e.open, e.close)}</span>
                          <span className="montd-card__links">
                            {!!e.stages?.length && <Link to={stagesHref(e)}>{tn(e.stages.length, 'stage', 'stages', 'ステージ')}</Link>}
                            {e.shop && <Link to={`/exchange/${e.shop}`}>{tx('Exchange shop', '交換所')}</Link>}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
                {pages > 1 && pager}
              </>
            )}
          </TabPanel>
        </>
      )}
    </>
  );
}
