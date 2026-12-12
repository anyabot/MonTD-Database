// Character page blocks: skills with filled-in values, abilities, the stat calculator, the class chain and the
// exclusive equipment. Formulas: talentText.ts.
import { useState, type ReactNode } from 'react';
import { LevelControl, Panel, StatRows } from '@altterisk/game-hub';
import { Link } from 'react-router-dom';
import { img, jobIcon, rarityName, useEffectNames, useGachas, useSources, useStages, useWallets, type Character, type Names, type UniqueLevel } from './data';
import { WalletIcon, walletOf } from './rewards';
import { effectsOf, skillEffects, splashText, type EffectLine, type EffectNames } from './effects';
import { tx } from './i18n';
import { fxText, fxWhen, fxWho } from './effectsJa';
import { fillText, skillTimes, unitStat, type AbilityDef, type SkillDef, type StatKey, type Talents, type TextPart } from './talentText';

const STATS: [key: StatKey, label: string][] = [['life', 'HP'], ['power', tx('Attack', '攻撃力')], ['defense', tx('Defense', '物理防御')], ['magicDefense', tx('Magic defense', '魔法防御')]];
const fmt = (n: number) => n.toLocaleString();
/** "circle, radius 150" in the page's language. */
const splashJa = (s: string | null) => (s ? fxText(`Attack splashes: ${s}`).replace(/^範囲攻撃: /, '') : null);
const sec = (n: number) => `${Math.round(n * 10) / 10}${tx('s', '秒')}`;

/** Decoded effects: what each talent does, when, and to whom. */
/** A rarity as the game shows it: its logo and name (Legend, Epic, Rare, Common). */
export function RarityBadge({ code, names }: { code: string; names: Pick<Names, 'rarity' | 'subRarity'> | undefined }) {
  return <span className="hub-badge montd-rarity-badge"><img src={img.rarity(code)} alt="" />{rarityName(code, names)}</span>;
}

export function EffectList({ items }: { items: EffectLine[] }) {
  if (!items.length) return null;
  return (
    <ul className="montd-fx">
      {items.map((e, i) => (
        <li key={i}>
          <span className="montd-fx__body">
            <span className="montd-fx__text">{fxText(e.text)}</span>
            {e.who && <span className="montd-fx__who">{fxWho(e.who)}</span>}
            {e.when && <span className="montd-fx__when">{fxWhen(e.when)}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Effects of a skill (at a level) or an ability, when the effect names have loaded. */
export function useEffects() {
  const { data: names } = useEffectNames();
  return names;
}

/** A game text with its filled values highlighted; awaked-only parts are marked. */
export function TalentText({ parts }: { parts: TextPart[] }) {
  return (
    <span className="montd-ttext">
      {parts.map((p, i) => (p.awake
        ? <span key={i} className="montd-ttext__awake" title={p.awake === 'awaked' ? tx('When awakened', '覚醒時') : tx('When not awakened', '未覚醒時')}>
            {/[\u3040-\u30ff\u4e00-\u9fff]/.test(p.text) ? (p.awake === 'awaked' ? '覚醒: ' : '未覚醒: ') : (p.awake === 'awaked' ? 'Awakened: ' : 'Not awakened: ')}{p.text}
          </span>
        : <span key={i} className={p.value ? 'montd-ttext__value' : undefined}>{p.text}</span>))}
    </span>
  );
}

/** Seconds; a negative duration never runs out (効果時間無限), 0 is a single use. */
const durationText = (s: number) => (s < 0 ? tx('No time limit', '無制限') : s === 0 ? tx('Instant', '即時') : sec(s));

export function SkillCard({ id, skill, slot, note, talents, hits }: { id: number; skill: SkillDef; slot: string; note?: ReactNode; talents: Talents; hits?: number }) {
  const [level, setLevel] = useState(skill.maxLevel);
  const t = skillTimes(skill, level);
  const oc = skill.oc ? talents.skills[skill.oc] : undefined;
  const fxNames = useEffects();
  return (
    <div className="montd-skill">
      <div className="montd-skill__head">
        <span className="hub-badge hub-badge--accent">{slot}</span>
        <strong>{skill.name}</strong>
        <span className="hub-id">#{id}</span>
      </div>
      {note && <p className="montd-skill__note">{note}</p>}
      {skill.maxLevel > 1 && (
        <LevelControl label={tx(`Skill level (max ${skill.maxLevel})`, `スキルレベル（最大 ${skill.maxLevel}）`)} value={level} min={1} max={skill.maxLevel} onChange={setLevel}
          marks={skill.addMax > 0 ? [skill.addMax] : undefined} />
      )}
      <dl className="montd-skill__facts">
        {t.cool > 0 && <div><dt>{tx('Cool time', 'クールタイム')}</dt><dd>{sec(t.cool)}</dd></div>}
        {t.duration !== 0 && <div><dt>{tx('Duration', '効果時間')}</dt><dd>{durationText(t.duration)}</dd></div>}
        {t.cost > 0 && <div><dt>{tx('Cost', 'コスト')}</dt><dd>{t.cost}</dd></div>}
        {hits && hits > 1 ? <div><dt>{tx('Hits per attack', '攻撃回数')}</dt><dd>{hits}</dd></div> : null}
      </dl>
      <p className="montd-skill__text"><TalentText parts={fillText(skill.text, skill.talents, level, skill)} /></p>
      {fxNames && <EffectList items={skillEffects(skill, fxNames, level)} />}
      {oc && (
        <div className="montd-skill__oc">
          <div className="montd-skill__head"><span className="hub-badge">OC</span><strong>{oc.name}</strong></div>
          <p className="montd-skill__text"><TalentText parts={fillText(oc.text, oc.talents, level, oc)} /></p>
          {fxNames && <EffectList items={effectsOf(oc.talents, oc.fx, fxNames, level, oc)} />}
        </div>
      )}
      {followUps(id, talents).map(([fid, f]) => (
        <div key={fid} className="montd-skill__oc">
          <div className="montd-skill__head"><span className="hub-badge">{tx('Becomes', '変化後')}</span><strong>{f.name}</strong><span className="hub-id">#{fid}</span></div>
          {skillTimes(f, level).duration !== t.duration && (
            <dl className="montd-skill__facts"><div><dt>{tx('Duration', '効果時間')}</dt><dd>{durationText(skillTimes(f, level).duration)}</dd></div></dl>
          )}
          <p className="montd-skill__text"><TalentText parts={fillText(f.text, f.talents, Math.min(level, f.maxLevel), f)} /></p>
          {fxNames && <EffectList items={effectsOf(f.talents, f.fx, fxNames, Math.min(level, f.maxLevel), f)} />}
        </div>
      ))}
    </div>
  );
}

/** Every skill a skill can turn into, following the chain (Gear Boost I -> II -> III ...), each once. */
function followUps(id: number, talents: Talents): [number, SkillDef][] {
  const out: [number, SkillDef][] = [];
  const seen = new Set([id]);
  const queue = [...(talents.skills[id]?.next ?? [])];
  while (queue.length && out.length < 12) {
    const n = queue.shift()!;
    if (seen.has(n)) continue;
    seen.add(n);
    const s = talents.skills[n];
    if (!s) continue;
    out.push([n, s]);
    queue.push(...(s.next ?? []));
  }
  return out;
}

/** The battle animation a skill attacks with, and so its hits: ChangeAttackMotion N and PlayAttack [N, 1, ..] play
 *  sp_attackN; otherwise the skill attack (skill_attack_2 for the second EX skill when the sprite has one). */
function skillHits(c: Character, skill: SkillDef, second: boolean, names: EffectNames | undefined): number | undefined {
  if (!c.hits || !names) return undefined;
  let anim = second && c.hits.skill_attack_2 ? 'skill_attack_2' : 'skill_attack';
  (skill.fx ?? []).forEach((f, i) => {
    const name = names.action[f[0]];
    const p = skill.talents[i]?.map((x) => x?.[0]?.[0]) ?? [];
    if (name === 'ChangeAttackMotion' && p[0]) anim = `sp_attack${p[0]}`;
    if (name === 'PlayAttack' && p[0] && p[1] === 1) anim = `sp_attack${p[0]}`;
  });
  return c.hits[anim];
}

/** EX skill I, EX skill II (unlocked through 修行 events) and their OC skills. */
export function SkillPanel({ c, talents, bare }: { c: Character; talents: Talents; bare?: boolean }) {
  const fxNames = useEffects();
  const list = (c.skills ?? []).filter((s) => talents.skills[s.id]);
  if (!list.length) return null;
  const body = (
    <div className="montd-skills">
      {list.map((s) => (
        <SkillCard key={s.id} id={s.id} skill={talents.skills[s.id]} talents={talents}
          hits={skillHits(c, talents.skills[s.id], s.slot === 'EX II', fxNames ?? undefined)}
          slot={s.slot.startsWith('EX ') ? `EXスキル ${s.slot.slice(3)}` : s.slot}
          note={s.slot === 'EX II' ? (
            <>{tx('Unlocked with its key item from 修行 (training) events: ', '修行イベントの鍵アイテムで解放: ')}<Link to={`/get/item/item.exskill_key.${c.card}-2`}>{tx('where to get it', '入手方法')}</Link>{tx('.', '')}</>
          ) : undefined} />
      ))}
    </div>
  );
  return bare ? body : <Panel title={tx('Skills', 'スキル')} note={tx('Values at the chosen skill level, filled in with the game\'s own formulas.', '選んだスキルレベルでの値（ゲームの計算式で算出）。')}>{body}</Panel>;
}

export function AbilityList({ items, talents }: { items: { id: number; tag?: string; note?: string }[]; talents: Talents }) {
  const rows = items.map((x) => ({ ...x, a: talents.abilities[x.id] as AbilityDef | undefined })).filter((x) => x.a);
  const fxNames = useEffects();
  return (
    <dl className="montd-texts">
      {rows.map(({ id, tag, note, a }, i) => (
        <div key={`${id}-${tag ?? ''}-${i}`} className="montd-texts__item">
          <dt>{a!.name}{tag && <span className="montd-tag">{tag}</span>}</dt>
          <dd>
            <TalentText parts={fillText(a!.text, a!.talents)} />
            {fxNames && <EffectList items={effectsOf(a!.talents, a!.fx, fxNames)} />}
            {note && <p className="montd-awake">{note}</p>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Class ranks this character can reach: its starting class and the rest of the chain. */
export function chainOf(c: Character, names: Names): number[] {
  if (c.class == null) return [];
  const chain = names.chains[Math.floor(c.class / 10)] ?? [];
  return chain.filter((j) => j % 10 >= c.class! % 10);
}

const uniqueBonus = (u: UniqueLevel | undefined, key: string) => (u?.bonus as Record<string, number> | undefined)?.[key] ?? 0;

/** Stats at a class rank and level, with the exclusive equipment's bonus on top. */
export function StatCalculator({ c, names, job, onJob: setJob }: { c: Character; names: Names; job: number; onJob: (job: number) => void }) {
  const { data: fx } = useEffectNames();
  const chain = chainOf(c, names);
  const startRank = c.class != null ? c.class % 10 : 1;
  const changes = (job % 10) - 1;
  const cap = (names.rarityMaxLevel[c.rarity ?? ''] ?? 30) + (names.rankMaxLevel[changes] ?? 0);
  const [levelPick, setLevel] = useState<number | null>(null);
  const level = Math.min(levelPick ?? cap, cap);
  const uw = c.unique ?? [];
  const [uwLevel, setUwLevel] = useState(uw.length);
  const cls = names.class[job];
  if (!cls || !c.stats) return null;
  const u = uwLevel > 0 ? uw[uwLevel - 1] : undefined;
  const rows = [
    ...STATS.map(([k, label]) => {
      const base = unitStat(cls[k], c.stats![k], level, cap);
      const extra = uniqueBonus(u, k === 'magicDefense' ? 'magic_resist' : k);
      return { label, value: extra ? <>{fmt(base + extra)} <span className="montd-muted">({fmt(base)} + {extra})</span></> : fmt(base) };
    }),
    { label: tx('Cost', 'コスト'), value: (c.cardCost ?? 0) + cls.cost },
    { label: tx('Block', 'ブロック'), value: cls.block },
    { label: tx('Range', '射程'), value: cls.range + uniqueBonus(u, 'range') },
    { label: tx('Attack interval', '攻撃間隔'), value: `${cls.interval + uniqueBonus(u, 'attack_interval')}f` },
    { label: tx('Splash', '範囲攻撃'), value: splashJa(splashText(fx?.missile?.[c.missile ?? cls.missile ?? 0])) ?? tx('none (single target)', 'なし（単体）') },
  ];
  return (
    <Panel title={tx('Stat calculator', 'ステータス計算')} note={`Lv ${level} / ${cap} · ${cls.en ?? cls.name}${u ? ` · ${u.name} Lv ${u.level}` : ''}`}>
      <div className="montd-calc">
        <div className="montd-calc__dials">
          {chain.length > 1 && (
            <label className="montd-field">
              <span className="montd-field__label">{tx('Class', 'クラス')}</span>
              <select className="hub-input" value={String(job)} onChange={(e) => setJob(Number(e.target.value))}>
                {chain.map((j, i) => <option key={j} value={String(j)}>{`${i + 1}. ${names.class[j]?.en ?? names.class[j]?.name ?? j}`}</option>)}
              </select>
            </label>
          )}
          <LevelControl label={tx(`Level (cap ${cap})`, `レベル（上限 ${cap}）`)} value={level} min={1} max={cap} onChange={setLevel} />
          {uw.length > 0 && (
            <LevelControl label={tx(`Exclusive equipment level${uwLevel === 0 ? ' (not crafted)' : ''}`, `専用装備レベル${uwLevel === 0 ? '（未作成）' : ''}`)} value={uwLevel} min={0} max={uw.length} onChange={setUwLevel} />
          )}
          <div className="montd-row">
            <button type="button" className="hub-btn" onClick={() => { setJob(chain[chain.length - 1] ?? job); setLevel(null); setUwLevel(uw.length); }}>{tx('Max', '最大')}</button>
            <button type="button" className="hub-btn" onClick={() => { setJob(chain[0] ?? job); setLevel(1); setUwLevel(0); }}>{tx('Min', '最小')}</button>
          </div>
        </div>
        <StatRows rows={rows} columns={2} />
      </div>
      {startRank > 1 && <p className="montd-note">{tx(`Starts at class rank ${startRank}.`, `クラスランク${startRank}から開始します。`)}</p>}
    </Panel>
  );
}

/** The class chain of this character's weapon subclass: level caps, class-change gold and equipment. */
export function ClassChain({ c, names }: { c: Character; names: Names }) {
  const chain = chainOf(c, names);
  if (chain.length < 2) return null;
  const gold = names.upgradeCost[c.rarity ?? ''] ?? {};
  const base = names.rarityMaxLevel[c.rarity ?? ''] ?? 30;
  return (
    <Panel title={tx('Class change', 'クラスチェンジ')} note={tx('Each change needs the class\'s 4 pieces of equipment and the level cap.', 'クラスチェンジには、そのクラスの装備4つとレベル上限が必要です。')}>
      <div className="hub-table-wrap">
        <table className="hub-table">
          <thead><tr><th scope="col">{tx('Class', 'クラス')}</th><th scope="col">{tx('Level cap', 'レベル上限')}</th><th scope="col">{tx('Cost', 'コスト')}</th><th scope="col">{tx('Gold to change', '必要ゴールド')}</th><th scope="col">{tx('Equipment needed to change', '必要な装備')}</th></tr></thead>
          <tbody>
            {chain.map((j, i) => {
              const cls = names.class[j];
              const changes = (j % 10) - 1;
              const next = chain[i + 1];
              return (
                <tr key={j}>
                  <td data-label={tx('Class', 'クラス')} className="montd-cell-name"><span className="montd-inline-icon"><img src={jobIcon(j, names)} alt="" />{cls?.en ?? cls?.name}</span>{cls?.en && <div className="montd-muted">{cls.name}</div>}</td>
                  <td data-label={tx('Level cap', 'レベル上限')}>{base + (names.rankMaxLevel[changes] ?? 0)}</td>
                  <td data-label={tx('Cost', 'コスト')}>{(c.cardCost ?? 0) + (cls?.cost ?? 0)}</td>
                  <td data-label={tx('Gold to change', '必要ゴールド')}>{next ? fmt(gold[String(changes + 1)] ?? 0) : '—'}</td>
                  <td data-label={tx('Equipment needed to change', '必要な装備')}>
                    {next ? (
                      <span className="montd-equips">
                        {cls?.equipment.map((e, k) => (
                          <img key={`${e}-${k}`} src={img.eq(e)} alt={names.equipment[e]?.name ?? String(e)} title={names.equipment[e]?.name} loading="lazy" />
                        ))}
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
  );
}

const BONUS: [key: string, label: string][] = [
  ['life', 'HP'], ['power', tx('Attack', '攻撃力')], ['defense', tx('Defense', '物理防御')], ['magic_resist', tx('Magic defense', '魔法防御')], ['range', tx('Range', '射程')],
  ['attack_speed', tx('Attack speed', '攻撃速度')], ['attack_interval', tx('Attack interval', '攻撃間隔')],
];

/** Exclusive equipment: crafted (not equipped) to unlock its bonus and effect; levels add more. */
export function UniqueWeapon({ c, names, talents }: { c: Character; names: Names; talents: Talents }) {
  const uw = c.unique ?? [];
  const [level, setLevel] = useState(uw.length);
  const fxNames = useEffects();
  const { data: wallets } = useWallets();
  if (!uw.length) return null;
  const u = uw[Math.max(0, level - 1)];
  const a = u.ability ? talents.abilities[u.ability] : undefined;
  const uwIcon = c.card ? c.card * 1000 + 1 : 0;
  return (
    <Panel title={tx('Exclusive equipment', '専用装備')} note={tx('Crafted to unlock, not equipped: its bonus and effect apply once made.', '装備ではなく作成して解放します。作成すると効果が適用されます。')}>
      <div className="montd-uw">
        <img className="montd-uw__icon" src={img.uw(uwIcon)} alt="" />
        <div className="montd-uw__body">
          <strong>{u.name}</strong>
          {uw.length > 1 && <LevelControl label={tx(`Level (max ${uw.length})`, `レベル（最大 ${uw.length}）`)} value={level} min={1} max={uw.length} onChange={setLevel} />}
          <StatRows columns={2} rows={BONUS.filter(([k]) => (u.bonus as Record<string, number>)[k])
            .map(([k, label]) => ({ label, value: `+${(u.bonus as Record<string, number>)[k]}` }))} />
          {a && <p className="montd-skill__text"><strong>{a.name}</strong>: <TalentText parts={fillText(a.text, a.talents)} /></p>}
          {a && fxNames && <EffectList items={effectsOf(a.talents, a.fx, fxNames)} />}
          <div className="montd-field">
            <span className="montd-field__label">{tx('Craft (level 1)', '作成（レベル1）')}{uw[0].gold ? ` · ${fmt(uw[0].gold)} ${tx('gold', 'ゴールド')}` : ''}</span>
            <MaterialList wallets={wallets} items={uw[0].recipe.map((r): [string, number] => [r.item, r.count])} />
          </div>
          {uw.length > 1 && names.reinforce.length > 0 && (
            <div className="montd-field">
              <span className="montd-field__label">{tx(`Levels 2–${uw.length}: reinforce with`, `レベル2–${uw.length}: 強化素材`)}</span>
              <MaterialList wallets={wallets} items={names.reinforce.map((r): [string, number] => [`${r.item.split('.')[1]}:${r.item.split('.').slice(2).join('.')}`, r.rate])} />
              <span className="montd-muted">{tx('The number is the reinforce points each one gives.', '数値は1つあたりの強化ポイントです。')}</span>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}

/** Stages and shops that give this character, and the gachas that feature it or have it in their line-up. */
export function HowToGet({ c }: { c: Character }) {
  const { data: sources } = useSources();
  const { data: gachas } = useGachas();
  const { data: stages } = useStages();
  if (!c.card || !sources || !gachas) return null;
  const from = sources[`unit:${c.card}`] ?? [];
  const featured = gachas.filter((g) => g.pickup?.includes(c.id));
  const inLineup = gachas.filter((g) => g.units?.includes(c.id)).length;
  if (!from.length && !featured.length && !inLineup) return null;
  return (
    <Panel title={tx('How to get', '入手方法')}>
      <ul className="montd-events__stages">
        {from.map(([id, how], i) => (how === 'shop'
          ? <li key={`s${id}-${i}`}><Link to={`/exchange/${id}`}>{tx('Exchange shop', '交換所')} #{id}</Link></li>
          : <li key={`q${id}-${i}`}><Link to={`/stages/${id}`}>{stages?.find((x) => x.id === id)?.name ?? `#${id}`}</Link> <span className="montd-muted">({how === 'first' ? tx('first clear', '初回クリア') : how === 'clear' ? tx('clear', 'クリア') : how === 'drop' ? tx('drop', 'ドロップ') : how})</span></li>))}
        {featured.slice(0, 8).map((g) => <li key={g.id}>{tx('Featured in ', 'ピックアップ: ')}<Link to={`/gachas/${encodeURIComponent(g.id)}`}>{g.title}</Link> <span className="montd-muted">{g.start?.slice(0, 10)}</span></li>)}
        {featured.length > 8 && <li className="montd-muted">{tx(`+${featured.length - 8} more featured gachas`, `ほか${featured.length - 8}件のピックアップガチャ`)}</li>}
        {inLineup > 0 && <li className="montd-muted">{tx(`In the line-up of ${inLineup} gachas`, `${inLineup}件のガチャの排出対象`)}</li>}
      </ul>
    </Panel>
  );
}

/** What each key of a target order puts first; aggro keys compare effects that raise or lower it. */
const TARGET_KEY: Record<number, string> = {
  [-4000]: tx('highest aggro', '狙われやすさが高い'),
  [-4001]: tx('highest ranged aggro', '遠距離攻撃の狙われやすさが高い'), [-2]: tx('tokens', 'トークン'), [-1]: tx('units', 'ユニット'),
  [-4]: tx('flying', '飛行'), [-1000]: tx('lowest HP %', 'HP割合が低い'), [-1001]: tx('highest current HP', '現在HPが高い'), [-1002]: tx('highest max HP', '最大HPが高い'),
  3001: tx('nearest to the core', '拠点に近い'), [-3001]: tx('farthest from the core', '拠点から遠い'),
};

/** Who an enemy (or, with `unit`, a player's unit) attacks first: each step only decides between targets the steps
 *  before it leave equal. */
export function TargetOrder({ sort, names, unit }: { sort: number | undefined; names: EffectNames | undefined; unit?: boolean }) {
  const own: Record<number, string> = unit
    ? { [-2000]: tx('enemies it blocks', 'ブロック中の敵'), [-4003]: tx('appeared last', '最後に出現') }
    : { [-2000]: tx('the unit blocking it', 'ブロックしているユニット'), [-4003]: tx('deployed last', '最後に配置') };
  const keys = (names?.sort?.[sort ?? 0] ?? []).map((k) => own[k] ?? TARGET_KEY[k]).filter(Boolean);
  if (!keys.length) return null;
  return <p className="montd-note"><strong>{tx('Picks targets by', '攻撃対象の優先順')}</strong>: {keys.join(' › ')}</p>;
}

/** Every rank of the character's class chain: its class ability (changes with each class change) and, for classes with
 *  an ACT gauge, its charge skill. */
export function ClassAbilities({ c, names, talents }: { c: Character; names: Names; talents: Talents }) {
  const chain = chainOf(c, names);
  const fxNames = useEffects();
  if (!chain.length) return null;
  return (
    <Panel title={tx('Class abilities', 'クラスアビリティ')} note={tx('The class ability changes with each class change; classes with an ACT gauge add a charge skill.', 'クラスアビリティはクラスチェンジごとに変わります。ACTゲージを持つクラスにはチャージスキルがあります。')}>
      {/* every rank of a class shares one order */}
      <TargetOrder sort={names.class[chain[0]]?.sort} names={fxNames ?? undefined} unit />
      <div className="montd-skills">
        {chain.map((j, i) => {
          const cls = names.class[j];
          const ab = cls?.ability ? talents.abilities[cls.ability] : undefined;
          const ca = cls?.classAction ? talents.classActions[cls.classAction] : undefined;
          return (
            <div key={j} className="montd-skill">
              <div className="montd-skill__head">
                <span className="hub-badge">{tx(`Rank ${i + 1}`, `ランク${i + 1}`)}</span>
                <span className="montd-inline-icon"><img src={jobIcon(j, names)} alt="" /><strong>{cls?.en ?? cls?.name}</strong></span>
                {cls?.en && <span className="montd-muted">{cls.name}</span>}
              </div>
              {ab && <AbilityList talents={talents} items={[{ id: cls!.ability! }]} />}
              {ca && cls?.classAction && <SkillCard id={cls.classAction} skill={ca} slot={tx('Charge skill', 'チャージスキル')} talents={talents} />}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/** Materials as icon + name × count, each linking to where to get it. */
export function MaterialList({ items, wallets }: { items: [string, number][]; wallets: Record<string, [string, string | null]> | undefined }) {
  return (
    <ul className="montd-mats">
      {items.map(([item, count], i) => {
        const [kind, key] = item.startsWith('item.') ? ['item', item] : (item.split(':') as [string, string]);
        const w = walletOf(wallets, kind, key);
        return (
          <li key={`${item}-${i}`}>
            <Link to={`/get/${encodeURIComponent(kind)}/${encodeURIComponent(key)}`} className="montd-inline-icon"><WalletIcon src={w.icon} />{w.name}</Link>
            <span className="montd-mats__count">×{count.toLocaleString()}</span>
          </li>
        );
      })}
    </ul>
  );
}
