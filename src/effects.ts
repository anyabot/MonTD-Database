// Structured effect lines for skills and abilities, from each talent's type, values, timing, range and conditions.
// Talent types: ids <= 500 are stat buffs, 501..1000 status effects, 1001+ actions.
// What each value means was matched against the game's own texts
// (every sample agrees): times count 30 ticks a second, hit types are 1 physical / 2 magic / 3 piercing.
import { skillRates, talentValue, type SkillDef, type TalentParams } from './talentText';

/** Effects defined in their own table (special statuses, buff fields, curses): the same shape skills use. */
export interface NestedFx {
  name?: string;
  /** the game's own name (name is English when translated) */
  nameJa?: string;
  text?: string;
  duration?: number;
  talents: TalentParams;
  fx: Fx[];
}

export interface EffectNames {
  buff: Record<string, string>;
  action: Record<string, string>;
  timing: Record<string, string>;
  range: Record<string, string>;
  cond: Record<string, string>;
  tribe: Record<string, string>;
  element: Record<string, string>;
  trait: Record<string, string>;
  jobSystem: Record<string, string>;
  elementEn?: Record<string, string>;
  traitEn?: Record<string, string>;
  tribeEn?: Record<string, string>;
  /** quest id -> [event id, event name], for talents limited to some quests */
  quest?: Record<string, [number, string]>;
  /** card or enemy id -> name, for CharaId conditions (an effect for one unit only, or for all but one) */
  card?: Record<string, string>;
  /** missile id -> [eRangeShape, blastRange, blastBreadth, blastRotate], for missiles that splash */
  missile?: Record<string, [number, number, number, number]>;
  jobSystemEn?: Record<string, string>;
  /** weather id -> [Japanese, English] */
  weather?: Record<string, [string, string]>;
  status?: Record<string, NestedFx>;
  field?: Record<string, NestedFx>;
  curse?: Record<string, NestedFx>;
  dfield?: Record<string, { activeTime: number; damageDuration: number; damageRate: number; damageFixed: number; hitType: number; ability?: NestedFx }>;
  /** missile id -> the damage fields it leaves where it lands */
  missileField?: Record<string, number[]>;
  /** token id -> its own effects (its battle card's tribe and class abilities) */
  tokenFx?: Record<string, NestedFx>;
  token?: Record<string, string>;
  skillName?: Record<string, string>;
  /** ability id -> the options an AddTalentLottery rolls between */
  lottery?: Record<string, NestedFx>;
  special?: Record<string, SpecialAttack>;
  /** how attacks order their targets: the keys in turn, negative = highest first */
  sort?: Record<string, number[]>;
  /** enemy id -> name, for the forms enemies change into */
  form?: Record<string, string>;
  /** the effects a weather brings (a ChangeWeather's 2nd value) */
  weatherFx?: Record<string, NestedFx>;
}

/** A boss's own attack. a: [type, windup ticks, % of attack, fixed damage, targets, hit type, shape, range, breadth,
 *  active ticks, tick period, offset, hits, beams]; talents/fx: what its hits also do. */
export interface SpecialAttack { a: number[]; talents?: TalentParams; fx?: Fx[]; fields?: number[] }

/** [talentId, timing, range, triggerData, activeData]; a condition is [type, nums, options, target]. */
export type Fx = [number, number, number, Cond[], Cond[]];
export type Cond = [number, number[], string[], number];

export interface EffectLine {
  text: string;
  when?: string;
  who?: string;
  /** the effect with its numbers taken out ("Attack +N%"): the same kind of effect from any source */
  key: string;
  /** its first number (signed), for ranking */
  amount: number | null;
}

const NUM = /[-+]?\d+(?:\.\d+)?/g;

const humanize = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
const lower = (s: string) => humanize(s).toLowerCase();

const STAT: Record<string, string> = {
  Life: 'Max HP', Power: 'Attack', Defense: 'Defense', MagicResist: 'Magic defense', MoveSpeed: 'Move speed',
  AttackSpeed: 'Attack speed', AttackInterval: 'Attack interval', AttackRange: 'Range', AttackCount: 'Attack count',
  BlockNum: 'Block', TargetCount: 'Targets', HealingLimit: 'Healing cap', Hate: 'Aggro', FarHate: 'Ranged aggro',
  SummonCost: 'Deploy cost', Critical: 'Critical rate', CriticalDamage: 'Critical damage', MoveCost: 'Move cost',
  Regenerate: 'HP regeneration', SkillFirstWaitRate: 'First skill wait', ReceiveCritical: 'Critical damage taken',
  AwakeReflect: 'Reflect rate', Slip: 'Damage over time',
};

/** Ailment names as the buff and condition names spell them. */
const AILMENT: Record<string, string> = {
  Stun: 'stun', Poison: 'poison', Burn: 'burn', Frozen: 'freeze', Darkness: 'darkness', Curse: 'curse',
  Petrifaction: 'petrification', SpiderNet: 'spider web', BlowOff: 'blow-away', KnockBack: 'knock-back',
  Scratch: 'scratch', Launch: 'launch', Flinch: 'flinch', Tentacle: 'tentacle', Bind: 'bind',
  AttackSpeed: 'attack speed down', AttackInterval: 'attack interval up',
};
const ailment = (s: string) => AILMENT[s] ?? lower(s);

/** Buff names outside the Stat+Rate/Actual/Fixed pattern. */
const SPECIAL_BUFF: [RegExp, (m: RegExpExecArray, v: number) => string | null][] = [
  [/^(\w+?)MaxPlus$/, (m, v) => `${STAT[m[1]] ?? humanize(m[1])} cap +${v}%`],
  [/^(\w+?)MaxMinus$/, (m, v) => `${STAT[m[1]] ?? humanize(m[1])} cap -${v}%`],
  [/^(\w+?)DamageResistance(?:Actual|Rate)?(Plus|Minus)?$/, (m, v) => `${cap(ailment(m[1]))} damage ${m[2] === 'Minus' ? '+' : '-'}${v}%`],
  [/^(\w+?)TerminalResistance(?:Actual|Rate)?(Plus|Minus)?$/, (m, v) => `${cap(ailment(m[1]))} duration resistance ${m[2] === 'Minus' ? '-' : '+'}${v}`],
  [/^(\w+?)Resistance(?:Actual|Rate)?(Plus|Minus)?$/, (m, v) => `${cap(ailment(m[1]))} resistance ${m[2] === 'Minus' ? '-' : '+'}${v}`],
  [/^(Stun|Poison|Burn|Frozen|Darkness|Curse|Petrifaction|SpiderNet|BlowOff|KnockBack|Scratch|Launch|Flinch|Tentacle)Rate(Plus|Minus)$/,
    (m, v) => `${cap(ailment(m[1]))} chance ${m[2] === 'Minus' ? '-' : '+'}${v}%`],
  [/^AdditionalSummonType/, () => 'Can be deployed on more tile types'],
  [/^NeedBlockFixed$/, (_m, v) => `Takes ${v} block slots`],
];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Talents that only drive animation, effects or internal wiring. */
const HIDDEN_BUFF = /^(Missile|TargetType|SortConfig|HitType|Motion|DrawSize)/;
const HIDDEN_ACTION = new Set([
  'PlayCharacterEffect', 'ChangeAttackMotion', 'PlayAttack',
  'AddPlayAuraEffect', 'PlayAuraEffect', 'ResetExistenceTime', 'None', 'AddTalent',
  // counters, scoring, motions and lotteries: internal wiring of other effects
  'SpecialRange',
  'ChangeAttackMotionSkill', 'ChangeWaitMotionSkill', 'ChangeAttackMotionSkillIfAttacking', 'ChangeWaitMotionSkillIfWaiting',
  // ExternalParam does nothing in battle: it only holds a number for the skill's text
  'ChangeMoveMotionSkillIfMoving', 'ExternalParam', 'ChangeEnemyScoreMultiplier',
  'ResetAttackCount', 'ChangeBgm', 'PlayEffectByPosition', 'SummonPlayModeChange', 'TempDisablePenetrationAttackStart',
  'TempDisablePenetrationAttackEnd', 'StartFeverMode', 'SkillTimeExtensionReset',
]);

const TIMING: Record<string, string> = {
  // Block is "when hit" (被弾時 / 攻撃を受けた時 in the texts), not blocking (that is the IsBlock condition)
  Passive: '', EarlyPassive: '', Status: '', Attack: 'On attack', Block: 'When hit', Organize: 'In formation',
  PreOrganize: 'In formation', Summon: 'On deploy', Sortie: 'On sortie', Evacuate: 'On retreat', Dead: 'On death',
  Lost: 'When lost', SkillStart: 'On skill start', SkillFinish: 'On skill end', Critical: 'On critical hit',
  Heal: 'On heal', ReceivedHeal: 'When healed', BattleStart: 'At battle start', Avoidance: 'On evade',
  Destroy: 'On defeating an enemy', Revival: 'On revival', OverChargeSkillStart: 'On OC skill start',
  OverChargeSkillFinish: 'On OC skill end', ClassActionStart: 'On class action', MoveStart: 'On moving',
  FirstLaunchAttack: 'On first attack', LaunchAttack: 'On attack launch', BackAttack: 'On back attack',
  // PlayAttack / SpecialAction: carried by an attack another effect triggers, which already says when
  PlayAttack: '', SpecialAction: '', EntryPoint: 'On reaching a set point', IndomitableFinish: 'On getting back up',
  Touch: 'When tapped', EvacuateSlaveNoDestroy: 'When a token retreats', AttributeBarrierBossNonBreak: '',
  AttributeBarrierBossBreak: '', SummonMatchAtter: 'on a tile of its own element',
};

const RANGE: Record<string, string> = {
  Owner: 'Self', FriendInRange: 'Allies in range', FriendAll: 'All allies', Guest: 'Target', EnemyInRange: 'Enemies in range',
  EnemyAll: 'All enemies', OwnerToken: 'Own tokens', TokenInRange: 'Tokens in range', TokenAll: 'All tokens',
  Facility: 'Facility', FacilityAll: 'All facilities', SamePoint: 'Same tile', All: 'Everyone', InRange: 'Everyone in range',
  BossInRange: 'Bosses in range', SpecialRange: 'Special range', AlliedFormation: 'Formation',
};

/** Times in talent values and conditions tick 30 times a second (the game texts agree: 150 = 5 s, 1350 = 45 s). */
const TICKS = 30;
const LASTS_FOREVER = 9999999;
/** " for 10s"; the game's "never ends" durations (999999 ticks and up) read " permanently". */
const lasting = (t: number) => (t >= 999999 ? ' permanently' : ` for ${sec(t)}`);
const sec = (ticks: number) => (ticks >= LASTS_FOREVER ? 'until cured' : `${Math.round((ticks / TICKS) * 10) / 10}s`);
const x100 = (v: number) => `×${Math.round(v) / 100}`;
const signed = (v: number) => `${v >= 0 ? '+' : ''}${v}`;
/** damage hit type: 1 physical, 2 magic, 3 piercing (ignores defense) */
const HIT: Record<number, string> = { 1: 'physical', 2: 'magic', 3: 'piercing' };
const hit = (t: number | null) => (t && HIT[t] ? ` (${HIT[t]})` : '');

/** Tile kinds in the condition names, as element ids (green is Wind, ground is Earth). */
const TILE_ELEMENT: Record<string, number> = { none: 1, fire: 2, water: 3, green: 4, light: 5, dark: 6, ground: 7 };
const elementName = (names: EffectNames, id: number | string) => names.elementEn?.[id] ?? names.element[id] ?? String(id);

/** Comparison of a condition: '|n' (or-group) and '&' (and-group) only link conditions. */
const opOf = (o: string | undefined) => (!o || o.startsWith('|') || o === '&' ? '' : o);

/** SkillTalent / ClassActionTalent / OverChargeSkillTalent: 1 at activation, 2 while active, 3 after it ends. */
function phase(n: number, what: string): string {
  if (n === 1) return `on ${what} activation`;
  if (n === 3) return `after ${what} ends`;
  return '';
}

function condText(c: Cond, names: EffectNames): string {
  const [type, nums, opts] = c;
  const name = names.cond[type] ?? `#${type}`;
  const n = nums[0] ?? 0;
  const op = opOf(opts[0]);
  const not = op === '!';
  const yes = (a: string, b: string) => ((n ? !not : not) ? a : b);
  const list = (f: (t: number) => string) => nums.map(f).join(' / ');
  const attr = /^AttributeCountInFormation_attr(\d)$/.exec(name);
  if (attr) return `${op && op !== '!' ? op : ''} ${n} ${elementName(names, attr[1])} units in formation`.trim();
  const tiles = /^SummonPointAttribute(Count|Percent)_(\w+)$/.exec(name);
  if (tiles) {
    const el = TILE_ELEMENT[tiles[2]];
    const kind = el ? elementName(names, el) : tiles[2] === 'colored' ? 'elemental' : tiles[2];
    return `${op} ${n}${tiles[1] === 'Percent' ? '%' : ''} ${kind} tiles`.trim();
  }
  switch (name) {
    case 'SkillTalent': return phase(n, 'skill');
    case 'ClassActionTalent': return phase(n, 'class action');
    case 'OverChargeSkillTalent': return phase(n, 'OC skill');
    case 'HpRate': return `HP ${op && op !== '%' ? op : '='} ${n}%`;
    case 'ExistenceTime': return op === '%' ? `every ${sec(n)}` : `${op === '<=' || op === '<' ? 'for the first' : 'after'} ${sec(n)}`;
    case 'WaitTime': return op === '%' ? `every ${sec(n)} while waiting` : `after waiting ${sec(n)}`;
    case 'SkillTime': return `skill time ${op} ${sec(n)}`;
    case 'AttackCount': return op === '%' ? `every ${n} attacks` : `attack count ${op || '='} ${n}`;
    case 'TotalAttackCount': return op === '%' || !op ? `every ${n} attacks in total` : `total attacks ${op} ${n}`;
    case 'ContinuousAttackCount': return `consecutive attack ${op && op !== '!' ? op : ''} ${n}`.replace(/\s+/g, ' ');
    case 'DestroyCount': return op === '%' ? `every ${n} enemies defeated` : `enemies defeated ${op || '='} ${n}`;
    case 'TotalDestroyCount': return `enemies defeated in total ${op || '='} ${n}`;
    case 'TotalSkillCount': return `skills used ${op || '='} ${n}`;
    case 'RevivalCount': return `revived ${op || '='} ${n} times`;
    case 'AttackTargetCount': return `${op || ''} ${n} targets`.trim();
    case 'AllFriendCount': return `${op || ''} ${n} allies deployed`.trim();
    case 'InRangeFriendCount': return `${op || ''} ${n} allies in range`.trim();
    case 'AllEnemyCount': return `${op || ''} ${n} enemies on the field`.trim();
    case 'InRangeEnemyCount': return `${op || ''} ${n} enemies in range`.trim();
    case 'NowCost': return `cost ${op || '='} ${n}`;
    case 'RandomActivation': return `${n}% chance`;
    case 'IsBlock': return yes('while blocking', 'while not blocking');
    case 'IsSkillActivated': return yes('during skill', 'outside skill');
    case 'IsClassActionActivated': return yes('during class action', 'outside class action');
    case 'IsAwakingCompleted': return yes('when awakened', 'when not awakened');
    case 'IsPhysicalAttack': return yes('physical attacks', 'non-physical attacks');
    case 'IsMagicAttack': return yes('magic attacks', 'non-magic attacks');
    case 'IsHealAttack': return yes('healing', 'not healing');
    case 'IsMoving': return yes('while moving', 'while not moving');
    case 'IsFly': return yes('flying', 'not flying');
    case 'IsGround': return yes('ground', 'not ground');
    case 'IsBoss': return yes('bosses', 'non-bosses');
    case 'IsToken': return yes('tokens', 'non-tokens');
    case 'IsEnemy': return yes('enemies', 'not enemies');
    case 'IsFriend': return yes('allies', 'not allies');
    case 'IsBlockedByOwner': return yes('blocked by self', 'not blocked by self');
    case 'IsAttributeSameAsOwner': return yes('same element as self', 'other elements');
    case 'IsGeneralBuffDebuff': return `while under ${names.status?.[n]?.name ? `「${names.status[n].name}」` : `status #${n}`}`;
    case 'CharaId': {
      const who = list((t) => `「${names.card?.[t] ?? `#${t}`}」`);
      return not ? `except ${who}` : `${who} only`;
    }
    case 'QuestId': {
      // a quest range (>= first, <= last) names its event once: the line's conditions are deduplicated
      const ev = names.quest?.[n];
      if (ev) return `${not ? 'outside' : 'in'} the 「${ev[1]}」 event`;
      // the far end of a range is often past the event's last stage: the near end already names it
      const named = c[2][0] && /[<>]/.test(c[2][0]) && Object.keys(names.quest ?? {}).some((q) => Math.abs(Number(q) - n) < 100);
      return named ? '' : `${not ? 'outside' : 'in'} certain quests`;
    }
    case 'SpecialActionId': return n ? `with special attack #${n}` : '';
    case 'Limit': return `up to ${n} times`;
    // counters a unit keeps (Private), enemies share (Enemy) or the battle keeps: timers and tallies (ショタマター: +60 on
    // deploy, -1 a second, buffs while >= 1, the last ten seconds slow down, at 0 the unit is stunned)
    case 'PrivateGeneralCounter': case 'EnemyGeneralCounter': case 'GeneralCounter': {
      const whose = name === 'PrivateGeneralCounter' ? 'own' : name === 'EnemyGeneralCounter' ? 'enemy' : 'battle';
      const cmp = op && /[<>=]/.test(op) ? op : '=';
      return `${whose} counter ${cmp} ${n}`;
    }
    case 'TotalLimit': return `up to ${n} times in total`;
    case 'Tribe': return `${not ? 'not ' : ''}${list((t) => names.tribeEn?.[t] ?? names.tribe[t] ?? String(t))}`;
    case 'SortieTribe': return `while ${not ? 'no' : 'a'} ${list((t) => names.tribeEn?.[t] ?? names.tribe[t] ?? String(t))} is deployed`;
    case 'SortieJobSystem': return `while ${not ? 'no' : 'a'} ${list((t) => names.jobSystemEn?.[t] ?? names.jobSystem[t] ?? String(t))} class unit is deployed`;
    case 'Attribute': return `${not ? 'not ' : ''}${list((t) => elementName(names, t))} element`;
    case 'SummonPointAttr': return `${not ? 'not ' : ''}on ${list((t) => elementName(names, t))} tiles`;
    case 'TraitTag': return `${not ? 'not ' : ''}${list((t) => names.traitEn?.[t] ?? names.trait[t] ?? String(t))}`;
    case 'JobSystemId': return `${not ? 'not ' : ''}${list((t) => names.jobSystemEn?.[t] ?? names.jobSystem[t] ?? String(t))} class`;
    case 'Weather': return `${not ? 'not ' : ''}in ${list((t) => names.weather?.[t]?.[1] ?? `weather ${t}`)}`;
    case 'Gender': return `${not ? 'not ' : ''}${n === 0 ? 'male' : 'female'}`;
    case 'BlockCount': return `blocking ${op || '='} ${n}`;
    case 'MapType': return n === 1 ? 'in dungeons' : `map type ${n}`;
    default: {
      const m = /^Is(\w+)$/.exec(name);
      if (m) return yes(`vs ${lower(m[1])}`, `not ${lower(m[1])}`);
      return `${humanize(name)} ${op && op !== '%' ? op : ''} ${nums.join(', ')}`.replace(/\s+/g, ' ').trim();
    }
  }
}

/** Actions whose timing is part of what they are: damage dealt applies on attacks, damage taken when hit. */
const IMPLIED_ATTACK = new Set(['DamageUp']);
const IMPLIED_HIT = new Set(['DamageCut', 'Avoidance', 'FixedDamage', 'DamageReflection']);

/** Conditions that only wire effects together (or name a quest, a character or an internal counter). */
const SKIP_COND = new Set(['GiveTalent', 'GiveLottery', 'IsOwner',
  'SkillNo', 'EntryPoint', 'ExtraIndex', 'JobId', 'SortieChara', 'SortieOwnerToken', 'TrainingActiveCheck', 'AliasNumber',
  'GiveLotterySeriesParameter', 'TouchArea', 'QuestCategory', 'IsTutorial', 'IsScenarioPlay', 'IsNotCleared', 'Exclusive']);

/** A flat buff's third value: the stat its amount is a share of, whatever stat it changes (自身の基本攻撃力100％分最大HPが増加).
 *  1..8 are the unit's own numbers before buffs, 11..18 its current ones. */
const BASIS: Record<number, string> = {
  1: 'max HP', 2: 'base attack', 3: 'base defense', 4: 'base magic defense', 8: 'base move speed',
  11: 'current HP', 12: 'attack', 13: 'defense', 14: 'magic defense', 18: 'move speed', 300: 'max HP',
};
/** whose: the unit the share is taken from, when the line alone would not say. It is always the unit that holds the
 *  talent: the caster, or the target a talent was handed to (減少値分全味方の攻撃力を増加). */
export interface BuffExtra { basis?: number; ticks?: number | null; whose?: string; scale?: number[] }

/** A damage field: its damage, and what standing in it does (the field's own abilities). */
function fieldText(f: NonNullable<EffectNames['dfield']>[string], names: EffectNames, depth: number): string {
  const dmg = f.damageFixed ? `${f.damageFixed} damage` : `${f.damageRate}% of attack`;
  const inner = f.ability ? nestedText(f.ability, names, depth) : '';
  return `Damage field: ${dmg}${hit(f.hitType)} every ${sec(f.damageDuration)}${f.activeTime < 0 ? ' with no time limit' : ` for ${sec(f.activeTime)}`}${inner ? `; ${inner}` : ''}`;
}

/** A missile's splash in words: blastRange is a radius set like attack range; Rect and Laser add a breadth. */
export function splashText(m: [number, number, number, number] | undefined): string | null {
  if (!m) return null;
  const [shape, r, w] = m;
  switch (shape) {
    case 1: return `circle, radius ${r}`;
    case 2: return `square, ${r} from the centre`;
    case 3: return `rectangle ${r} long, ${w} wide`;
    case 4: case 7: return `cross, arms ${r} long`;
    case 5: return `line ${r} long, ${w} wide`;
    case 6: return `half circle, radius ${r}`;
    default: return null;
  }
}

/** A buff that grows to its value ([type, full at] in its third value): 100 over time on the field (ticks), 102 with
 *  damage taken (累積2万ダメージで最大), 200 as HP drops (HPが減少する程). */
function buffText(name: string, v: number, extra: BuffExtra = {}): string | null {
  const text = buffTextCore(name, v, extra);
  const [kind, full] = extra.scale ?? [];
  if (!text || kind === undefined) return text;
  if (kind === 100) return `${text} (grows over time; full after ${sec(full ?? 0)})`;
  if (kind === 102) return `${text} (grows with damage taken; full at ${(full ?? 0).toLocaleString('en')} damage)`;
  if (kind === 200) return `${text} (grows as HP drops)`;
  return text;
}

function buffTextCore(name: string, v: number, extra: BuffExtra = {}): string | null {
  if (HIDDEN_BUFF.test(name)) return null;
  for (const [re, f] of SPECIAL_BUFF) {
    const sm = re.exec(name);
    if (sm) return f(sm, v);
  }
  const m = /^(\w+?)(Rate|Actual|Fixed)(Plus|Minus)?$/.exec(name);
  if (!m) return `${humanize(name)} ${v}`;
  // regeneration ticks every second (1秒ごとに / 毎秒 in every text); a flat amount can be a share of the giver's
  // attack (2: 回復量は基本攻撃力に依存, 12: 自身の攻撃力20%分) or HP (1: 自身の基本HP5%分)
  if (m[1] === 'Regenerate' && m[3] !== 'Minus') {
    if (m[2] === 'Rate') return `Regenerates ${v}% of max HP per second`;
    const of = ({ 1: 'max HP', 2: 'base attack', 12: 'attack' } as Record<number, string>)[extra.basis ?? 0];
    return of ? `Regenerates HP equal to ${v}% of ${of} per second` : `Regenerates ${v} HP per second`;
  }
  const stat = STAT[m[1]] ?? humanize(m[1]);
  const sign = m[3] === 'Minus' ? '-' : '+';
  if (m[2] === 'Rate') return `${stat} ${sign}${v}%${extra.ticks && extra.ticks > 0 ? lasting(extra.ticks) : ''}`;
  if (m[2] === 'Actual') {
    const b = extra.basis !== undefined ? BASIS[extra.basis] : undefined;
    const whose = extra.whose ?? '';
    const time = extra.ticks && extra.ticks > 0 ? lasting(extra.ticks) : '';
    return b ? `${stat} ${sign}${v}% of ${whose}${b}${time}` : `${stat} ${sign}${v}${time}`;
  }
  if (m[1] === 'TargetCount' && v === 0) return 'Does not attack';
  return `${stat} = ${v < 0 ? 'all' : v}`;
}

/** Ailments an action inflicts: what each value is (chance %, duration in ticks, power), read from the game texts. */
const INFLICT: Record<string, { label: string; args: ('chance' | 'time' | 'power' | 'buildup' | 'distance')[] }> = {
  AddStun: { label: 'Stun', args: ['buildup', 'time'] },
  AddPoison: { label: 'Poison', args: ['chance', 'power', 'time'] },
  AddBurn: { label: 'Burn', args: ['chance', 'power', 'time'] },
  AddFrozen: { label: 'Freeze', args: ['chance', 'time'] },
  AddPetrifaction: { label: 'Petrify', args: ['chance', 'time'] },
  AddDarkness: { label: 'Darkness', args: ['chance', 'power', 'time'] },
  AddLaunch: { label: 'Launch', args: ['chance', 'time'] },
  AddFlinch: { label: 'Flinch', args: ['chance', 'time'] },
  AddScratch: { label: 'Scratch', args: ['chance', 'time'] },
  AddSpiderNet: { label: 'Spider web', args: ['power'] },
  AddBlowOff: { label: 'Blow away', args: ['chance'] },
  AddKnockBack: { label: 'Knock back', args: ['distance'] },
  AddBind: { label: 'Cannot move', args: ['time'] },
  AddTentacle: { label: 'Held by tentacles', args: ['time'] },
};

function inflictText(kind: { label: string; args: string[] }, p: (i: number) => number | null): string {
  const parts: string[] = [];
  kind.args.forEach((arg, i) => {
    const v = p(i);
    if (v === null) return;
    if (arg === 'chance') parts.push(`${v}% chance`);
    else if (arg === 'time') { if (v > 0) parts.push(sec(v)); }
    else if (arg === 'buildup') parts.push(`buildup ${v}`);
    else if (arg === 'power') parts.push(`power ${v}`);
    else if (arg === 'distance') parts.push(`distance ${v}`);
  });
  return parts.length ? `${kind.label} (${parts.join(', ')})` : kind.label;
}

/** A nested definition's effects as one line ("Poison (40% chance); Attack -10%"). */
function nestedText(def: NestedFx | undefined, names: EffectNames, depth: number): string {
  if (!def || depth > 2) return '';
  return effectsOf(def.talents, def.fx, names, undefined, undefined, depth + 1)
    .map((e) => [e.text, e.when].filter(Boolean).join(', ')).join('; ');
}

function actionText(name: string, p: (i: number) => number | null, names: EffectNames, depth: number, rangeName = ''): string | null {
  // a token's own effects (its battle card's tribe and class abilities), once: not inside another token's
  const tokenFx = (id: number) => {
    const inner = depth < 1 ? nestedText(names.tokenFx?.[id], names, depth) : '';
    return inner ? ` (the token: ${inner})` : '';
  };
  if (HIDDEN_ACTION.has(name)) return null;
  const a = p(0) ?? 0;
  const b = p(1);
  const kind = INFLICT[name];
  if (kind) return inflictText(kind, p);
  switch (name) {
    case 'AddCurse': {
      const curse = nestedText(names.curse?.[a], names, depth);
      const t = p(2);
      return `Curse (${[b !== null ? `${b}% chance` : '', t ? sec(t) : ''].filter(Boolean).join(', ')})${curse ? `: ${curse}` : ''}`;
    }
    case 'DamageUp': return `Damage dealt ${x100(a)}`;
    case 'HealUp': return `Healing done ${x100(a)}`;
    case 'DamageCut': return `Damage taken ${x100(a)}`;
    case 'HealCut': return `Healing received ${x100(a)}`;
    case 'DamageDrain': return `Drain ${a}% of damage dealt`;
    case 'DamageReflection': return `Reflects damage equal to ${a}% of the attacker's attack`;
    case 'Avoidance': return `Evades attacks (${a}% chance)`;
    case 'IgnoreAvoidance': return a < 0 ? 'Ignores evasion' : `Ignores ${a}% of evasion`;
    case 'ChangeEvacuateRate': return `Retreat refund ${a}%`;
    case 'AddCost': return `Cost ${signed(a)}`;
    case 'DestroyGetCost': return `Cost +${a} per enemy defeated`;
    case 'CostRecoverySpeedChange': return `Cost recovery speed ${signed(a)}%`;
    case 'Hate': return 'Draws enemy attacks';
    case 'DirectAttackRate': case 'DirectAttackRateIgnoreAbility': {
      // value 3: 1 = of max HP, 0 = of current HP (unset: the texts only say "HP"); hit type 4 heals instead
      const of = p(3) === 1 ? 'max HP' : p(3) === 0 ? 'current HP' : 'HP';
      const extra = name.endsWith('IgnoreAbility') ? ', ignores abilities' : '';
      if (b !== 4 && a >= 1000 && p(3) === 1) return 'Defeated instantly';
      return b === 4 ? `Heal ${a}% of ${of}` : `Damage equal to ${a}% of ${of}${hit(b)}${extra}`;
    }
    // hit type 4 heals instead of hurting
    case 'DirectAttackPower': case 'DirectAttackPowerEnableAttacker': return b === 4 ? `Heal ${a}% of attack` : `Damage equal to ${a}% of attack${hit(b)}`;
    case 'DirectAttackActual': return b === 4 ? `Heal ${a}` : a >= LASTS_FOREVER / 10 ? 'Defeated instantly' : `${a} damage${hit(b)}`;
    case 'DirectAttackActualIgnoreAbility': return a >= LASTS_FOREVER / 10 ? 'Defeated instantly' : `${a} damage${hit(b)}, ignores abilities`;
    // the healer's own stats (TalentActionDirectHeal.CalcValue reads the owner)
    case 'DirectHeal': return b === 1 ? `Heal ${a}% of own max HP` : b === 2 ? `Heal ${a}% of own attack` : `Heal ${a}`;
    case 'FixedHeal': return `Healing received fixed at ${a}`;
    case 'AttackRateHeal': return `Heals ${a}% of max HP on attack${b !== null && b < 100 ? ` (${b}% chance)` : ''}`;
    case 'AddBarrier': return a === 1 ? `Barrier: ${b}% of max HP` : a === 2 ? `Barrier: ${b}% of base attack` : `Barrier (${b ?? a})`;
    case 'ModeChange': return names.form?.[a] ? `Changes form to 「${names.form[a]}」` : 'Changes form';
    // both open a wave of the stage's map; the stage's Waves tab says which enemies come
    case 'SummonSlave': case 'OpenEntryGroup': return 'Calls in reinforcements';
    case 'SetCharacterSpecialAction': return specialText(a, names, depth);
    case 'TokenSummon': return `Summons ${names.token?.[a] ? `「${names.token[a]}」` : 'a token'}${tokenFx(a)}`;
    case 'TokenSummonTypeSummon': return `Summons ${b && b > 1 ? `${b} × ` : ''}${names.token?.[a] ? `「${names.token[a]}」` : 'a token'}${tokenFx(a)}`;
    case 'TokenOwner': return `Commands ${names.token?.[a] ? `「${names.token[a]}」` : ''} tokens`.replace(/\s+/g, ' ') + tokenFx(a);
    case 'TokenStockIncrease': return `Token stock ${signed(a)}`;
    case 'ReSortie': return 'Can redeploy';
    case 'PenetrationAttack': return 'Also hits ground enemies near the target';
    case 'ExchangePointAttr': case 'ExchangePointAttrDead': {
      // the talent's range says which tiles: its own (Owner), in range, or anywhere on the map (All); a count picks at random
      const area = rangeName === 'All' ? 'anywhere on the map' : 'in range';
      const where = b === null || b === 0 ? (rangeName === 'Owner' ? 'its own tile' : `the tiles ${area}`)
        : b < 0 ? `every tile ${area}` : `${b} random tile${b > 1 ? 's' : ''}${rangeName === 'Owner' ? '' : ` ${area}`}`;
      return `Turns ${where} to ${elementName(names, a)}`;
    }
    case 'AwakeAttrAbility': return `Counts as deployed on ${elementName(names, a)} tiles`;
    case 'ChangeAttr': return `Element becomes ${elementName(names, a)}`;
    case 'ChangeMatchAtterBuff': return `Same-element tile bonus ${x100(a)}`;
    case 'ChangeWeather': {
      const w = names.weather?.[a];
      const t = p(2);
      const fx = nestedText(names.weatherFx?.[b ?? 0], names, depth) || names.weatherFx?.[b ?? 0]?.text;
      return `Weather: ${w ? w[1] : `#${a}`}${t ? lasting(t) : ''}${fx ? ` (${fx})` : ''}`;
    }
    case 'SkillWaitTimeShortening': return a >= 999999 ? 'Skill ready at once' : `Skill wait -${sec(a)}`;
    case 'SkillWaitTimeExtension': return `Skill wait +${sec(a)}`;
    case 'ReSortieTimeShortening': return `Redeploy wait -${a}%`;
    case 'RapidFire': return `Attacks fire ${a} shots`;
    case 'MultiShot': return `${a >= 99 ? 'Hits every target' : `Hits ${a} targets`}${b !== null && b < 100 ? ` (${b}% chance)` : ''}`;
    case 'AdditionalAttack': return `Up to ${a} extra attacks (${b ?? 100}% chance each)`;
    case 'ChangeHitType': return a === 3 ? `Ignores defense (${b ?? 100}% chance)` : `Attack type changes (${b ?? 100}% chance)`;
    case 'Indomitable': {
      const times = b !== null && b < 999 ? `, ${b === 1 ? 'once' : `up to ${b} times`}` : '';
      return `Indomitable: at 0 HP recovers over ${sec(a)} instead of dying${times}`;
    }
    case 'Immortal': return 'HP does not drop below 1';
    case 'PlusPrivateGeneralCounter': return `Own counter +${a}`;
    case 'MinusPrivateGeneralCounter': return `Own counter -${a}`;
    case 'ResetPrivateGeneralCounter': return 'Own counter reset';
    case 'PlusEnemyGeneralCounter': return `Enemy counter +${a}`;
    case 'MinusEnemyGeneralCounter': return `Enemy counter -${a}`;
    case 'ResetEnemyGeneralCounter': return 'Enemy counter reset';
    case 'ResetGeneralCounter': return 'Battle counter reset';
    // ChangeHP [HP %]: sets HP to that share (0 = defeated); the trigger says when ("HP <= 10%", not on bosses)
    case 'ChangeHP': return a === 0 ? 'Defeated instantly' : `HP set to ${a}%`;
    case 'Revival': return `Revives ${b && b > 1 ? `${b} times` : 'once'} at ${a}% HP`;
    case 'AddClassActionPoint': return `ACT gauge +${a}%`;
    case 'DamageField': {
      const f = names.dfield?.[a];
      if (!f) return 'Creates a damage field';
      return fieldText(f, names, depth);
    }
    case 'BuffField': {
      const inner = nestedText(names.field?.[a], names, depth);
      return `Field${b ? ` (${sec(b)})` : ''}${inner ? `: ${inner}` : ''}`;
    }
    case 'AddGeneralBuffDebuff': case 'AddGeneralBuffDebuff2': {
      const s = names.status?.[a];
      if (!s) return 'Applies a special status';
      const inner = nestedText(s, names, depth);
      // a status whose effects are all internal (effect playback, counters) is wiring, not an effect
      if (!inner && s.fx.length) return null;
      return `「${s.name ?? a}」${s.duration && s.duration > 0 ? ` (${sec(s.duration)})` : ''}: ${inner || s.text || ''}`.replace(/: $/, '');
    }
    case 'RemoveGeneralBuffDebuff': return `Removes ${names.status?.[a]?.name ? `「${names.status[a].name}」` : 'a special status'}`;
    case 'SortieExemption': return 'Does not count toward the unit limit';
    case 'FixedDamage': return `Damage taken fixed at ${a}`;
    case 'AttackLockOnTarget': return 'Keeps attacking the same target';
    case 'DamageTakeOver': return `Takes ${a}% of allies' damage`;
    case 'HealCoreLife': return `Life ${signed(a)}`;
    case 'MovableSkill': return 'Skill keeps running while moving';
    case 'KeepOutSummonPoint': return 'Blocks deployment on tiles';
    case 'ChangeSkill': return `Next skill becomes ${names.skillName?.[a] ? `「${names.skillName[a]}」` : 'another skill'}`;
    case 'SkillRandom': return `${a}% chance: ${names.skillName?.[b ?? 0] ? `「${names.skillName[b ?? 0]}」` : 'another skill'}`;
    case 'Doppelganger': return `Turns into a random formation member at ${a}% of their stats`;
    case 'MissileReflection': return `Reflects ${b ?? 0}% of ranged damage taken`;
    case 'AttributeBarrierBoss': return 'Element barrier';
    case 'SkillTimeExtension': return `Skill duration +${sec(a)}`;
    default: return humanize(name) + (a ? ` (${a})` : '');
  }
}

/** One of a boss's own attacks: the windup its warning marker shows, who it hits, the damage, the area, and what rides
 *  on the hits. */
function specialText(id: number, names: EffectNames, depth: number): string | null {
  const s = names.special?.[id];
  if (!s) return null;
  const [type, wait, rate, fixed, targets, hitType, shape, range, breadth, active, period, offset, hits = 1, beams = 0] = s.a;
  if (type === 8) return 'Calls in reinforcements';
  if (type === 9) return 'Revives its reinforcements';
  if (type === 10) return null; // sets a counter for its other effects
  const many = targets < 0 || targets >= 99;
  const at = ({
    // aimed attacks look at every unit on the map, not only those in range, in the enemy's target order
    1: 'its first target at any range', 2: 'the position of its first target at any range', 3: offset ? 'the area in front of it' : 'the area around it', 4: 'a fixed spot on the map',
    5: many ? 'everyone in its range' : targets > 1 ? `up to ${targets} targets in its range` : targets === 1 ? 'one target in its range' : 'its range', 6: 'everyone on the map', 7: 'a line across the map',
  } as Record<number, string>)[type];
  if (!at) return null;
  const splash = type === 6 || type === 7 ? null : splashText([shape, range, breadth, 0]);
  const amount = fixed > 0 ? `${fixed} damage${hit(hitType)}` : rate > 0 ? `${rate}% of attack${hit(hitType)}` : '';
  const parts = [
    hitType === 4 && amount ? `heals ${amount.replace(' damage', '')}` : amount || 'no damage of its own',
    hits > 1 ? `${hits} hits${type === 5 && targets !== 1 || type === 6 ? ' each' : ''}` : '',
    beams > 1 ? `${beams} beams` : '',
    active > 0 && period > 0 ? `every ${sec(period)} for ${sec(active)}` : '',
    splash && range > 1 ? splash : '',
    wait > 0 ? `${sec(wait)} windup` : '',
  ].filter(Boolean).join(', ');
  const rides = [
    s.fx && s.talents ? nestedText({ talents: s.talents, fx: s.fx }, names, depth).replace(/, On attack/g, '') : '',
    ...(s.fields ?? []).map((f) => names.dfield?.[f]).filter((f) => !!f).map((f) => fieldText(f!, names, depth)),
  ].filter(Boolean).join('; ');
  return `Special attack #${id} on ${at} (${parts})${rides ? `: ${rides}` : ''}`;
}

/** The options of a lottery, with their chances: GiveLottery [weight] starts an option, and talents without a weight
 *  belong to the option before them. Options that do nothing are left out. */
function lotteryOptions(def: NestedFx | undefined, names: EffectNames, depth: number): { chance: number; line: EffectLine }[] {
  if (!def || depth > 2) return [];
  const groups: { weight: number; at: number[] }[] = [];
  def.fx.forEach((f, i) => {
    const w = [...f[3], ...f[4]].find((c) => names.cond[c[0]] === 'GiveLottery')?.[1][0] ?? 0;
    if (w > 0) groups.push({ weight: w, at: [i] });
    else groups[groups.length - 1]?.at.push(i);
  });
  const total = groups.reduce((n, g) => n + g.weight, 0);
  return groups.flatMap((g) => effectsOf(g.at.map((i) => def.talents[i]), g.at.map((i) => def.fx[i]), names, undefined, undefined, depth + 1)
    .filter((l) => l.amount !== 0).map((line) => ({ chance: Math.round((g.weight / total) * 1000) / 10, line })));
}

/** 501..528: states set on the unit (510 skills sealed, 519 cannot be healed);
 *  901..914: ailment immunities (battle ailment order).
 *  Matched against the game's texts.
 *  502's value is how long the enemy stops, in ticks (15 = 0.5 s, 90 = 3 s). */
const AILMENTS = ['stun', 'petrification', 'spider web', 'poison', 'blow-away', 'knock-back', 'tentacle', 'burn', 'scratch',
  'freeze', 'darkness', 'curse', 'launch', 'flinch'];
function statusText(id: number, v: number): string | null {
  if (id >= 901 && id <= 914) return `Immune to ${AILMENTS[id - 901]}`;
  switch (id) {
    case 501: return 'Paralysed';
    case 502: return v > 0 ? `Stops enemies for ${sec(v)}` : 'Stops enemies briefly';
    case 503: return 'Flying';
    case 504: return 'Covert: not targeted by ranged attacks';
    case 505: return 'Draws enemy attacks';
    case 506: return 'Hit stop';
    case 508: return 'Confused';
    case 509: return 'Charmed';
    case 510: return 'Skills sealed';
    case 511: return 'Knocked down';
    case 519: return 'Cannot be healed';
    case 520: return 'Cannot receive buffs';
    default: return null;
  }
}

/** A line for n identical talents: n hits of damage; an ailment rolled n times (the chance of at least one hit),
 *  or its buildup added n times. A sure or instant effect stays as it is. */
function repeated(text: string, n: number, damage: boolean): string {
  if (/^Defeated instantly/.test(text) || Number(text.match(NUM)?.[0]) >= 999999) return text;
  if (damage) return `${text}, ${n} hits`;
  const chance = /(\d+(?:\.\d+)?)% chance/.exec(text);
  if (chance) {
    const c = Number(chance[1]);
    if (c >= 100) return text;
    const all = Math.round((1 - (1 - c / 100) ** n) * 1000) / 10;
    return text.replace(chance[0], `${c}% chance, rolled ${n} times: ${all}% overall`);
  }
  return `${text}, ${n} times`;
}

/** Actions whose identical copies add up (more damage, another ailment roll and buildup). */
const REPEAT_STACKS = /^(DirectAttack|Add(?!Talent|GeneralBuffDebuff))/;

/** One readable line per visible talent of a skill or ability, at a skill level (abilities: as listed). */
export function effectsOf(talents: TalentParams, fx: Fx[] | undefined, names: EffectNames, level?: number, skill?: SkillDef, depth = 0): EffectLine[] {
  if (!fx) return [];
  const [rate, addRate] = skill && level !== undefined ? skillRates(skill, level) : [0, 0];
  const out: EffectLine[] = [];
  const tileRepeats = new Map<EffectLine, number>();
  // AddTalent [n] hands talent group n (the talents with condition GiveTalent n) to its own targets: those talents
  // then act as the targets' effects ("enemies in range deal ×0.65 damage"), under the giver's conditions
  const giveTalent = Number(Object.entries(names.cond).find(([, v]) => v === 'GiveTalent')?.[0]);
  const givers = new Map<number, Fx>();
  fx.forEach((f, i) => {
    if (names.action[f[0]] === 'AddTalent') givers.set(talentValue(talents[i], 0, 0, rate, addRate) ?? 0, f);
  });
  // identical talents (same effect, conditions and values) each run: "2回" damage is two identical damage talents
  // (魔王の暴虐), a 6-hit volley six (セーラー服とガトリング), and each ailment copy rolls and adds its buildup again.
  // Settings ("Fixed"), switches and instant defeat do not add up; those repeats show once.
  const same = fx.map((f, i) => JSON.stringify([f, talents[i]]));
  fx.forEach(([id, timing, range, trigOwn, act], i) => {
    const stacks = REPEAT_STACKS.test(names.action[id] ?? '');
    if (stacks && same.indexOf(same[i]) !== i) return;
    const given = [...trigOwn, ...act].find((c) => c[0] === giveTalent && givers.has(c[1][0] ?? 0));
    const giver = given ? givers.get(given[1][0] ?? 0) : undefined;
    const trig = giver ? [...giver[3], ...giver[4], ...trigOwn] : trigOwn;
    // a handed-over talent acts on its holder (the target); Guest is whoever hits the holder, and when the talent
    // only fires for this character (CharaId) that is the giver itself: "hits take 2% of the target's attack"
    const ownHits = !!giver && act.some((c) => names.cond[c[0]] === 'CharaId');
    const guest = !!giver && names.range[range] === 'Guest';
    if (giver) range = guest && ownHits ? Number(Object.entries(names.range).find(([, v]) => v === 'Owner')?.[0]) : giver[2];
    const p = (k: number) => talentValue(talents[i], k, 0, rate, addRate);
    if (names.action[id] === 'AddTalentLottery') {
      // the roll's timing and conditions say when; each option says what, and may add its own conditions
      const own = [TIMING[names.timing[timing] ?? ''], ...[...trig, ...act].filter((c) => !SKIP_COND.has(names.cond[c[0]] ?? '')).map((c) => condText(c, names))].filter(Boolean);
      const options: { chance: number; line: EffectLine; n: number }[] = [];
      for (const o of lotteryOptions(names.lottery?.[p(0) ?? 0], names, depth)) {
        // options that read the same (each calls its own wave) are one line with their chances added up
        const same = options.find((x) => x.line.text === o.line.text && x.line.when === o.line.when && x.line.who === o.line.who);
        if (same) { same.chance = Math.round((same.chance + o.chance) * 10) / 10; same.n += 1; } else options.push({ ...o, n: 1 });
      }
      for (const { chance, line, n } of options) {
        const what = n > 1 && line.text === 'Calls in reinforcements' ? `${line.text} (one of ${n} waves)` : line.text;
        const text = chance >= 99.8 ? what : `${chance}% chance: ${what}`;
        const when = [...new Set([...own, ...(line.when?.split(', ') ?? [])])].join(', ');
        if (!out.some((o) => o.text === text && o.when === (when || undefined))) out.push({ ...line, text, key: text.replace(NUM, 'N'), amount: chance, ...(when ? { when } : {}) });
      }
      return;
    }
    const selfOnly = names.range[fx[i][2]] === 'Owner' && !ownHits;
    let text: string | null;
    if (id <= 500 && names.buff[id] === 'MissileFixed') {
      // a changed missile matters when it splashes (攻撃範囲が拡大 / 範囲攻撃になる); a single-target one is only a look
      const splash = splashText(names.missile?.[p(0) ?? 0]);
      // and a missile that leaves a damage field where it lands (疾風ノ輪舞: 30% of attack, defense -10, slowed)
      const fields = (names.missileField?.[p(0) ?? 0] ?? []).map((id) => names.dfield?.[id]).filter((f) => !!f)
        .map((f) => fieldText(f!, names, 0));
      text = [splash ? `Attack splashes: ${splash}` : '', ...fields.map((f) => `Landing leaves a ${f[0].toLowerCase()}${f.slice(1)}`)]
        .filter(Boolean).join('; ') || null;
    } else if (id <= 500) {
      const basis = talents[i]?.[0]?.[2];
      text = names.buff[id] ? buffText(names.buff[id], p(0) ?? 0, {
        basis: basis?.length === 1 ? basis[0] : undefined, scale: basis?.length === 2 ? basis : undefined, ticks: p(1),
        // a handed-over talent reads its holder's stats, unless it only changes that holder itself
        whose: giver && names.range[giver[2]] !== 'Owner' ? (selfOnly ? '' : "the target's ")
          : names.range[range] !== 'Owner' ? 'own ' : '',
      }) : null;
    }
    else text = statusText(id, p(0) ?? 0) ?? (names.action[id] ? actionText(names.action[id], p, names, depth, names.range[range]) : null);
    if (!text) return;
    const reps = stacks ? same.filter((s) => s === same[i]).length : 1;
    if (reps > 1) text = repeated(text, reps, /^DirectAttack/.test(names.action[id] ?? ''));
    // conditions sharing an or-group option ('|1') are alternatives: "on Water tiles or on Wind tiles"
    const conds: string[] = [];
    const groups = new Map<string, number>();
    for (const c of [...trig, ...act]) {
      if (SKIP_COND.has(names.cond[c[0]] ?? '')) continue;
      // a talent handed to a target that fires only for the giver's own hits: "On attack" already says so
      if (ownHits && names.cond[c[0]] === 'CharaId') continue;
      const text = condText(c, names);
      if (!text) continue;
      const g = c[2][0]?.startsWith('|') ? c[2][0] : null;
      if (g && groups.has(g)) conds[groups.get(g)!] += ` or ${text}`;
      else { if (g) groups.set(g, conds.length); conds.push(text); }
    }
    for (let k = 0; k < conds.length; k++) {
      const m = /^(\w+ counter) >= (\d+)$/.exec(conds[k]);
      const j = m ? conds.indexOf(`${m[1]} <= ${m[2]}`) : -1;
      if (m && j >= 0) { conds[k] = `${m[1]} = ${m[2]}`; conds.splice(j, 1); }
    }
    const timingName = names.timing[timing] ?? '';
    // a damage modifier works on attacks / on being hit by nature: saying so is not a condition
    const implied = (timingName === 'Attack' && IMPLIED_ATTACK.has(names.action[id] ?? ''))
      || (timingName === 'Block' && IMPLIED_HIT.has(names.action[id] ?? ''));
    const t = implied ? '' : ownHits && timingName === 'Block' ? 'On attack' : TIMING[timingName] ?? humanize(timingName);
    let when = [...new Set([t, ...conds].filter(Boolean))].join(', ');
    // tile changes act on tiles, not on the units the range would name
    let who = /^ExchangePointAttr/.test(names.action[id] ?? '') ? undefined : RANGE[names.range[range] ?? ''];
    // a talent handed to every matching ally that only counts for one character (紅の大太刀: each Yokai deployed gives
    // ココノハ +12% attack): that character gets it once per holder
    const only = giver && ownHits && !guest ? act.find((c) => names.cond[c[0]] === 'CharaId') : undefined;
    if (only && giver && names.range[giver[2]] !== 'Owner') {
      const per = giver[4].map((c) => condText(c, names)).filter(Boolean);
      const among = (RANGE[names.range[giver[2]] ?? ''] ?? 'allies').toLowerCase();
      const rest = when.split(', ').filter((x) => x && !per.includes(x));
      when = [`for each ${per.length ? `${per.join(', ')} among ` : ''}${among}`, ...rest].join(', ');
      who = condText(only, names).replace(/ only$/, '');
    }
    const first = text.match(NUM)?.[0];
    // the same line twice (one talent per class rank or per counter step) shows once; a repeated tile change is
    // one more tile each time (機能発動: three 1-tile talents per element)
    const twin = out.find((o) => o.text === text && o.when === (when || undefined) && o.who === (who && who !== 'Self' ? who : undefined));
    if (twin) {
      if (/^ExchangePointAttr/.test(names.action[id] ?? '')) tileRepeats.set(twin, (tileRepeats.get(twin) ?? 1) + 1);
      return;
    }
    out.push({
      text, key: text.replace(NUM, 'N'), amount: first !== undefined ? Number(first) : null,
      ...(when ? { when } : {}), ...(who && who !== 'Self' ? { who } : {}),
    });
  });
  for (const [line, n] of tileRepeats) {
    line.text = line.text.replace(/^Turns (\d+) random tiles?/, (_, k) => `Turns ${Number(k) * n} random tiles`);
    line.key = line.text.replace(NUM, 'N');
  }
  // tile changes merged across elements: the count is per element, and they run one after another; each picks from
  // all the tiles again (skipping only tiles already that element), so a later one can repaint an earlier one's tile
  return mergeElements(mergeAlternatives(out), names).map((l) => (/^Turns .* to [^/]+ \/ /.test(l.text)
    ? { ...l, text: `${l.text.replace(/ to (?=[^/]+ \/ )/, ' to each of ')}, in turn (a later change can repaint an earlier one)` } : l));
}

/** A skill's lines, with the bonuses its ability or tokens add while it runs ("also"). */
export function skillEffects(skill: SkillDef, names: EffectNames, level: number): EffectLine[] {
  const also = (skill.also ?? []).flatMap((x) => {
    const per = x.per === 'hit' ? 'for each enemy hit, stacks' : `for each 「${names.token?.[x.token ?? 0] ?? ''}」 summoned in the battle`;
    // the trigger itself ("On attack") is what "for each enemy hit" says
    return effectsOf(x.talents, x.fx, names).map((l) => ({ ...l, when: [per, l.when?.replace(/^On attack(, |$)/, '')].filter(Boolean).join(', ') }));
  });
  return [...effectsOf(skill.talents, skill.fx, names, level, skill), ...also];
}

/** Lines that differ only by one element name, wherever it appears ("Range +50, Fire element, on Fire tiles" for
 *  each element), become one line listing the elements; later mentions in the conditions read "matching". */
function mergeElements(lines: EffectLine[], names: EffectNames): EffectLine[] {
  const els = Object.values(names.elementEn ?? {}).filter(Boolean);
  if (!els.length) return lines;
  const re = new RegExp(`\\b(${els.join('|')})\\b`, 'g');
  const groups = new Map<string, { line: EffectLine; list: string[]; inText: boolean }>();
  const out: (EffectLine | string)[] = [];
  for (const line of lines) {
    const found = new Set([...`${line.text} | ${line.when ?? ''}`.matchAll(re)].map((m) => m[1]));
    if (found.size !== 1) { out.push(line); continue; }
    const [el] = found;
    const sub = (x: string) => x.replace(re, '{E}');
    const key = `${sub(line.text)}§${sub(line.when ?? '')}§${line.who ?? ''}`;
    const g = groups.get(key);
    if (g) { if (!g.list.includes(el)) g.list.push(el); continue; }
    groups.set(key, { line, list: [el], inText: re.test(line.text) });
    re.lastIndex = 0;
    out.push(key);
  }
  return out.map((x) => {
    if (typeof x !== 'string') return x;
    const { line, list, inText } = groups.get(x)!;
    if (list.length === 1) return line;
    const all = list.join(' / ');
    let first = !inText;
    const when = line.when?.replace(re, () => { if (first) { first = false; return all; } return 'matching'; });
    const text = inText ? line.text.replace(re, all) : line.text;
    return { ...line, text, key: text.replace(NUM, 'N'), ...(when ? { when } : {}) };
  });
}

/** Lines with the same effect whose conditions differ in one place only ("6+ Fire units", "6+ Water units")
 *  become one line listing the alternatives ("6+ Fire / Water units"). */
function mergeAlternatives(lines: EffectLine[]): EffectLine[] {
  const out: EffectLine[] = [];
  const stacks = new Map<EffectLine, number>();
  for (const line of lines) {
    const parts = (line.when ?? '').split(', ');
    const twin = out.find((o) => {
      if (o.text !== line.text || o.who !== line.who || !o.when || !line.when) return false;
      const op = o.when.split(', ');
      return op.length === parts.length && op.filter((x, i) => x !== parts[i]).length === 1;
    });
    if (!twin) { out.push({ ...line }); continue; }
    const tp = twin.when!.split(', ');
    const i = tp.findIndex((x, k) => x !== parts[k]);
    const [a, b] = [tp[i], parts[i]];
    // keep the shared words once: ">= 6 Fire units in formation" + ">= 6 Water units in formation" -> ">= 6 Fire / Water units in formation"
    const aw = a.split(' '); const bw = b.split(' ');
    let pre = 0; while (pre < aw.length && pre < bw.length && aw[pre] === bw[pre]) pre++;
    let suf = 0; while (suf < aw.length - pre && suf < bw.length - pre && aw[aw.length - 1 - suf] === bw[bw.length - 1 - suf]) suf++;
    const mid = (w: string[]) => w.slice(pre, w.length - suf).join(' ');
    tp[i] = [...aw.slice(0, pre), `${mid(aw)} / ${mid(bw)}`, ...aw.slice(aw.length - suf)].join(' ');
    twin.when = tp.join(', ');
    // count conditions ("≥1 Fire units in formation", "≥1 Water tiles") can all hold at once: the lines add up
    if (/^>=? /.test(a) && /^>=? /.test(b)) stacks.set(twin, (stacks.get(twin) ?? 1) + 1);
  }
  for (const [line, n] of stacks) {
    const m = /([-+]?)(\d+(?:\.\d+)?)(%?)/.exec(line.text);
    if (!m || /×/.test(line.text)) continue;
    const total = `${m[1]}${+(Number(m[2]) * n).toFixed(2)}${m[3]}`;
    line.text = `${line.text} for each that holds (up to ${total})`;
    line.key = line.text.replace(NUM, 'N');
  }
  return out;
}
