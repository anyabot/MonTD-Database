// Enemy stats, resistances and abilities: shared by the stage page's Enemies tab and the enemy page.
import { Link } from 'react-router-dom';
import { HIT_TYPE, img, type Enemy } from './data';
import type { EffectNames } from './effects';
import type { Talents } from './talentText';
import { AbilityList } from './unitParts';

const fmt = (n: number) => n.toLocaleString();

/** Resistance keys as the enemy data spells them. */
const RESIST: Record<string, string> = {
  stun: 'Stun', petrifaction: 'Petrify', poison: 'Poison', blowOff: 'Blow away', knockBack: 'Knock back', burn: 'Burn',
  scratch: 'Scratch', frozen: 'Freeze', darkness: 'Darkness', curse: 'Curse', launch: 'Launch', flinch: 'Flinch',
  baseStatus: 'Stat debuffs', moveSpeed: 'Slow', attackSpeed: 'Attack speed down', attackInterval: 'Attack interval up',
};

/** Stats at a stage's strength: HP and attack scale with it (rev %), the rest do not. */
export function enemyStats(e: Enemy, rev = 100): [string, string][] {
  const r = rev / 100;
  return [
    ['HP', fmt(Math.trunc(e.life * r))],
    ['Attack', fmt(Math.trunc(e.power * r))],
    ['Defense', fmt(e.defense)],
    ['Magic defense', fmt(e.mdef)],
    ['Range', String(e.range)],
    ['Move speed', String(e.speed)],
    ['Attack interval', e.interval ? `${e.interval}f` : '—'],
    ['Targets', String(e.targets ?? 1)],
    ['Damage', HIT_TYPE[e.hit ?? 1] ?? '—'],
    ['Cost on defeat', e.cost ? String(e.cost) : '—'],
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
    e.fly ? 'Flying' : 'Ground',
    e.uninvolved ? 'Not counted' : '',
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

/** One enemy of a stage: icon, name, how many spawn, stats at the stage's strength, resistances and abilities. */
export function EnemyCard({ id, e, count, boss, rev, names, talents }: {
  id: number; e: Enemy; count?: number; boss?: boolean; rev: number; names: EffectNames | undefined; talents: Talents | undefined;
}) {
  return (
    <article className="montd-enemy">
      <header className="montd-enemy__head">
        <img src={img.char(e.icon, 0, true)} alt="" width={48} height={48} loading="lazy" />
        <div>
          <Link to={`/enemies/${id}`} className="montd-enemy__name">{e.name}</Link>
          {e.nick && <span className="montd-muted"> {e.nick}</span>}
          {boss && <span className="hub-badge hub-badge--accent montd-ml">Boss</span>}
          {count !== undefined && <span className="hub-badge montd-ml">×{count}</span>}
          <div className="montd-muted">{enemyTags(e, names).join(' · ')}</div>
        </div>
      </header>
      <dl className="montd-enemy__stats">
        {enemyStats(e, rev).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <ResistList e={e} />
      {talents && !!e.abilities?.length && <AbilityList talents={talents} items={e.abilities.map((a) => ({ id: a }))} />}
    </article>
  );
}
