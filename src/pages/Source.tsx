import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, LoadState, PageHeader, Panel, StatRows, routerLinks } from '@altterisk/game-hub';
import { useNames, useShops, useSources, useStages, useWallets } from '../data';
import { WalletIcon, walletOf } from '../rewards';
import { usePageMeta } from '../usePageMeta';

const renderLink = routerLinks(Link, 'to');
const KIND: Record<string, string> = { first: 'First clear', clear: 'Clear reward', drop: 'Drop', high: 'High-level reward', subskill: 'Sub skill drop' };
const STAT: Record<string, string> = {
  life: 'HP', power: 'Attack', defense: 'Defense', magic_resist: 'Magic defense', range: 'Range', attack_speed: 'Attack speed', attack_interval: 'Attack interval',
};

/** Where a reward comes from: every stage (with its chance) and every exchange shop that gives it. */
export default function Source() {
  const { kind = '', key = '' } = useParams();
  const { data: sources, loading, error } = useSources();
  const { data: wallets } = useWallets();
  const { data: stages } = useStages();
  const { data: shops } = useShops();
  const { data: names } = useNames();
  const w = walletOf(wallets, kind, key);
  usePageMeta(wallets ? { title: w.name, description: `Where to get ${w.name} in Monster Musume TD: stages, drop chances and exchange shops.` } : null);
  if (!sources) return <LoadState loading={loading} error={error} />;
  const list = sources[`${kind}:${key}`] ?? [];
  const fromStages = list.filter((x) => x[1] !== 'shop');
  const fromShops = [...new Set(list.filter((x) => x[1] === 'shop').map((x) => x[0]))];
  const equip = kind === 'equip' ? names?.equipment[key] : undefined;

  return (
    <>
      <Breadcrumbs items={[{ label: kind === 'equip' ? 'Equipment' : 'Rewards', href: kind === 'equip' ? '/equipment' : '/stages' }, { label: w.name }]} renderLink={renderLink} />
      <PageHeader art={<span className="montd-get-art"><WalletIcon src={w.icon} /></span>} title={w.name} id={<span className="hub-id">{kind}:{key}</span>} />
      {equip && (
        <Panel title="Equipment" note={`${names?.subRarity[equip.rarity] ?? equip.rarity}${equip.maxLevel > 1 ? ` · max level ${equip.maxLevel}` : ''}`}>
          {equip.text && <p className="montd-ttext montd-muted">{equip.text}</p>}
          <StatRows columns={2} rows={Object.entries(equip.stats).map(([k, [a, b]]) => ({ label: STAT[k] ?? k, value: a === b ? `+${a}` : `+${a} → +${b}` }))} />
        </Panel>
      )}
      {!list.length && <EmptyState title="No source in the data" hint="Not given by any stage or exchange shop in the game files (it may come from gacha, missions or login bonuses)." />}
      {fromStages.length > 0 && (
        <Panel title="Stages" note={`${fromStages.length} sources`}>
          <div className="hub-table-wrap">
            <table className="hub-table hub-table--stack">
              <thead><tr><th scope="col">Stage</th><th scope="col">How</th><th scope="col">Chance</th><th scope="col">Stamina</th></tr></thead>
              <tbody>
                {fromStages.map(([sid, how, p], i) => {
                  const s = stages?.find((x) => x.id === sid);
                  return (
                    <tr key={`${sid}-${how}-${i}`}>
                      <td data-label="Stage" className="montd-cell-name"><Link to={`/stages/${sid}`}>{s?.name ?? `#${sid}`}</Link></td>
                      <td data-label="How">{KIND[how] ?? how}</td>
                      <td data-label="Chance">{p ? `${p}%` : '—'}</td>
                      <td data-label="Stamina">{s?.stamina ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {fromShops.length > 0 && (
        <Panel title="Exchange shops">
          <ul className="montd-events__stages">
            {fromShops.map((id) => <li key={id}><Link to={`/exchange/${id}`}>{shops?.find((x) => x.id === id)?.name ?? `#${id}`}</Link></li>)}
          </ul>
        </Panel>
      )}
    </>
  );
}
