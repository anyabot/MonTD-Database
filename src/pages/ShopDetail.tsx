import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, FilterChip, FilterRow, ListToolbar, LoadState, MetaChip, MetaChips, SearchBox, routerLinks } from '@altterisk/game-hub';
import { TimeLeft } from '@altterisk/game-hub/time';
import { displayName, useCharacters, useEvents, useGachas, useShops, useWallets } from '../data';
import { WalletIcon, walletOf } from '../rewards';
import { SHOP_KIND, itemIcon, itemKind, shopKind } from '../shopInfo';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { jst, period, statusOf } from '../when';
import { HUB, TIME_LEFT, tn, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');
const RESET: Record<string, string> = { daily: tx('a day', '/日'), weekly: tx('a week', '/週'), monthly: tx('a month', '/月') };
const LEFT = TIME_LEFT;

/** One exchange shop: its currency (and where it comes from) and every item as a card with price and limit. */
export default function ShopDetail() {
  const { id } = useParams();
  const { data, loading, error } = useShops();
  const { data: wallets } = useWallets();
  const { data: events } = useEvents();
  const { data: gachas } = useGachas();
  const { data: chars } = useCharacters();
  const byCard = useMemo(() => new Map((chars ?? []).filter((c) => c.card && !c.outfit).map((c) => [String(c.card), c])), [chars]);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const shop = data?.find((s) => String(s.id) === id);
  usePageMeta(!data ? null : !shop ? NOT_FOUND_META : {
    title: `${shop.name} (exchange)`,
    description: tx(`${shop.name}: Monster Musume TD exchange shop — every item, its price and purchase limit.`, `${shop.name}：モンスター娘TDの交換所。全アイテムの価格と交換上限。`),
  });
  const groups = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of shop?.items ?? []) m.set(itemKind(it), (m.get(itemKind(it)) ?? 0) + 1);
    return [...m.entries()];
  }, [shop]);
  const items = useMemo(() => {
    const w = q.trim().toLowerCase();
    return (shop?.items ?? []).filter((it) => (!group || itemKind(it) === group)
      && (!w || `${it.name} ${(it.items ?? []).map((r) => walletOf(wallets, r[0], r[1]).name).join(' ')}`.toLowerCase().includes(w)));
  }, [shop, q, group, wallets]);

  if (!data) return <LoadState loading={loading} error={error} labels={HUB.load} />;
  if (!shop) {
    return (
      <>
        <h1 className="montd-visually-hidden">{tx('Shop not found', '交換所が見つかりません')}</h1>
        <EmptyState title={tx('Shop not found', '交換所が見つかりません')} hint={tx(`No exchange shop with ID ${id}.`, `ID ${id} の交換所はありません。`)}
          action={<Link className="hub-btn" to="/exchange">{tx('All shops', '交換所一覧')}</Link>} />
      </>
    );
  }
  const cur = shop.currency ? walletOf(wallets, ...shop.currency) : null;
  const event = events?.find((e) => e.shop === shop.id);
  const medalOf = shop.currency?.[0] === 'gachamedal'
    ? (gachas ?? []).filter((g) => g.pulls?.some((p) => p.bonus?.some((b) => b[0] === 'gachamedal' && b[1] === shop.currency![1]))).slice(0, 6)
    : [];

  return (
    <>
      <Breadcrumbs items={[{ label: tx('Exchange', '交換所'), href: '/exchange' }, { label: shop.name }]} renderLink={renderLink} />
      <div className="montd-shop-head">
        <span className="montd-shop-head__cur"><WalletIcon src={cur?.icon ?? null} /></span>
        <div className="montd-shop-head__body">
          <h1 className="montd-page-title">{shop.name}</h1>
          <p className="montd-muted">{period(shop.start, shop.end) || tx('Always open', '常設')} {statusOf(shop.start, shop.end, Date.now()) !== 'always' && <TimeLeft window={{ start: jst(shop.start), end: jst(shop.end) }} labels={LEFT} />}</p>
          <MetaChips>
            <MetaChip label={tx('Paid with', '交換に使う')} value={SHOP_KIND[shopKind(shop)]} />
            {cur && shop.currency && <MetaChip label={tx('Currency', '通貨')} value={cur.name} href={`/get/${encodeURIComponent(shop.currency[0])}/${encodeURIComponent(shop.currency[1])}`} renderLink={renderLink} />}
            <MetaChip label={tx('Items', 'アイテム')} value={shop.items.length} />
            {event && <MetaChip label={tx('Event', 'イベント')} value={event.name} href={`/stages?cat=event&ch=${event.id}`} renderLink={renderLink} />}
          </MetaChips>
          {!!medalOf.length && (
            <p className="montd-muted">{tx('Medals from: ', 'メダルの入手先: ')}{medalOf.map((g, i) => <span key={g.id}>{i > 0 && ', '}<Link to={`/gachas/${encodeURIComponent(g.id)}`}>{g.title}</Link></span>)}</p>
          )}
        </div>
      </div>

      {groups.length > 1 && (
        <FilterRow label={tx('Show', '表示')}>
          {groups.map(([k, n]) => <FilterChip key={k} active={group === k} count={n} onClick={() => setGroup(group === k ? null : k)}>{k}</FilterChip>)}
        </FilterRow>
      )}
      <ListToolbar search={<SearchBox value={q} onChange={setQ} placeholder={tx('Search items', 'アイテムを検索')} label={tx('Search this shop', 'この交換所を検索')} clearLabel={HUB.clearSearch} />} count={tn(items.length, 'item', 'items', '件')} />
      {!items.length && <EmptyState title={tx('No items match', '該当するアイテムがありません')} hint={tx('Change the search.', '検索を変えてください。')} />}
      <ul className="montd-goods">
        {items.map((it) => {
          const pay = walletOf(wallets, it.pay[0], it.pay[1]);
          const icon = itemIcon(it, wallets);
          const contents = it.items ?? [];
          // one reward: the row is that reward (a character links to its page, under its English name)
          const single = contents.length === 1;
          const unit = single && contents[0][0] === 'unit' ? byCard.get(contents[0][1]) : undefined;
          const href = unit ? `/characters/${unit.id}` : single ? `/get/${encodeURIComponent(contents[0][0])}/${encodeURIComponent(contents[0][1])}` : undefined;
          const name = (
            <span className="montd-good__name">
              {unit ? displayName(unit) : it.name}
              {single && contents[0][2] > 1 ? <span className="montd-muted"> ×{contents[0][2].toLocaleString()}</span> : null}
              {unit && <span className="montd-good__jp">{it.name}</span>}
            </span>
          );
          return (
            <li key={it.id} className="montd-good">
              <span className="montd-good__icon"><WalletIcon src={icon} /></span>
              <span className="montd-good__body">
                {href ? <Link to={href}>{name}</Link> : name}
                {contents.length > 1 && (
                  <span className="montd-good__contents">
                    {contents.map((r, i) => {
                      const w = walletOf(wallets, r[0], r[1]);
                      return <span key={i} className="montd-inline-icon"><WalletIcon src={w.icon} />{w.name}{r[2] > 1 ? ` ×${r[2].toLocaleString()}` : ''}</span>;
                    })}
                  </span>
                )}
                {it.end && <span className="montd-muted montd-good__date">{period(it.start, it.end)}</span>}
                <span className="montd-good__foot">
                  <span className="montd-inline-icon montd-good__price">
                    <WalletIcon src={pay.icon} />{it.price ? it.price.toLocaleString() : tx('Free', '無料')}
                  </span>
                  <span className="montd-good__limit">{it.limit ? `${it.limit === 1 ? tx('Once', '1回') : `×${it.limit}`}${it.reset ? ` ${RESET[it.reset] ?? it.reset}` : ''}` : tx('No limit', '無制限')}</span>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
