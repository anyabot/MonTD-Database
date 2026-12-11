// Enemy stats, resistances and abilities: shared by the stage page's Enemies tab and the enemy page.
import { Link } from 'react-router-dom';
import { HIT_TYPE, img, useEnemyHelp, type Enemy } from './data';
import { artUrl } from './assets';
import type { EffectNames } from './effects';
import type { Talents } from './talentText';
import { AbilityList } from './unitParts';
import { tx } from './i18n';

const fmt = (n: number) => n.toLocaleString();

/** Resistance keys as the enemy data spells them. */
const RESIST: Record<string, string> = {
  stun: tx('Stun', 'スタン'), petrifaction: tx('Petrify', '石化'), poison: tx('Poison', '毒'), blowOff: tx('Blow away', '吹き飛ばし'), knockBack: tx('Knock back', 'ノックバック'), burn: tx('Burn', '火傷'),
  scratch: tx('Scratch', '裂傷'), frozen: tx('Freeze', '凍結'), darkness: tx('Darkness', '暗闇'), curse: tx('Curse', '呪詛'), launch: tx('Launch', '打ち上げ'), flinch: tx('Flinch', '怯み'),
  baseStatus: tx('Stat debuffs', 'ステータス低下'), moveSpeed: tx('Slow', '移動速度低下'), attackSpeed: tx('Attack speed down', '攻撃速度低下'), attackInterval: tx('Attack interval up', '攻撃間隔増加'),
};

/** Stats at a stage's strength: HP and attack scale with it (rev %), the rest do not. */
export function enemyStats(e: Enemy, rev = 100): [string, string][] {
  const r = rev / 100;
  return [
    ['HP', fmt(Math.trunc(e.life * r))],
    [tx('Attack', '攻撃力'), fmt(Math.trunc(e.power * r))],
    [tx('Defense', '物理防御'), fmt(e.defense)],
    [tx('Magic defense', '魔法防御'), fmt(e.mdef)],
    [tx('Range', '射程'), String(e.range)],
    [tx('Move speed', '移動速度'), String(e.speed)],
    [tx('Attack interval', '攻撃間隔'), e.interval ? `${e.interval}f` : '—'],
    [tx('Targets', '攻撃対象数'), String(e.targets ?? 1)],
    [tx('Damage', 'ダメージ'), HIT_TYPE[e.hit ?? 1] ?? '—'],
    [tx('Cost on defeat', '撃破時コスト'), e.cost ? String(e.cost) : '—'],
  ];
}

/** A tribe's English name from its Japanese one (enemy data stores the name). */
export function tribeEn(jp: string | undefined, names: EffectNames | undefined): string {
  if (!jp) return '';
  const id = Object.entries(names?.tribe ?? {}).find(([, v]) => v === jp)?.[0];
  return (id && names?.tribeEn?.[id]) || jp;
}

export function enemyTags(e: Enemy, names: EffectNames | undefined): string[] {
  return [
    names?.elementEn?.[e.element] ?? names?.element[e.element] ?? '',
    tribeEn(e.tribe, names), tribeEn(e.sub, names),
    ...(e.traits ?? []).map((t) => names?.traitEn?.[t] ?? names?.trait[t] ?? ''),
    e.fly ? tx('Flying', '飛行') : tx('Ground', '地上'),
    e.uninvolved ? tx('Not counted', '撃破数に含まない') : '',
  ].filter(Boolean);
}

export function ResistList({ e }: { e: Enemy }) {
  const list = Object.entries(e.resist ?? {});
  if (!list.length) return null;
  return (
    <ul className="montd-resists">
      {list.map(([k, v]) => <li key={k}><span>{RESIST[k] ?? k}</span> <strong>{v}%</strong></li>)}
    </ul>
  );
}

/** What each key of a target order puts first; aggro keys compare effects that raise or lower it. */
const TARGET_KEY: Record<number, string> = {
  [-2000]: tx('the unit blocking it', 'ブロックしているユニット'), [-4000]: tx('highest aggro', '狙われやすさが高い'),
  [-4001]: tx('highest ranged aggro', '遠距離攻撃の狙われやすさが高い'), [-2]: tx('tokens', 'トークン'), [-1]: tx('units', 'ユニット'),
  [-4]: tx('flying', '飛行'), [-1000]: tx('lowest HP %', 'HP割合が低い'), [-1001]: tx('highest current HP', '現在HPが高い'), [-1002]: tx('highest max HP', '最大HPが高い'),
  3001: tx('nearest to the core', '拠点に近い'), [-3001]: tx('farthest from the core', '拠点から遠い'), [-4003]: tx('deployed last', '最後に配置'),
};

/** Who the enemy attacks first: each step only decides between units the steps before it leave equal. */
function TargetOrder({ e, names }: { e: Enemy; names: EffectNames | undefined }) {
  const keys = (names?.sort?.[e.sort ?? 0] ?? []).map((k) => TARGET_KEY[k]).filter(Boolean);
  if (!keys.length) return null;
  return <p className="montd-note"><strong>{tx('Picks targets by', '攻撃対象の優先順')}</strong>: {keys.join(' › ')}</p>;
}

/** One enemy of a stage: icon, name, how many spawn, stats at the stage's strength, resistances and abilities. */
export function EnemyCard({ id, e, count, boss, rev, names, talents, helpOpen }: {
  id: number; e: Enemy; count?: number; boss?: boolean; rev: number; names: EffectNames | undefined; talents: Talents | undefined;
  /** show the battle hint unfolded (the enemy's own page) */
  helpOpen?: boolean;
}) {
  return (
    <article className="montd-enemy">
      <header className="montd-enemy__head">
        <img src={img.char(e.icon, 0, true)} alt="" width={48} height={48} loading="lazy" />
        <div>
          <Link to={`/enemies/${id}`} className="montd-enemy__name">{e.name}</Link>
          {e.nick && <span className="montd-muted"> {e.nick}</span>}
          {boss && <span className="hub-badge hub-badge--accent montd-ml">{tx('Boss', 'ボス')}</span>}
          {count !== undefined && <span className="hub-badge montd-ml">×{count}</span>}
          <div className="montd-muted">{enemyTags(e, names).join(' · ')}</div>
        </div>
      </header>
      <div className="montd-enemy__main">
        <dl className="montd-enemy__stats">
          {enemyStats(e, rev).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <ResistList e={e} />
        {helpOpen && <TargetOrder e={e} names={names} />}
      </div>
      {((talents && !!e.abilities?.length) || e.help) && (
        <div className="montd-enemy__side">
          {talents && !!e.abilities?.length && <AbilityList talents={talents} items={e.abilities.map((a) => ({ id: a }))} />}
          {e.help && <EnemyHelp id={e.help} open={helpOpen} />}
        </div>
      )}
    </article>
  );
}

/** The game's own battle hint for this enemy (the help window it opens in battle), text and pictures as written. */
export function EnemyHelp({ id, open }: { id: number; open?: boolean }) {
  const { data } = useEnemyHelp();
  const h = data?.[String(id)];
  if (!h?.parts.length) return null;
  return (
    <details className="montd-enemy__help" open={open}>
      <summary>{h.title || tx('Battle hint', 'バトルヒント')} <span className="montd-muted">{tx('(in-game text)', '（ゲーム内テキスト）')}</span></summary>
      {h.parts.map(([kind, v], i) => (kind === 'img'
        ? <img key={i} src={artUrl(v)} alt="" loading="lazy" />
        : <p key={i} className="montd-ttext">{v}</p>))}
    </details>
  );
}
