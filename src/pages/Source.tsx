import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, LoadState, PageHeader, Panel, StatRows, routerLinks } from '@altterisk/game-hub';
import { useNames, useShops, useSources, useStages, useWallets } from '../data';
import { WalletIcon, walletOf } from '../rewards';
import { usePageMeta } from '../usePageMeta';
import { HUB, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');
const KIND: Record<string, string> = {
  first: tx('First clear', '初回クリア'), clear: tx('Clear reward', 'クリア報酬'), drop: tx('Drop', 'ドロップ'), high: tx('High-level reward', '高レベル報酬'), subskill: tx('Sub skill drop', 'サブスキルドロップ'),
};
const STAT: Record<string, string> = {
  life: 'HP', power: tx('Attack', '攻撃力'), defense: tx('Defense', '物理防御'), magic_resist: tx('Magic defense', '魔法防御'), range: tx('Range', '射程'), attack_speed: tx('Attack speed', '攻撃速度'), attack_interval: tx('Attack interval', '攻撃間隔'),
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
  usePageMeta(wallets ? { title: w.name, description: tx(`Where to get ${w.name} in Monster Musume TD: stages, drop chances and exchange shops.`, `モンスター娘TDでの${w.name}の入手方法。ステージ、ドロップ率、交換所。`) } : null);
  if (!sources) return <LoadState loading={loading} error={error} labels={HUB.load} />;
  const list = sources[`${kind}:${key}`] ?? [];
  const fromStages = list.filter((x) => x[1] !== 'shop');
  const fromShops = [...new Set(list.filter((x) => x[1] === 'shop').map((x) => x[0]))];
  const equip = kind === 'equip' ? names?.equipment[key] : undefined;

  return (
    <>
      <Breadcrumbs items={[{ label: kind === 'equip' ? tx('Equipment', '装備') : tx('Rewards', '報酬'), href: kind === 'equip' ? '/equipment' : '/stages' }, { label: w.name }]} renderLink={renderLink} />
      <PageHeader art={<span className="montd-get-art"><WalletIcon src={w.icon} /></span>} title={w.name} id={<span className="hub-id">{kind}:{key}</span>} />
      {equip && (
        <Panel title={tx('Equipment', '装備')} note={`${names?.subRarity[equip.rarity] ?? equip.rarity}${equip.maxLevel > 1 ? tx(` · max level ${equip.maxLevel}`, ` · 最大レベル ${equip.maxLevel}`) : ''}`}>
          {equip.text && <p className="montd-ttext montd-muted">{equip.text}</p>}
          <StatRows columns={2} rows={Object.entries(equip.stats).map(([k, [a, b]]) => ({ label: STAT[k] ?? k, value: a === b ? `+${a}` : `+${a} → +${b}` }))} />
        </Panel>
      )}
      {!list.length && <EmptyState title={tx('No source in the data', '入手先のデータがありません')} hint={tx('Not given by any stage or exchange shop in the game files (it may come from gacha, missions or login bonuses).', 'ゲームのファイルではどのステージ・交換所でも入手できません（ガチャ、ミッション、ログインボーナスの可能性があります）。')} />}
      {fromStages.length > 0 && (
        <Panel title={tx('Stages', 'ステージ')} note={tx(`${fromStages.length} sources`, `${fromStages.length}件`)}>
          <div className="hub-table-wrap">
            <table className="hub-table hub-table--stack">
              <thead><tr><th scope="col">{tx('Stage', 'ステージ')}</th><th scope="col">{tx('How', '入手')}</th><th scope="col">{tx('Chance', '確率')}</th><th scope="col">{tx('Stamina', 'スタミナ')}</th></tr></thead>
              <tbody>
                {fromStages.map(([sid, how, p], i) => {
                  const s = stages?.find((x) => x.id === sid);
                  return (
                    <tr key={`${sid}-${how}-${i}`}>
                      <td data-label={tx('Stage', 'ステージ')} className="montd-cell-name"><Link to={`/stages/${sid}`}>{s?.name ?? `#${sid}`}</Link></td>
                      <td data-label={tx('How', '入手')}>{KIND[how] ?? how}</td>
                      <td data-label={tx('Chance', '確率')}>{p ? `${p}%` : '—'}</td>
                      <td data-label={tx('Stamina', 'スタミナ')}>{s?.stamina ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      {fromShops.length > 0 && (
        <Panel title={tx('Exchange shops', '交換所')}>
          <ul className="montd-events__stages">
            {fromShops.map((id) => <li key={id}><Link to={`/exchange/${id}`}>{shops?.find((x) => x.id === id)?.name ?? `#${id}`}</Link></li>)}
          </ul>
        </Panel>
      )}
    </>
  );
}
