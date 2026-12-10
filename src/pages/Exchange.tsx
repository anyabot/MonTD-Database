import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, ListToolbar, LoadState, Panel, RewardGrid, SearchBox } from '@altterisk/game-hub';
import { useNow } from '@altterisk/game-hub/time';
import { useShops, useWallets, type Shop } from '../data';
import { WalletIcon, rewardItems, walletOf } from '../rewards';
import { jst, period, statusOf, type Status } from '../when';

const RESET: Record<string, string> = { daily: 'per day', weekly: 'per week', monthly: 'per month' };
/** The shop list's sections, in order; ended shops start folded away. */
const SECTIONS: [Status, string][] = [['now', 'Open now'], ['always', 'Always open'], ['soon', 'Coming'], ['ended', 'Ended']];

/** Exchange shops: what each event currency, medal or ticket buys (real-money packs are left out). */
export default function Exchange() {
  const { data, loading, error } = useShops();
  const { data: wallets } = useWallets();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const shopId = Number(params.get('shop') ?? 0);
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    setParams(n, { replace: true });
  };
  const now = useNow(60_000) ?? Date.now();
  const all = data ?? [];
  const shops = useMemo(() => {
    const w = q.trim().toLowerCase();
    return w ? all.filter((s) => `${s.name} ${s.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(w)) : all;
  }, [all, q]);
  // open shops closing soonest first, ended ones most recent first
  const sections = useMemo(() => SECTIONS.map(([status, title]) => ({
    status, title,
    list: shops.filter((s) => statusOf(s.start, s.end, now) === status)
      .sort((a, b) => (status === 'ended' ? jst(b.end) - jst(a.end) : status === 'now' ? jst(a.end) - jst(b.end) : 0)),
  })).filter((x) => x.list.length), [shops, now]);
  const shop: Shop | undefined = all.find((s) => s.id === shopId) ?? sections[0]?.list[0];
  const tab = (s: Shop) => (
    <button key={s.id} type="button" className={`montd-shop__tab${s.id === shop?.id ? ' is-active' : ''}`}
      onClick={() => set('shop', String(s.id))} aria-current={s.id === shop?.id ? 'page' : undefined}>
      {s.name}<span className="montd-muted"> {s.items.length}</span>
    </button>
  );

  return (
    <>
      <h1 className="montd-page-title">Exchange</h1>
      <ListToolbar
        search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder="Search shops and items" label="Search exchange shops" />}
        count={`${shops.length} shops`}
      />
      <LoadState loading={loading} error={error} />
      {data && !shops.length && <EmptyState title="No shops match" hint="Change the search." />}
      {shop && (
        <div className="montd-shop">
          <nav className="montd-shop__list" aria-label="Shops">
            {sections.map((x) => (x.status === 'ended' && !q ? (
              <details key={x.status} className="montd-shop__group" open={x.list.some((s) => s.id === shop.id)}>
                <summary className="montd-shop__head">{x.title} <span className="montd-muted">{x.list.length}</span></summary>
                {x.list.map(tab)}
              </details>
            ) : (
              <div key={x.status} className="montd-shop__group">
                <h2 className="montd-shop__head">{x.title} <span className="montd-muted">{x.list.length}</span></h2>
                {x.list.map(tab)}
              </div>
            )))}
          </nav>
          <Panel title={shop.name} note={period(shop.start, shop.end) || 'Always open'}>
            <div className="hub-table-wrap">
              <table className="hub-table hub-table--stack">
                <thead><tr><th scope="col">Item</th><th scope="col">Price</th><th scope="col">Limit</th><th scope="col">Contents</th></tr></thead>
                <tbody>
                  {shop.items.map((it) => {
                    const pay = walletOf(wallets, it.pay[0], it.pay[1]);
                    return (
                      <tr key={it.id}>
                        <td data-label="Item" className="montd-cell-name montd-cell-wide">{it.name}{it.end && <div className="montd-muted">{it.start} – {it.end}</div>}</td>
                        <td data-label="Price"><span className="montd-inline-icon"><WalletIcon src={pay.icon} />{it.price ? `${it.price.toLocaleString()} ${pay.name}` : 'Free'}</span></td>
                        <td data-label="Limit">{it.limit ? `${it.limit}${it.reset ? ` ${RESET[it.reset] ?? it.reset}` : ''}` : '—'}</td>
                        <td data-label="Contents">{it.items?.length ? <RewardGrid items={rewardItems(it.items, wallets)} min={160} /> : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
