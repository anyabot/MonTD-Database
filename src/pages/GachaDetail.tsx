import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, LoadState, MetaChip, MetaChips, Panel, UnitGrid, UnitTile, routerLinks } from '@altterisk/game-hub';
import { TimeLeft } from '@altterisk/game-hub/time';
import { RARITIES, RARITY_TIER, displayName, img, rarityName, useCharacters, useGachas, useNames, useShops, useWallets, type Character } from '../data';
import { KIND_LABEL, PAY_LABEL, RULES, SURE_LABEL, drawLabel, kindOf, limitLabel, payOf } from '../gachaInfo';
import { WalletIcon, walletOf } from '../rewards';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { jst, period, statusOf } from '../when';

const renderLink = routerLinks(Link, 'to');
const LEFT = { left: (x: string) => `Ends in ${x}`, upcoming: (x: string) => `Starts in ${x}` };

/** One gacha banner: art, every pull button (or step) with price, limit, guarantee and extras, featured units,
 *  the line-up and the in-game notice. */
export default function GachaDetail() {
  const { id = '' } = useParams();
  const { data, loading, error } = useGachas();
  const { data: chars } = useCharacters();
  const { data: wallets } = useWallets();
  const { data: shops } = useShops();
  const g = data?.find((x) => x.id === id);
  usePageMeta(!data ? null : !g ? NOT_FOUND_META : {
    title: g.title,
    description: `${g.title}: Monster Musume TD gacha — period, prices, guarantees, featured characters and line-up.`,
  });
  const { data: names } = useNames();
  const byId = useMemo(() => new Map((chars ?? []).map((c) => [c.id, c])), [chars]);
  // the line-up by rarity, highest first
  const byRarity = useMemo(() => {
    const m = new Map<string, Character[]>();
    for (const uid of g?.units ?? []) {
      const c = byId.get(uid);
      if (!c) continue;
      const r = c.rarity ?? '';
      m.set(r, [...(m.get(r) ?? []), c]);
    }
    return [...m.entries()].sort((a, b) => RARITIES.indexOf(b[0]) - RARITIES.indexOf(a[0]));
  }, [g, byId]);
  // the exchange shop each gacha medal is spent in
  const medalShops = useMemo(() => {
    const keys = new Set((g?.pulls ?? []).flatMap((p) => (p.bonus ?? []).filter((b) => b[0] === 'gachamedal').map((b) => b[1])));
    return (shops ?? []).filter((s) => s.currency && s.currency[0] === 'gachamedal' && keys.has(s.currency[1]));
  }, [g, shops]);

  if (!data) return <LoadState loading={loading} error={error} />;
  if (!g) {
    return (
      <>
        <h1 className="montd-visually-hidden">Gacha not found</h1>
        <EmptyState title="Gacha not found" hint={`No gacha with ID ${id}.`} action={<Link className="hub-btn" to="/gachas">All gachas</Link>} />
      </>
    );
  }
  const kind = kindOf(g);
  const step = kind === 'step';
  const tile = (c: Character, big = false) => (
    <UnitTile key={c.id} density={big ? 'row' : 'icon'} href={`/characters/${c.id}`} renderLink={renderLink}
      art={<img src={img.char(c.id, 0, true)} alt="" width={56} height={56} loading="lazy" />}
      title={displayName(c)}
      subtitle={big && c.nameEn && c.name ? c.name : undefined}
      tier={c.rarity ? RARITY_TIER[c.rarity] : undefined} />
  );

  return (
    <>
      <Breadcrumbs items={[{ label: 'Gachas', href: '/gachas' }, { label: g.title }]} renderLink={renderLink} />
      <div className="montd-gacha-head">
        {g.art && <img className="montd-gacha-head__art" src={img.gacha(g.art)} alt="" width={960} height={540} />}
        <div className="montd-gacha-head__body">
          <h1 className="montd-page-title">{g.title}</h1>
          <p className="montd-muted">{period(g.start, g.end) || 'Always open'} {statusOf(g.start, g.end, Date.now()) !== 'always' && <TimeLeft window={{ start: jst(g.start), end: jst(g.end) }} labels={LEFT} />}</p>
          <MetaChips>
            <MetaChip label="Kind" value={KIND_LABEL[kind]} />
            <MetaChip label="Currency" value={PAY_LABEL[payOf(g)]} />
            {step && g.loop ? <MetaChip value="Steps repeat" /> : null}
            {RULES.filter((r) => r.test(g) && r.id !== 'featured').map((r) => <MetaChip key={r.id} value={r.label} />)}
          </MetaChips>
          {medalShops.map((s) => <Link key={s.id} className="hub-btn" to={`/exchange/${s.id}`}>Medal shop: {s.name}</Link>)}
        </div>
      </div>

      <Panel title={step ? 'Steps' : 'Pulls'} note={g.select ? 'You pick which featured character gets the rate up.' : undefined}>
        <div className="hub-table-wrap">
          <table className="hub-table hub-table--stack">
            <thead><tr><th scope="col">{step ? 'Step' : 'Pull'}</th><th scope="col">Price</th><th scope="col">Limit</th><th scope="col">Guarantee</th><th scope="col">Extras</th></tr></thead>
            <tbody>
              {(g.pulls ?? []).map((p, i) => {
                const w = walletOf(wallets, p.cost[0], p.cost[1]);
                const money = p.cost[1] === 'payment';
                return (
                  <tr key={i}>
                    <td data-label={step ? 'Step' : 'Pull'} className="montd-cell-name">{step ? `Step ${i + 1} · ` : ''}{drawLabel(p)}</td>
                    <td data-label="Price">
                      {money ? 'Direct purchase' : p.cost[2] ? (
                        <span className="montd-inline-icon"><WalletIcon src={w.icon} />{p.cost[2].toLocaleString()} {w.name}</span>
                      ) : <span className="hub-badge hub-badge--accent">Free</span>}
                    </td>
                    <td data-label="Limit">{limitLabel(p) || '—'}</td>
                    <td data-label="Guarantee">{p.sure ? SURE_LABEL[p.sure] : '—'}</td>
                    <td data-label="Extras">
                      {p.bonus?.length ? (
                        <span className="montd-chip-list">
                          {p.bonus.map((b, j) => {
                            const bw = walletOf(wallets, b[0], b[1]);
                            return <Link key={j} className="montd-inline-icon" to={`/get/${encodeURIComponent(b[0])}/${encodeURIComponent(b[1])}`}><WalletIcon src={bw.icon} />{bw.name} ×{b[2].toLocaleString()}</Link>;
                          })}
                        </span>
                      ) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {!!g.pickup?.length && (
        <Panel title="Featured" note={`${g.pickup.length} character${g.pickup.length > 1 ? 's' : ''}`}>
          <UnitGrid density="row">{g.pickup.map((uid) => byId.get(uid)).filter((c): c is Character => !!c).map((c) => tile(c, true))}</UnitGrid>
        </Panel>
      )}

      <Panel title="Line-up" note={`${g.units?.length ?? 0} characters · rates are set by the server and are not in the game files`}>
        {byRarity.map(([r, list]) => (
          <section key={r} className="montd-lineup">
            <h3 className="montd-lineup__head">{r && <img className="montd-chip-icon" src={img.rarity(r)} alt="" />}{rarityName(r, names) || 'Other'} <span className="montd-muted">{list.length}</span></h3>
            <UnitGrid density="icon">{list.map((c) => tile(c))}</UnitGrid>
          </section>
        ))}
      </Panel>

      {g.text && (
        <Panel title="Notice" note="As shown in game">
          <p className="montd-ttext montd-muted">{g.text}</p>
        </Panel>
      )}
    </>
  );
}
