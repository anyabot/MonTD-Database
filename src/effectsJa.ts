// Japanese wording for the decoded effect lines (effects.ts writes them in English, which the Buffs page and the
// search also read as data). Japanese pages put each line, receiver and condition through these rules; a line no
// rule words fully stays English. On Japanese pages the names inside the lines (elements, tribes, classes, units)
// are already the game's own.
import { JA } from './i18n';

const N = String.raw`(-?\d+(?:\.\d+)?)`;
const SIGNED = String.raw`([+-]?\d+(?:\.\d+)?)`;
/** Names already in Japanese on Japanese pages, maybe a " / " list. */
const NAMES = String.raw`([^A-Za-z/]+?(?: / [^A-Za-z/]+?)*)`;

/** Stat names as the game words them. */
const STAT: Record<string, string> = {
  'Attack': '攻撃力', 'Defense': '物理防御', 'Magic defense': '魔法防御', 'Max HP': '最大HP', 'Range': '射程',
  'Attack speed': '攻撃速度', 'Attack interval': '攻撃間隔', 'Move speed': '移動速度', 'Critical rate': 'クリティカル率',
  'Critical damage': 'クリティカルダメージ', 'Critical damage cap': 'クリティカルダメージ上限', 'Critical rate cap': 'クリティカル率上限',
  'Critical damage taken': '被クリティカルダメージ', 'Cost recovery speed': 'コスト回復速度', 'Deploy cost': '配置コスト', 'Cost': 'コスト',
  'ACT gauge': 'ACTゲージ', 'Attack count': '攻撃回数', 'Block': 'ブロック数', 'Targets': '攻撃対象数', 'Move cost': '移動コスト',
  'Damage over time': '継続ダメージ', 'Aggro': '狙われやすさ', 'Ranged aggro': '遠距離攻撃の狙われやすさ', 'Reflect rate': '反射率',
  'Skill duration': 'スキル効果時間', 'Skill wait': 'スキル再使用時間', 'First skill wait': '初回スキル待機時間', 'Redeploy wait': '再配置時間',
  'Retreat refund': '撤退時のコスト返還', 'Token stock': 'トークン所持数', 'Life': 'ライフ', 'Damage dealt': '与ダメージ', 'Healing done': '与える回復量',
  'Damage taken': '被ダメージ', 'Healing received': '被回復量', 'Poison damage': '毒ダメージ', 'Same-element tile bonus': '同属性マスボーナス',
  'Healing cap': '回復上限',
};

/** Ailments (chance, resistance, immunity, "vs"). */
const AIL: Record<string, string> = {
  stun: 'スタン', poison: '毒', burn: '火傷', freeze: '凍結', frozen: '凍結', petrification: '石化', petrifaction: '石化', petrify: '石化', darkness: '暗闇',
  launch: '打ち上げ', flinch: '怯み', scratch: '裂傷', 'blow-away': '吹き飛ばし', 'blow away': '吹き飛ばし', 'knock-back': 'ノックバック',
  curse: '呪詛', tentacle: '触手', 'spider net': '蜘蛛の巣', 'spider web': '蜘蛛の巣', indomitable: '不屈', 'ignore attack': '無視攻撃',
  'fever mode': 'フィーバーモード', 'wait motion': '待機モーション', 'summon near': '近接マス配置', 'summon far': '遠距離マス配置',
  'summon all': '全マス配置', 'owner token': '持ち主のトークン',
  'attack interval up': '攻撃間隔増加', 'attack speed down': '攻撃速度低下',
};
const ail = (s: string) => AIL[s.toLowerCase()];

/** "X / Y" lists inside a capture: 火 / 水 -> 火・水. */
const dot = (s: string) => s.replace(/ \/ /g, '・');
const sec = (n: string) => `${n}秒`;

/** "of base attack" bases: Attack +20% of base attack -> 攻撃力+基本攻撃力の20%. */
const BASIS: Record<string, string> = {
  'attack': '攻撃力', 'base attack': '基本攻撃力', 'own attack': '自身の攻撃力', 'own max HP': '自身の最大HP', 'own base attack': '自身の基本攻撃力', 'max HP': '最大HP',
  'current HP': '現在HP', 'HP': 'HP', 'defense': '物理防御', 'base defense': '基本物理防御',
  'own base defense': '自身の基本物理防御', 'base magic defense': '基本魔法防御', 'own base magic defense': '自身の基本魔法防御',
  "the target's attack": '対象の攻撃力', "the target's base attack": '対象の基本攻撃力', "the target's move speed": '対象の移動速度',
  "the target's defense": '対象の物理防御', "the target's base defense": '対象の基本物理防御',
  'own defense': '自身の物理防御', 'magic defense': '魔法防御', 'own magic defense': '自身の魔法防御', 'own current HP': '自身の現在HP',
  'move speed': '移動速度', 'own move speed': '自身の移動速度',
};
const HIT: Record<string, string> = { physical: '物理', magic: '魔法', piercing: '貫通' };
const hit = (h?: string) => (h ? `（${HIT[h] ?? h}）` : '');

type Rule = [RegExp, (...m: string[]) => string | null];
const r = (src: string, fn: (...m: string[]) => string | null): Rule => [new RegExp(`^${src}$`), fn];

/** One effect (no trailing conditions). */
const LINE: Rule[] = [
  // stat changes: "Attack +20%", "Range = 250", "Damage taken ×0.7", "Attack +5% of base attack for 10s"
  r(String.raw`([A-Za-z][A-Za-z -]*?) ${SIGNED}(%?)(?: of (.+?))?(?: for (\d+(?:\.\d+)?)s| for until cured)?`, (_, stat, v, pct, of, t) => {
    const s = STAT[stat];
    if (!s) return null;
    const base = of ? BASIS[of] : '';
    if (of && !base) return null;
    const sign = v.startsWith('-') ? '-' : '+';
    const num = v.replace(/^[+-]/, '');
    const val = base ? `${sign}${base}の${num}${pct}` : `${sign}${num}${pct}`;
    return `${s}${val}${t ? `（${sec(t)}）` : ''}`;
  }),
  r(String.raw`([A-Za-z][A-Za-z -]*?) = (\d+|all)`, (_, stat, v) => (STAT[stat] ? `${STAT[stat]} = ${v === 'all' ? '全体' : v}` : null)),
  r(String.raw`([A-Za-z][A-Za-z -]*?) ×${N}`, (_, stat, v) => (STAT[stat] ? `${STAT[stat]}×${v}` : null)),
  r(String.raw`Skill (duration|wait) ([+-]?)${N}s`, (_, k, sign, v) => `${k === 'duration' ? 'スキル効果時間' : 'スキル再使用時間'}${sign || (Number(v) < 0 ? '' : '+')}${sec(v)}`),
  // ailment chance / resistance
  r(String.raw`([A-Za-z -]+) chance \+${N}%`, (_, a, v) => (ail(a) ? `${ail(a)}付与率+${v}%` : null)),
  r(String.raw`([A-Za-z -]+?) (duration )?resistance ${SIGNED}`, (_, a, d, v) => (ail(a) ? `${ail(a)}${d ? '時間' : ''}耐性${v.startsWith('-') ? v : `+${v.replace(/^\+/, '')}`}` : null)),
  r(String.raw`Immune to ([a-z -]+)`, (_, a) => (ail(a) ? `${ail(a)}無効` : null)),
  // inflicting ailments
  r(String.raw`Stun \(buildup ${N}(?:, ${N}s)?\)(?:, ${N} times)?`, (_, b, t, n) => `スタン（蓄積値${b}${t ? `、${sec(t)}` : ''}）${n ? `×${n}回` : ''}`),
  r(String.raw`(Poison|Burn|Darkness) \(${N}% chance, power ${N}(?:, (until cured|${N}s))?\)`, (_, a, c, p, t, ts) =>
    `${ail(a)}（確率${c}%、威力${p}${t ? `、${t === 'until cured' ? '回復まで' : sec(ts)}` : ''}）`),
  r(String.raw`(Freeze|Petrify|Launch|Flinch) \(${N}% chance(?:, rolled ${N} times: ${N}% overall)?(?:, ${N}s)?\)`, (_, a, c, n, all, t) =>
    `${ail(a)}（確率${c}%${n ? `×${n}回、合計${all}%` : ''}${t ? `、${sec(t)}` : ''}）`),
  r(String.raw`Blow away \(${N}% chance\)`, (_, c) => `吹き飛ばし（確率${c}%）`),
  r(String.raw`Knock back \(distance ${N}\)`, (_, d) => `ノックバック（距離${d}）`),
  r(String.raw`Spider web \(power ${N}\)`, (_, p) => `蜘蛛の巣（威力${p}）`),
  r(String.raw`Held by tentacles \(${N}s\)`, (_, t) => `触手で拘束（${sec(t)}）`),
  r(String.raw`Cannot move(?: \(${N}s\))?`, (_, t) => `移動不可${t ? `（${sec(t)}）` : ''}`),
  r(String.raw`Stops enemies for ${N}s`, (_, t) => `敵の足止め（${sec(t)}）`),
  // damage and healing
  r(String.raw`Damage equal to ${N}% of (attack|HP|current HP|max HP)(?: \((physical|magic|piercing)\))?(, ignores abilities)?`, (_, v, of, h, ig) =>
    `${BASIS[of] ?? of}の${v}%のダメージ${hit(h)}${ig ? '、アビリティ無視' : ''}`),
  r(String.raw`${N} damage(?: \((physical|magic|piercing)\))?(, ignores abilities)?`, (_, v, h, ig) => `${v}ダメージ${hit(h)}${ig ? '、アビリティ無視' : ''}`),
  r(String.raw`Damage field: (?:${N} damage|${N}% of attack)(?: \((physical|magic|piercing)\))? every ${N}s(?: for ${N}s| with no time limit)`, (_, d, p, h, e, t) =>
    `ダメージフィールド: ${d ? `${d}ダメージ` : `攻撃力の${p}%`}${hit(h)}を${sec(e)}ごと、${t ? sec(t) : '時間無制限'}`),
  r(String.raw`Calls in reinforcements(?: \(one of (\d+) waves\))?`, (_, n) => `増援を呼ぶ${n ? `（${n}種類のうち1つ）` : ''}`),
  r('Revives its reinforcements', () => '増援を復活させる'), r('Skill ready at once', () => 'スキル準備時間を全て解消'),
  r('Changes form to 「([^」]*)」', (_, x) => `「${x}」に変身`),
  r('Defeated instantly', () => '即死'),
  r(String.raw`(Own|Enemy|Battle) counter ([+-]\d+|reset)`, (_, w, v) => `${({ Own: '自身の', Enemy: '敵共通の', Battle: 'バトルの' } as Record<string, string>)[w]}カウンター${v === 'reset' ? 'をリセット' : v}`),
  r(String.raw`HP set to ${N}%`, (_, v) => `HPを${v}%にする`),
  r(String.raw`Heal ${N}(?:% of (HP|max HP|own max HP|attack|own attack))?`, (_, v, of) => (of ? `${BASIS[of]}の${v}%回復` : `${v}回復`)),
  r(String.raw`Heals ${N}% of max HP on attack(?: \(${N}% chance\))?`, (_, v, c) => `攻撃時に最大HPの${v}%回復${c ? `（確率${c}%）` : ''}`),
  r(String.raw`Regenerates ${N}% of max HP per second`, (_, v) => `毎秒最大HPの${v}%回復`),
  r(String.raw`Regenerates ${N} HP per second`, (_, v) => `毎秒${v}回復`),
  r(String.raw`Regenerates HP equal to ${N}% of (attack|base attack|max HP) per second`, (_, v, of) => `毎秒${BASIS[of]}の${v}%回復`),
  r(String.raw`Damage taken fixed at ${N}`, (_, v) => `被ダメージを${v}に固定`),
  r(String.raw`Healing received fixed at ${N}`, (_, v) => `被回復量を${v}に固定`),
  r(String.raw`Barrier(?:: ${N}% of (max HP|base attack)| \(${N}\))`, (_, v, of, n) => (of ? `バリア（${BASIS[of]}の${v}%）` : `バリア（${n}）`)),
  r('Element barrier', () => '属性バリア'),
  r(String.raw`HP does not drop below ${N}`, (_, v) => `HPが${v}未満にならない`),
  r(String.raw`Indomitable: at ${N} HP recovers over ${N}s instead of dying(?:, (once)|, up to ${N} times)?`, (_, hp, t, once, n) =>
    `不屈: 倒れる代わりにHP${hp}で${sec(t)}かけて回復${once ? '（1回）' : n ? `（${n}回まで）` : ''}`),
  r(String.raw`Revives once at ${N}% HP`, (_, v) => `HP${v}%で1回復活`),
  r(String.raw`Evades attacks \(${N}% chance\)`, (_, c) => `攻撃回避（確率${c}%）`),
  r(String.raw`Reflects ${N}% of ranged damage taken`, (_, v) => `受けた遠距離ダメージの${v}%を反射`),
  r(String.raw`Reflects damage equal to ${N}% of the attacker's attack`, (_, v) => `攻撃者の攻撃力の${v}%のダメージを反射`),
  r(String.raw`Takes ${N}% of allies' damage`, (_, v) => `味方のダメージの${v}%を肩代わり`),
  r(String.raw`Takes ${N} block slots`, (_, v) => `ブロック枠を${v}消費`),
  // attack shape
  r(String.raw`Hits ${N} targets(?: \(${N}% chance\))?`, (_, n, c) => `${n}体を攻撃${c ? `（確率${c}%）` : ''}`),
  r('Hits every target', () => '全体を攻撃'),
  r(String.raw`Attacks fire ${N} shots`, (_, n) => `${n}連射`),
  r(String.raw`Up to ${N} extra attacks \(${N}% chance each\)`, (_, n, c) => `最大${n}回の追加攻撃（各確率${c}%）`),
  r(String.raw`Attack splashes: circle, radius ${N}`, (_, v) => `範囲攻撃: 円形、半径${v}`),
  r(String.raw`Attack splashes: line ${N} long, ${N} wide`, (_, l, w) => `範囲攻撃: 直線、長さ${l}・幅${w}`),
  r(String.raw`Attack type changes \(${N}% chance\)`, (_, c) => `攻撃属性が変化（確率${c}%）`),
  r(String.raw`Ignores defense \(${N}% chance\)`, (_, c) => `防御無視（確率${c}%）`),
  r(String.raw`Ignores ${N}% of evasion`, (_, v) => `回避を${v}%無視`),
  r('Ignores evasion', () => '回避無視'),
  r('Also hits ground enemies near the target', () => '対象の近くの地上の敵にも命中'),
  r('Keeps attacking the same target', () => '同じ対象を攻撃し続ける'),
  r('Does not attack', () => '攻撃しない'),
  // misc states
  r('Cannot be healed', () => '回復不可'), r('Skills sealed', () => 'スキル封印'), r('Flying', () => '飛行'),
  r('Draws enemy attacks', () => '敵の攻撃を引きつける'), r('Covert: not targeted by ranged attacks', () => '隠密: 遠距離攻撃の対象にならない'),
  r('Changes form', () => '変身'), r('Blocks deployment on tiles', () => 'マスへの配置を妨げる'),
  r('Can be deployed on more tile types', () => '配置できるマスが増える'), r('Does not count toward the unit limit', () => '出撃数に数えない'),
  r('Skill keeps running while moving', () => '移動中もスキルが続く'),
  r(String.raw`Counts as deployed on (.+) tiles`, (_, e) => `${dot(e)}マスに配置扱い`),
  r(String.raw`Element becomes (.+)`, (_, e) => `属性が${dot(e)}に変化`),
  r(String.raw`Turns into a random formation member at ${N}% of their stats`, (_, v) => `編成のランダムなメンバーに変身（ステータス${v}%）`),
  r(String.raw`Commands 「([^」]*)」 tokens`, (_, t) => `「${t}」トークンを指揮`),
  r(String.raw`Summons (?:${N} × )?「([^」]*)」`, (_, n, t) => `「${t}」を召喚${n ? `×${n}` : ''}`),
  r(String.raw`Removes 「([^」]*)」`, (_, t) => `「${t}」を解除`),
  r(String.raw`Next skill becomes 「([^」]*)」`, (_, t) => `次のスキルが「${t}」になる`),
  r(String.raw`${N}% chance: (?:「([^」]*)」|another skill)`, (_, c, t) => `確率${c}%: ${t ? `「${t}」` : '別のスキル'}`),
  r(String.raw`Field \(${N}s\)`, (_, t) => `フィールド（${sec(t)}）`),
  // tiles
  r(String.raw`Turns (?:(${N}) random tiles?|every tile|the tiles|its own tile)( anywhere on the map| in range)? to (each of )?(.+?)(, in turn \(a later change can repaint an earlier one\))?`,
    (all, n, _n2, where, each, el, turn) => {
      const what = n ? `ランダムな${n}マス` : /every tile/.test(all) ? 'すべてのマス' : /its own tile/.test(all) ? '自身のマス' : 'マス';
      const place = where === ' anywhere on the map' ? 'マップ全体の' : where === ' in range' ? '範囲内の' : '';
      return `${place}${what}を${each ? `それぞれ${dot(el)}に` : `${dot(el)}に`}変える${turn ? '（順に変化し、後の変化が前のマスを上書きすることがある）' : ''}`;
    }),
];

/** Effect lines with a nested list ("Curse (...): A; B", "Field (Ns): ...", "「X」 (Ns): ...", "Weather: X for Ns (...)"). */
function nested(s: string): string | null {
  let m = /^Curse \((.+?)\)(?:: (.+))?$/.exec(s);
  if (m) {
    const head = m[1].replace(new RegExp(`${N}% chance`), '確率$1%').replace(new RegExp(`${N}s`), '$1秒').replace(/, /g, '、');
    return `呪詛（${head}）${m[2] ? `: ${list(m[2])}` : ''}`;
  }
  m = new RegExp(`^Field \\(${N}s\\): (.+)$`).exec(s);
  if (m) return `フィールド（${sec(m[1])}）: ${list(m[2])}`;
  m = new RegExp(`^「([^」]*)」 \\(${N}s\\): (.+)$`).exec(s);
  if (m) return `「${m[1]}」（${sec(m[2])}）: ${list(m[3])}`;
  m = /^「([^」]*)」: (.+)$/.exec(s);
  if (m) return `「${m[1]}」: ${list(m[2])}`;
  m = new RegExp(`^Weather: (.+?)(?: for ${N}s)?(?: \\((.+)\\))?$`).exec(s);
  if (m) return `天候「${m[1]}」${m[2] ? `（${sec(m[2])}）` : ''}${m[3] ? `: ${list(m[3])}` : ''}`;
  return null;
}

/** "A; B, when ..." items of a nested list. */
function list(s: string): string {
  return s.split('; ').map(item).join('、');
}

/** One item: an effect, maybe followed by its own conditions ("Damage taken ×0.9, Water element"). */
function item(s: string): string {
  const whole = effect(s);
  if (whole) return whole;
  const parts = s.split(', ');
  for (let k = parts.length - 1; k > 0; k -= 1) {
    const head = effect(parts.slice(0, k).join(', '));
    if (head) return `${head}（${parts.slice(k).map(clause).join('、')}）`;
  }
  return /[ぁ-んァ-ヶ一-龯]/.test(s) && !/[A-Za-z]{3}/.test(s) ? s : s;
}

/** Where a special attack lands. */
function place(s: string): string {
  const up = /^up to (\d+) targets in its range$/.exec(s);
  if (up) return `範囲内の最大${up[1]}体`;
  return ({
    'its first target at any range': '最優先の対象（射程無視）', 'the position of its first target at any range': '最優先の対象の位置（射程無視）', 'the area in front of it': '前方の範囲', 'the area around it': '周囲の範囲',
    'a fixed spot on the map': 'マップの決まった位置', 'everyone in its range': '範囲内の全員', 'one target in its range': '範囲内の1体', 'its range': '射程内',
    'everyone on the map': 'マップ全体', 'a line across the map': '直線上',
  } as Record<string, string>)[s] ?? s;
}

/** A special attack's damage, area and windup: "300% of attack (physical), circle, radius 100, 2s windup". */
function facts(s: string): string {
  return s.replace(/^heals /, '回復 ').replace('no damage of its own', 'ダメージなし')
    .replace(/([\d.]+)% of attack/, '攻撃力の$1%').replace(/(\d+) damage/, '$1ダメージ')
    .replace(/ \((physical|magic|piercing)\)/, (_, h) => hit(h))
    .replace(/(\d+) hits each/, '各$1ヒット').replace(/(\d+) hits/, '$1ヒット').replace(/(\d+) beams/, '$1本').replace(/every ([\d.]+)s for ([\d.]+)s/, '$1秒ごと・$2秒間').replace(/([\d.]+)s windup/, '予備動作$1秒')
    .replace(/half circle, radius (\d+)/, '半円・半径$1').replace(/circle, radius (\d+)/, '円形・半径$1').replace(/square, (\d+) from the centre/, '正方形・中心から$1')
    .replace(/rectangle (\d+) long, (\d+) wide/, '長方形・長さ$1・幅$2').replace(/cross, arms (\d+) long/, '十字・長さ$1').replace(/line (\d+) long, (\d+) wide/, '直線・長さ$1・幅$2')
    .replace(/, /g, '、');
}

function effect(s: string): string | null {
  // count conditions merged into one line add up: "Attack +3% for each that holds (up to +18%)"
  const tok = /^(.+?) \(the token: (.+)\)$/.exec(s);
  if (tok) { const e = effect(tok[1]); return e ? `${e}（トークン：${list(tok[2])}）` : null; }
  const special = /^Special attack #(\d+) on (.+?) \((.+)\)(?:: (.+))?$/.exec(s);
  if (special) {
    // the parenthesis holds its own: take the facts up to the one that closes them
    const body = s.slice(s.indexOf(` on ${special[2]} (`) + special[2].length + 6);
    let depth = 1; let end = 0;
    while (end < body.length && depth) { if (body[end] === '(') depth += 1; else if (body[end] === ')') depth -= 1; end += 1; }
    const rides = body.slice(end).replace(/^: /, '');
    return `特殊攻撃#${special[1]}：${place(special[2])}（${facts(body.slice(0, end - 1))}）${rides ? `：${list(rides)}` : ''}`;
  }
  const roll = /^([\d.]+)% chance: (.+)$/.exec(s);
  if (roll) { const e = effect(roll[2]); if (e) return `確率${roll[1]}%: ${e}`; }
  const forever = /^(.+) permanently$/.exec(s);
  if (forever) { const e = effect(forever[1]); return e ? `${e}（永続）` : null; }
  const grow = /^(.+) \(grows (over time; full after ([\d.]+)s|with damage taken; full at ([\d,]+) damage|as HP drops)\)$/.exec(s);
  if (grow) {
    const e = effect(grow[1]);
    const how = grow[3] ? `時間経過で上昇、${grow[3]}秒で最大` : grow[4] ? `被ダメージ累積で上昇、${grow[4]}ダメージで最大` : 'HPが減るほど上昇';
    return e ? `${e}（${how}）` : null;
  }
  const land = /^Landing leaves a damage field(.+)$/.exec(s);
  if (land) { const e = effect(`Damage field${land[1]}`); return e ? `着弾地点に${e}` : null; }
  const each = /^(.+) for each that holds \(up to (.+)\)$/.exec(s);
  if (each) { const e = effect(each[1]); return e ? `${e}（条件ごと、最大${each[2]}）` : null; }
  // identical talents counted: ", 2 hits" / ", 3 times"
  const rep = /^(.+), (\d+) (hits|times)$/.exec(s);
  if (rep) { const e = effect(rep[1]); return e ? `${e}×${rep[2]}${rep[3] === 'hits' ? 'ヒット' : '回'}` : null; }
  const n = nested(s);
  if (n) return n;
  for (const [re, fn] of LINE) {
    const m = re.exec(s);
    if (m) {
      const out = fn(...m);
      if (out) return out;
    }
  }
  return null;
}

// ---- conditions

const CLAUSE: Rule[] = [
  r(String.raw`(own|enemy|battle) counter (>=|<=|>|<|=) ${N}`, (_, w, op, n) => `${({ own: '自身の', enemy: '敵共通の', battle: 'バトルの' } as Record<string, string>)[w]}カウンター${op === '=' ? 'が' : ''}${n}${({ '>=': '以上', '<=': '以下', '>': '超', '<': '未満', '=': '' } as Record<string, string>)[op]}`),
  r('for each enemy hit', () => '命中した敵1体ごと'), r('stacks', () => '重複する'),
  r('for each 「([^」]*)」 summoned in the battle', (_, t) => `バトル中に召喚した「${t}」1体ごと`),
  r('on a tile of its own element', () => '自身と同じ属性のマスに配置中'),
  r('for each (.+?) among (.+)', (_, x, y) => `${WHO[y.charAt(0).toUpperCase() + y.slice(1)] ?? y}の${clause(x)}1体ごと`),
  r('for each (.+)', (_, y) => `${WHO[y.charAt(0).toUpperCase() + y.slice(1)] ?? y}1体ごと`),
  r('when awakened', () => '覚醒時'), r('when not awakened', () => '未覚醒時'), r('when not / awakened', () => '覚醒・未覚醒時'),
  r('while not / blocking', () => 'ブロック中・非ブロック時'), r('while / not blocking', () => 'ブロック中・非ブロック時'),
  r('physical / magic attacks', () => '物理・魔法攻撃'), r('magic / physical attacks', () => '魔法・物理攻撃'),
  r('physical / non-physical attacks', () => '物理・物理以外の攻撃'), r('physical', () => '物理攻撃'), r('magic', () => '魔法攻撃'),
  r(String.raw`in (certain quests / )?(?:the )?(「.+」) event`, (_, q, x) => `${q ? '特定のクエスト・' : ''}イベント${x.replace(/」 \/ (?:the )?「/g, '」「')}`),
  r(String.raw`every ${N}s`, (_, t) => `${sec(t)}ごと`), r(String.raw`every ${N}s while waiting`, (_, t) => `待機中${sec(t)}ごと`),
  r(String.raw`after ${N}s`, (_, t) => `${sec(t)}後`), r(String.raw`after waiting ${N}s`, (_, t) => `${sec(t)}待機後`),
  r(String.raw`for the first ${N}s`, (_, t) => `最初の${sec(t)}`), r('after skill ends', () => 'スキル終了後'),
  r(String.raw`with special attack #(\d+)`, (_, n) => `特殊攻撃#${n}と同時`), r('When a token retreats', () => 'トークン撤退時'),
  r('during skill', () => 'スキル中'), r('outside skill', () => 'スキル外'),
  r('during class action', () => 'クラスアクション中'), r('outside class action', () => 'クラスアクション外'),
  r('On attack', () => '攻撃時'), r('On attack launch', () => '攻撃開始時'), r('On critical hit', () => 'クリティカル時'),
  r('When hit', () => '被弾時'), r('On death', () => '死亡時'), r('On defeating an enemy', () => '敵撃破時'),
  r('On skill start', () => 'スキル開始時'), r('on skill activation', () => 'スキル発動時'), r('On skill end', () => 'スキル終了時'),
  r('On deploy', () => '配置時'), r('When lost', () => '撃破された時'), r('On getting back up', () => '起き上がり時'),
  r('On revival', () => '復活時'), r('On retreat', () => '撤退時'), r('On back attack', () => '背後からの攻撃時'),
  r('On reaching a set point', () => '所定の地点に到達時'), r('At battle start', () => '戦闘開始時'), r('On evade', () => '回避時'),
  r('When tapped', () => 'タップ時'), r('On moving', () => '移動時'), r('In formation', () => '編成中'),
  r('while blocking', () => 'ブロック中'), r('while not blocking', () => '非ブロック時'), r('while moving', () => '移動中'),
  r('while not moving', () => '非移動時'), r('blocked by self', () => '自身がブロック中の敵'), r('not blocked by self', () => '自身がブロックしていない敵'),
  r('physical attacks', () => '物理攻撃'), r('magic attacks', () => '魔法攻撃'), r('non-physical attacks', () => '物理以外の攻撃'),
  r('non-magic attacks', () => '魔法以外の攻撃'), r('healing', () => '回復'), r('not healing', () => '回復以外'),
  r('enemies', () => '敵'), r('not enemies', () => '敵以外'), r('allies', () => '味方'), r('not allies', () => '味方以外'),
  r('tokens', () => 'トークン'), r('non-tokens', () => 'トークン以外'), r('bosses', () => 'ボス'), r('non-bosses', () => 'ボス以外'),
  r('flying', () => '飛行'), r('not flying', () => '非飛行'), r('ground', () => '地上'), r('male', () => '男性'), r('not male', () => '男性以外'),
  r('female', () => '女性'), r('same element as self', () => '自身と同じ属性'), r('matching element', () => '一致する属性'),
  r('other elements', () => '他の属性'), r('in certain quests', () => '特定のクエスト'), r('in dungeons', () => 'ダンジョン'),
  r(String.raw`up to ${N} times( in total)?`, (_, n, t) => `${t ? '合計' : ''}${n}回まで`),
  r(String.raw`every ${N} attacks( in total)?`, (_, n, t) => `${t ? '合計' : ''}${n}回攻撃ごと`),
  r(String.raw`every ${N} enemies defeated`, (_, n) => `敵${n}体撃破ごと`),
  r(String.raw`HP (<=|<|>=|>|=|!) ${N}%`, (_, op, v) => `HP${op === '!' ? '≠' : op}${v}%`),
  r(String.raw`(blocking|attack count|skills used|enemies defeated in total|cost|skill time|consecutive attack) (<=|<|>=|>|=) ${N}(s?)`, (_, k, op, v, s) =>
    `${({ blocking: 'ブロック数', 'attack count': '攻撃回数', 'skills used': 'スキル使用回数', 'enemies defeated in total': '敵撃破数', cost: 'コスト', 'skill time': 'スキル時間', 'consecutive attack': '連続攻撃' } as Record<string, string>)[k]}${op}${v}${s ? '秒' : ''}`),
  r(String.raw`consecutive attack ${N}`, (_, v) => `連続攻撃${v}回目`),
  r(String.raw`revived (<=|<|>=|>|=) ${N} times`, (_, op, v) => `復活回数${op}${v}`),
  r(String.raw`(<=|>=|%) ${N} targets`, (_, op, v) => `攻撃対象数${op === '%' ? '' : op}${v}`), r(String.raw`${N} targets`, (_, v) => `攻撃対象数${v}`),
  r(String.raw`(<=|>=) ${N} allies deployed`, (_, op, v) => `味方の配置数${op}${v}`),
  r(String.raw`>= ${N} (.+?) units in formation`, (_, v, e) => `編成に${dot(e)}ユニットが${v}体以上`),
  r(String.raw`>= ${N} (.+?) tiles`, (_, v, e) => `${dot(e)}マスが${v}以上`),
  r(String.raw`${N}% chance`, (_, v) => `確率${v}%`),
  r(String.raw`vs ([a-z -]+)`, (_, a) => (ail(a) ? `${ail(a)}状態の敵` : null)),
  r(String.raw`not ([a-z -]+)`, (_, a) => (ail(a) ? `${ail(a)}以外` : null)),
  r('(not )?on matching tiles', (_, not) => `一致する属性のマス${not ? '以外' : ''}`),
  r(String.raw`(not )?on ${NAMES} tiles`, (_, not, e) => `${dot(e)}マス${not ? '以外' : ''}`),
  r(String.raw`(not )?${NAMES} element`, (_, not, e) => `${dot(e)}属性${not ? '以外' : ''}`),
  r(String.raw`(not )?${NAMES} class`, (_, not, e) => `${dot(e)}クラス${not ? '以外' : ''}`),
  r(String.raw`while (a|no) (.+?)( class unit)? is deployed`, (_, a, e, cls) => `${dot(e)}${cls ? 'クラスのユニット' : ''}が${a === 'a' ? '配置中' : '未配置'}`),
  r(String.raw`while under 「([^」]*)」`, (_, x) => `「${x}」中`),
  r(String.raw`in the 「(.+)」 event`, (_, x) => `イベント「${x.replace(/」 \/ 「/g, '」「')}」`),
  r(String.raw`(not )?in ${NAMES}`, (_, not, w) => `天候「${dot(w)}」${not ? '以外' : ''}`),
  r(String.raw`「(.+)」 only`, (_, x) => `「${x.replace(/」 \/ 「/g, '」「')}」のみ`),
  r(String.raw`except 「(.+)」`, (_, x) => `「${x.replace(/」 \/ 「/g, '」「')}」以外`),
  r(String.raw`Rarity (.+)`, (_, x) => `レアリティ${dot(x)}`),
  r(String.raw`revived ${N} times`, (_, v) => `復活${v}回`),
];

function clause1(s: string): string | null {
  for (const [re, fn] of CLAUSE) {
    const m = re.exec(s);
    if (m) {
      const out = fn(...m);
      if (out) return out;
    }
  }
  // a tribe or trait name (already the game's own on Japanese pages), optionally negated
  if (/^not [^\sA-Za-z]/.test(s)) return `${s.slice(4)}以外`;
  if (!/[A-Za-z]{2}/.test(s)) return s;
  return null;
}

/** One condition; merged alternatives ("On deploy / skill end", "vs poison / stun") word each part. */
function clause(raw: string): string {
  const s = raw.replace(/\s{2,}/g, ' ').trim();
  const one = clause1(s);
  if (one) return one;
  if (s.includes(' / ')) {
    const parts = s.split(' / ').map((p) => p.trim()).filter(Boolean);
    const firstWords = parts[0].split(' ');
    const lastWords = parts[parts.length - 1].split(' ');
    const out = parts.map((p, i) => {
      const tries = [p];
      for (let k = 1; k <= 2 && k < firstWords.length; k += 1) tries.push(`${firstWords.slice(0, k).join(' ')} ${p}`);
      for (let k = 1; k <= 3 && k < lastWords.length; k += 1) {
        const tail = lastWords.slice(-k).join(' ');
        tries.push(`${p} ${tail}`);
        for (let j = 1; j <= 2 && j < firstWords.length; j += 1) tries.push(`${firstWords.slice(0, j).join(' ')} ${p} ${tail}`);
      }
      if (i === parts.length - 1) tries.unshift(p);
      for (const t of tries) { const x = clause1(t); if (x) return x; }
      return null;
    });
    if (out.every(Boolean)) return out.join('・');
  }
  return s;
}

const WHO: Record<string, string> = {
  'Allies in range': '範囲内の味方', 'Target': '対象', 'Enemies in range': '範囲内の敵', 'All enemies': '敵全体', 'Own tokens': '自身のトークン',
  'All allies': '味方全体', 'Everyone in range': '範囲内の全員', 'Everyone': '全員', 'Special range': '特殊範囲', 'Bosses in range': '範囲内のボス',
};

/** An effect line, its receiver or its conditions, in the page's language. */
export const fxText = (s: string): string => {
  if (!JA) return s;
  const whole = item(s);
  // two effects of one talent ("Attack splashes: ...; Landing leaves ...")
  return whole === s && s.includes('; ') ? list(s) : whole;
};
export const fxWho = (s: string): string => (JA ? WHO[s] ?? s : s);
export const fxWhen = (s: string): string => (JA ? s.split(', ').map((c) => c.split(' or ').map(clause).join('または')).join('、') : s);
/** A Buffs page effect name ("Attack N%", "Damage taken ×N", "Attack (flat)"): worded through the line rules with a
 *  stand-in number. */
export const fxLabel = (s: string): string => {
  if (!JA) return s;
  const PH = '987654';
  const flat = / − \(flat\)$| \(flat\)$| \(set\)$/.exec(s)?.[0];
  const core = (flat ? s.slice(0, -flat.length) : s).replace(/ %$/, ` +${PH}%`).replace(/ − %$/, ` -${PH}%`).replace(/×$/, `×${PH}`)
    .replace(/\bN\b|…/g, PH);
  let out = item(flat ? `${core} +${PH}` : core);
  if (out === core || out === `${core} +${PH}`) return s;
  out = out.replace(new RegExp(PH, 'g'), 'N');
  return flat === ' (set)' ? `${out}（固定）` : flat ? `${out.replace(/[+-]N$/, '')}（固定値）` : out;
};
