import { useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { EmptyState, FilterChip, FilterPanel, FilterRow, ListToolbar, LoadState, Pager, SearchBox, TabPanel, UrlTabs } from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { TimeLeft, useNow } from '@altterisk/game-hub/time';
import { useShops, useWallets, type Shop } from '../data';
import { WalletIcon, walletOf } from '../rewards';
import { SHOP_KIND, itemIcon, shopKind, type ShopKind } from '../shopInfo';
import { jst, period, statusOf } from '../when';
import { HUB, TIME_LEFT, tn, tx } from '../i18n';

const PAGE_SIZE = 30;
type When = 'now' | 'soon' | 'ended';
const TABS: { id: When; label: string }[] = [{ id: 'now', label: tx('Open', '開催中') }, { id: 'soon', label: tx('Coming', '開催予定') }, { id: 'ended', label: tx('Ended', '終了') }];
const LEFT = TIME_LEFT;
const KINDS = Object.keys(SHOP_KIND) as ShopKind[];

/** Exchange shops as cards (currency, period, a preview of the goods), split into open / coming / ended. */
export default function Exchange() {
  const { data, loading, error } = useShops();
  const { data: wallets } = useWallets();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const q = params.get('q') ?? '';
  const kind = params.get('kind') as ShopKind | null;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    if (key !== 'page') n.delete('page');
    setParams(n, { replace: true });
  };
  const now = useNow(60_000) ?? Date.now();
  const all = data ?? [];
  const whenOf = (s: Shop): When => {
    const st = statusOf(s.start, s.end, now);
    return st === 'always' ? 'now' : st;
  };
  const counts = useMemo(() => {
    const c: Record<When, number> = { now: 0, soon: 0, ended: 0 };
    for (const s of all) c[whenOf(s)] += 1;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, now]);
  const asked = params.get('when') as When | null;
  const when: When = asked && TABS.some((t) => t.id === asked) ? asked : 'now';
  const inTab = useMemo(() => {
    const w = q.trim().toLowerCase();
    return all.filter((s) => whenOf(s) === when
      && (!w || `${s.name} ${s.currency ? walletOf(wallets, ...s.currency).name : ''} ${s.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(w)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, q, when, now, wallets]);
  const shown = useMemo(() => {
    const list = inTab.filter((s) => !kind || shopKind(s) === kind);
    // open: dated shops closing soonest first, then the permanent ones; coming: opening soonest; ended: latest first
    const end = (s: Shop) => (statusOf(s.start, s.end, now) === 'always' ? Infinity : jst(s.end));
    if (when === 'now') list.sort((a, b) => end(a) - end(b) || a.id - b.id);
    if (when === 'soon') list.sort((a, b) => jst(a.start) - jst(b.start));
    if (when === 'ended') list.sort((a, b) => jst(b.end) - jst(a.end));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inTab, kind, when]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set('page', p > 1 ? String(p) : null)} labels={HUB.pager} />;

  // old links: /exchange?shop=<id>
  const legacy = params.get('shop');
  if (legacy) return <Navigate to={`/exchange/${legacy}`} replace />;

  return (
    <>
      <h1 className="montd-page-title">{tx('Exchange', '交換所')}</h1>
      <UrlTabs label={tx('Shop period', '交換所の期間')} idBase="montd-shops" active={when} onChange={(v) => set('when', v === 'now' ? null : v)}
        tabs={TABS.map((t) => ({ ...t, count: counts[t.id] }))} />
      <TabPanel tab={when} idBase="montd-shops">
        <FilterPanel labels={HUB.filters} open={open} onToggle={() => setOpen(!open)} activeCount={kind ? 1 : 0} phoneOnly>
          <FilterRow label={tx('Paid with', '交換に使う')}>
            {KINDS.map((k) => {
              const n = inTab.filter((s) => shopKind(s) === k).length;
              return n || kind === k ? <FilterChip key={k} active={kind === k} count={n} onClick={() => set('kind', kind === k ? null : k)}>{SHOP_KIND[k]}</FilterChip> : null;
            })}
          </FilterRow>
        </FilterPanel>
        <ListToolbar
        labels={HUB.toolbar}
          search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder={tx('Search shops, currencies and items', '交換所・通貨・アイテムを検索')} label={tx('Search exchange shops', '交換所を検索')} />}
          count={tn(shown.length, 'shop', 'shops', '件')}
        />
        <LoadState loading={loading} error={error} labels={HUB.load} />
        {data && !shown.length && <EmptyState title={tx('No shops match', '該当する交換所がありません')} hint={tx('Change the search or the filter.', '検索か絞り込みを変えてください。')} />}
        {pages > 1 && pager}
        <ul className="montd-shop-grid">
          {paginate(shown, cur, PAGE_SIZE).map((s) => {
            const cur = s.currency ? walletOf(wallets, ...s.currency) : null;
            const icons = s.items.map((it) => itemIcon(it, wallets)).filter((x): x is string => !!x);
            const uniq = [...new Set(icons)];
            const timed = statusOf(s.start, s.end, now) !== 'always';
            return (
              <li key={s.id}>
                <Link className="montd-shop-card" to={`/exchange/${s.id}`}>
                  <span className="montd-shop-card__head">
                    <span className="montd-shop-card__cur"><WalletIcon src={cur?.icon ?? null} /></span>
                    <span className="montd-shop-card__text">
                      <span className="montd-shop-card__name">{s.name}</span>
                      <span className="montd-shop-card__sub">
                        {cur && cur.name !== s.name ? `${cur.name} · ` : ''}{s.items.length} item{s.items.length > 1 ? 's' : ''}
                      </span>
                    </span>
                  </span>
                  <span className="montd-shop-card__when">
                    {when === 'ended' || !timed ? (period(s.start, s.end) || tx('Always open', '常設')) : <TimeLeft window={{ start: jst(s.start), end: jst(s.end) }} labels={LEFT} />}
                  </span>
                  {!!uniq.length && (
                    <span className="montd-shop-card__goods">
                      {uniq.slice(0, 8).map((src) => <img key={src} src={src} alt="" loading="lazy" />)}
                      {uniq.length > 8 && <span className="montd-muted">+{uniq.length - 8}</span>}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        {pages > 1 && pager}
      </TabPanel>
    </>
  );
}
