import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, ListToolbar, LoadState, Pager, Panel, RewardGrid, SearchBox, UrlTabs, routerLinks } from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { MISSION_TYPE, img, useArt, useEvents, useMissions, useWallets, type Mission } from '../data';
import { rewardItems } from '../rewards';
import { useNow } from '@altterisk/game-hub/time';
import { period, statusOf } from '../when';
import { HUB, tn, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');
const PAGE_SIZE = 100;
const CARD_PAGE = 24;
const EVENT = 4;
/** Tab order: events first, as the game lists them. */
const ORDER = [EVENT, 1, 2, 3, 5, 6, 7];

function MissionTable({ list, wallets }: { list: Mission[]; wallets: Parameters<typeof rewardItems>[1] }) {
  return (
    <div className="hub-table-wrap">
      <table className="hub-table hub-table--stack">
        <thead><tr><th scope="col">{tx('Mission', 'ミッション')}</th><th scope="col">{tx('Period', '期間')}</th><th scope="col">{tx('Rewards', '報酬')}</th></tr></thead>
        <tbody>
          {list.map(([id, , text, start, end, rw]) => (
            <tr key={id}>
              <td data-label={tx('Mission', 'ミッション')} className="montd-cell-name montd-cell-wide">{text} <span className="hub-id">#{id}</span></td>
              <td data-label={tx('Period', '期間')} className="montd-muted">{start || end ? `${start || '…'} – ${end || '…'}` : '—'}</td>
              <td data-label={tx('Rewards', '報酬')}>{rw.length ? <RewardGrid items={rewardItems(rw, wallets)} min={150} /> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Missions by kind; event missions grouped under their event, opened from a grid of event cards. */
export default function Missions() {
  const { data, loading, error } = useMissions();
  const { data: wallets } = useWallets();
  const { data: events } = useEvents();
  const { data: art } = useArt();
  const [params, setParams] = useSearchParams();
  const now = useNow(60_000) ?? Date.now();
  const all = data ?? [];
  const types = useMemo(() => ORDER.filter((t) => all.some((m) => m[1] === t)), [all]);
  const type = Number(params.get('type') ?? EVENT);
  const ev = params.get('ev');
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const set = (patch: Record<string, string | null>) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); }
    if (!('page' in patch)) n.delete('page');
    setParams(n, { replace: true });
  };

  // event cards: each event with missions, newest first; missions without an event in "Other"
  const groups = useMemo(() => {
    const m = new Map<number, Mission[]>();
    for (const x of all) if (x[1] === EVENT) m.set(x[6], [...(m.get(x[6]) ?? []), x]);
    return [...m.entries()].map(([id, list]) => ({ id, list, ev: events?.find((e) => e.id === id) }))
      .sort((a, b) => (b.ev?.close ?? '').localeCompare(a.ev?.close ?? '') || b.id - a.id);
  }, [all, events]);
  const bannerOf = (banner?: number) => {
    const files = art?.events.find((e) => e.id === banner)?.files;
    const f = files?.find((x) => x.startsWith('banner_event')) ?? files?.[0];
    return banner && f ? img.event(banner, f) : null;
  };

  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    const base = type === EVENT ? (ev ? groups.find((g) => String(g.id) === ev)?.list ?? [] : []) : all.filter((m) => m[1] === type);
    return base.filter((m) => !w || m[2].toLowerCase().includes(w)).sort((a, b) => a[0] - b[0]);
  }, [all, type, ev, q, groups]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set({ page: p > 1 ? String(p) : null })} labels={HUB.pager} />;
  const open = type === EVENT && ev ? groups.find((g) => String(g.id) === ev) : undefined;

  return (
    <>
      <h1 className="montd-page-title">{tx('Missions', 'ミッション')}</h1>
      <UrlTabs label={tx('Mission type', 'ミッションの種類')} idBase="montd-missions" active={String(type)} onChange={(v) => set({ type: v === String(EVENT) ? null : v, ev: null, q: null })}
        tabs={types.map((t) => ({ id: String(t), label: MISSION_TYPE[t] ?? `#${t}`, count: all.filter((m) => m[1] === t).length }))} />
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {type === EVENT && !ev && data && (() => {
        const card = (g: (typeof groups)[number]) => {
          const banner = bannerOf(g.ev?.banner);
          return (
            <button key={g.id} type="button" className="montd-card" onClick={() => set({ ev: String(g.id) })}>
              {banner ? <img className="montd-card__art" src={banner} alt="" loading="lazy" /> : <span className="montd-card__art montd-card__art--none" />}
              <span className="montd-card__body">
                <span className="montd-card__title">{g.ev?.name ?? tx('Other event missions', 'その他のイベントミッション')}</span>
                <span className="montd-muted">{[g.ev && period(g.ev.open, g.ev.close), tn(g.list.length, 'mission', 'missions', '件')].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          );
        };
        const running = groups.filter((g) => g.ev && statusOf(g.ev.open, g.ev.close, now) !== 'ended');
        const past = groups.filter((g) => !running.includes(g));
        const pages = Math.max(1, Math.ceil(past.length / CARD_PAGE));
        const cur = Math.min(page, pages);
        return (
          <>
            {running.length > 0 && (
              <>
                <h2 className="montd-subhead">{tx('Running now', '開催中')}</h2>
                <div className="montd-cards">{running.map(card)}</div>
              </>
            )}
            <h2 className="montd-subhead">{tx('Past events', '過去のイベント')} <span className="montd-muted">({past.length})</span></h2>
            {pages > 1 && <Pager page={cur} pages={pages} onPage={(p) => set({ page: p > 1 ? String(p) : null })} labels={HUB.pager} />}
            <div className="montd-cards">{paginate(past, cur, CARD_PAGE).map(card)}</div>
            {pages > 1 && <Pager page={cur} pages={pages} onPage={(p) => set({ page: p > 1 ? String(p) : null })} labels={HUB.pager} />}
          </>
        );
      })()}
      {(type !== EVENT || ev) && (
        <>
          {open && (
            <Breadcrumbs items={[{ label: tx('Event missions', 'イベントミッション'), href: '/missions' }, { label: open.ev?.name ?? tx('Other event missions', 'その他のイベントミッション') }]} renderLink={renderLink} />
          )}
          {open?.ev && (
            <Panel title={open.ev.name} note={[open.ev.close && `Until ${open.ev.close}`, `${open.list.length} missions`].filter(Boolean).join(' · ')}>
              {bannerOf(open.ev.banner) && <img className="montd-events__banner" src={bannerOf(open.ev.banner)!} alt="" />}
            </Panel>
          )}
          <ListToolbar
        labels={HUB.toolbar}
            search={<SearchBox value={q} onChange={(v) => set({ q: v || null })} placeholder={tx('Search missions', 'ミッションを検索')} label={tx('Search missions', 'ミッションを検索')} />}
            count={tn(shown.length, 'mission', 'missions', '件')}
          />
          {data && !shown.length && <EmptyState title={tx('No missions match', '該当するミッションがありません')} hint={tx('Change the search.', '検索を変えてください。')} />}
          {pages > 1 && pager}
          <MissionTable list={paginate(shown, cur, PAGE_SIZE)} wallets={wallets} />
          {pages > 1 && pager}
        </>
      )}
    </>
  );
}
