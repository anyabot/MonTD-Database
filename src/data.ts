import { useJson } from '@altterisk/game-hub/data';
import { rawLoader, tlName, translatingLoader, useGameText } from './gameText';
import { tx } from './i18n';
import type { GameId, UnitTier } from '@altterisk/game-hub';
import type { Talents } from './talentText';
import type { EffectNames } from './effects';
import { artUrl } from './assets';

/** The hub's game id: the bar's switcher, accent colour and display font. */
export const HUB_GAME: GameId = 'montd';

export const SITE_NAME = tx('Monmusu TD Database', 'モンスター娘TD データベース');

export interface Outfit {
  skin: number;
  /** The icon/character ID this outfit is published under. */
  resource: number;
  name: string;
  text: string;
  /** an X outfit: the outfit is all-ages, it only unlocks adult scenes (not on this site) */
  x?: number;
}

/** One level of a character's exclusive equipment (unique_weapon_data). */
export interface UniqueLevel {
  level: number;
  name: string;
  gold: number;
  bonus: Partial<Record<'life' | 'power' | 'defense' | 'magic_resist' | 'range' | 'attack_speed' | 'attack_interval', number>>;
  /** ability id in talents.json */
  ability?: number;
  recipe: { item: string; count: number }[];
}

export interface Character {
  id: number;
  skins: number[];
  first: string;
  /** release date (YYYY-MM-DD) and how it was first obtained: from the release list, else the first gacha that
   *  featured it or shop that sold it; absent when not known */
  released?: string;
  releasedVia?: string;
  battle?: string;
  /** hits per attack by battle animation (attack, skill_attack, skill_attack_2, sp_attackN): its ATTACK_HIT events */
  hits?: Record<string, number>;
  poses?: string[];
  voices?: string[];
  /** Master data (unit card); absent when no card points at this ID. */
  card?: number;
  name?: string;
  title?: string;
  kana?: string;
  rarity?: string;
  element?: number;
  /** starting class (job id; weapon = class / 10, rank = class % 10) */
  class?: number;
  /** its own missile, overriding the class's (effectnames.missile: its splash) */
  missile?: number;
  weapon?: number;
  tribe?: string;
  traits?: string[];
  /** deploy cost: card cost + class cost */
  cost?: number;
  cardCost?: number;
  /** card stat rates in % of the class's range */
  stats?: { life: number; power: number; defense: number; magicDefense: number };
  subSkillSlots?: number;
  /** EX skills: ids in talents.json */
  skills?: { id: number; slot: string }[];
  /** ability ids in talents.json */
  abilities?: { id: number; from: 'tribe' | 'class' }[];
  awakening?: number[];
  unique?: UniqueLevel[];
  outfits?: Outfit[];
  /** other cards of the same character (their icon IDs) */
  versions?: number[];
  /** Set when this ID is an outfit of the card's character, not its default look. */
  outfit?: string;
  /** an X outfit (see Outfit.x) */
  xSkin?: number;
  /** Japanese pages: the English names, for search only */
  searchEn?: string;
  /** the default-look ID of the character this outfit belongs to */
  base?: number;
  /** English: name romanised from its kana, title / species / traits translated */
  nameEn?: string;
  titleEn?: string;
  tribeEn?: string;
  traitsEn?: string[];
  /** the species ability's upgrade once all five awakenings are done */
  awakeBonus?: string;
}

export interface ClassInfo {
  name: string;
  life: [number, number];
  power: [number, number];
  defense: [number, number];
  magicDefense: [number, number];
  cost: number;
  block: number;
  range: number;
  interval: number;
  /** how it orders its targets (effectnames.sort) */
  sort?: number;
  /** the class's missile (effectnames.missile: its splash) */
  missile?: number;
  ability?: number;
  /** English class name */
  en?: string;
  /** main class group, shared by all chains of one base class */
  system?: number;
  /** charge skill (ACT gauge), id in talents.classActions */
  classAction?: number;
  /** equipment needed for this class's class change (equipment ids) */
  equipment: number[];
}

/** Lookup names from the master data (Japanese, as the game holds them). */
export interface Names {
  rarity: Record<string, string>;
  rarityMaxLevel: Record<string, number>;
  subRarity: Record<string, string>;
  /** extra level cap per class rank (index = number of class changes) */
  rankMaxLevel: number[];
  /** gold per class change, by rarity then change number */
  upgradeCost: Record<string, Record<string, number>>;
  element: Record<string, string>;
  class: Record<string, ClassInfo>;
  /** weapon subclass -> its class chain (job ids, rank order) */
  chains: Record<string, number[]>;
  weapon: Record<string, { name: string; en?: string; icon: number }>;
  elementEn: Record<string, string>;
  /** items that level exclusive equipment past 1, with the points each gives */
  reinforce: { item: string; rate: number }[];
  equipment: Record<string, { name: string; text: string; rarity: string; maxLevel: number; stats: Record<string, [number, number]> }>;
  unique: Record<string, string>;
  /** item id (item.material.X) -> display name */
  items: Record<string, string>;
}

export interface SubSkill {
  id: number;
  rarity: string;
  kana: string;
  category: number;
  ultimate: number;
  recipe?: number[];
  sources?: string[];
}

/** A rarity as the game names it (SSR -> Legend, SR1 -> Epic); the codes stay in URLs and queries. */
export const rarityName = (code: string | undefined, names: Pick<Names, 'rarity' | 'subRarity'> | undefined) =>
  (code ? names?.rarity[code] ?? names?.subRarity[code] ?? code : '');

/** Rarity order, lowest first (the game's idName values). */
export const RARITIES = ['R', 'HR', 'SR', 'SSR'];

/** Tile frame and glow per rarity: game data colours, kept beside the data (DESIGN.md "Tokens"). */
export const RARITY_TIER: Record<string, UnitTier> = {
  R: { frame: '#8a9099', glow: 'rgba(138, 144, 153, 0.35)', strength: 0.15 },
  HR: { frame: '#4f9be0', glow: 'rgba(79, 155, 224, 0.4)', strength: 0.25 },
  SR: { frame: '#b06ee8', glow: 'rgba(176, 110, 232, 0.45)', strength: 0.35 },
  SSR: { frame: 'linear-gradient(135deg, #f7d774, #e7a23a 50%, #fff1b8)', glow: 'rgba(240, 190, 80, 0.5)', strength: 0.5, shine: true },
};

/** English name first, then the game's own, then "No. 10006". */
export const displayName = (c: Character) => c.nameEn ?? c.name ?? `No. ${c.id}`;
/** A model file's name: "Battle sprite" or "Story art · Pose 2". */
export const modelLabel = (f: string) => (f.startsWith('ch_') ? tx('Battle sprite', 'バトルキャラ') : `${tx('Story art · Pose', '立ち絵 · ポーズ')} ${Number(/_(\d+)\.\w+$/.exec(f)?.[1] ?? 0) + 1}`);
/** The class's English name, falling back to the game's. */
export const className = (n: Names | undefined, id: number | undefined) => (id != null ? (n?.class[id]?.en ?? n?.class[id]?.name) : undefined);

export interface Items {
  equipment: number[];
  unique: number[];
  jobs: number[];
  weaponTypes: number[];
  types: number[];
}

export interface ArtImage {
  id: number;
  w: number;
  h: number;
  first: string;
}

export interface EventArt {
  id: number;
  files: string[];
  first: string;
}

export interface Art {
  gallery: ArtImage[];
  announce: ArtImage[];
  events: EventArt[];
}

export interface Meta {
  built: string;
  counts: Record<string, number>;
}

export const loader = translatingLoader(rawLoader);

/** A data file in the chosen game-text language (English filled in where translated). */
function useData<T>(name: string | null) {
  const lang = useGameText();
  return useJson<T>(loader, name === null ? null : tlName(name, lang));
}

export const useCharacters = () => useData<Character[]>('characters');
export const useItems = () => useData<Items>('items');
export const useArt = () => useData<Art>('art');
export const useMeta = () => useData<Meta>('meta');
export const useNames = () => useData<Names>('names');
export const useTalents = () => useData<Talents>('talents');
export const useSubSkills = () => useData<SubSkill[]>('subskills');

/** Charms: the kinds (one per rarity) and the stat lines a charm can roll (values rolled per charm by the server). */
export interface Charms {
  charms: { id: number; name: string; icon: number; rarity: string; rarityName: string; rarityEn: string }[];
  lines: { id: number; name: string; talent: number; text: string; search: string; param: number; maxParam: number }[];
}
export const useCharms = () => useData<Charms>('charms');
export const useEffectNames = () => useData<EffectNames>('effectnames');

export const img = {
  char: (id: number, skin = 0, small = false) => artUrl(`/img/char/${id}_${skin}${small ? '_s' : ''}.webp`),
  uw: (id: number) => artUrl(`/img/uw/${id}.webp`),
  eq: (id: number) => artUrl(`/img/eq/${id}.webp`),
  job: (id: number) => artUrl(`/img/job/${id}.webp`),
  weaponType: (id: number) => artUrl(`/img/weapontype/${id}.webp`),
  charm: (id: number) => artUrl(`/img/charm/${id}.webp`),
  /** the game's rarity logo by idName: SSR (L), SR (E), HR (R), R (C); SSR1..C1 for items */
  rarity: (code: string) => artUrl(`/img/rarity/${code.toLowerCase()}.webp`),
  ground: (id: number) => artUrl(`/img/ground/${id}.webp`),
  type: (id: number) => artUrl(`/img/type/${id}.webp`),
  gallery: (id: number) => artUrl(`/img/gallery/${id}.webp`),
  announce: (id: number) => artUrl(`/img/announce/${id}.webp`),
  event: (id: number, file: string) => artUrl(`/img/event/${id}/${file}.webp`),
  gacha: (file: string) => artUrl(`/img/gacha/${file}.webp`),
  /** a story pose's still (default expression); small = the 480px thumbnail */
  pose: (base: string, small = false) => artUrl(`/img/pose/${base}${small ? '_s' : ''}.webp`),
  voice: (name: string) => artUrl(`/voice/${name}.mp3`),
};

/** A class's icon. The game draws one icon per main class; the newest chains ship none of their own, so every job
 *  uses the icon of the first chain in its main class, at the same rank. */
export function jobIcon(job: number, names: Names | undefined): string {
  const system = names?.class[job]?.system;
  if (system == null || !names) return img.job(job);
  const first = Object.keys(names.chains).map(Number).sort((a, b) => a - b)
    .find((key) => names.class[names.chains[key][0]]?.system === system);
  return img.job(first != null ? first * 10 + (job % 10) : job);
}

/** ID series: the first digit of a character ID groups them in the game's own numbering. */
export const seriesOf = (id: number) => `${String(id)[0]}xxxx`;

/** Characters by release, newest first (ties: newest card); those without a known release date go last, by id. */
export function byRelease<T extends { id: number; released?: string }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => (b.released ?? '').localeCompare(a.released ?? '') || b.id - a.id);
}

// ---- stages, enemies, Divine Beasts, exchange (build_more.py)

/** [kind, key, count, probability %?]: kind is the game's wallet category (equip, item, point, event, unit ...). */
export type Reward = [string, string, number, number?];

export interface Stage {
  id: number;
  name: string;
  /** quest category (see STAGE_CATEGORY) */
  cat: number;
  chapter: number;
  cost: number;
  count: number;
  stamina: number;
  life: number;
  lv: number;
  exp: number;
  uexp: number;
  gold: number;
  /** enemy strength % */
  rev: number;
  open?: string;
  close?: string;
  need?: number;
  first?: Reward[];
  high?: Reward[];
  clear?: Reward[];
  drop?: Reward[];
  /** [enemy id, how many spawn, boss flag] */
  enemies?: [number, number, number][];
  sub?: string;
  text?: string;
  /** map id: data/maps/<map>.json */
  map?: number;
  /** time limit in battle frames (30 a second) */
  limit?: number;
  /** battle hints (help window ids, enemyhelp.json) the stage opens during the battle, in order */
  hints?: number[];
  /** mid-battle events: [weather, id, frames] / [beast, bom card] / [flyban] / [nocost] / [hidepoint, point] */
  events?: (string | number)[][];
  /** units the stage gives: placed at the start, guest members, added to standby mid-battle */
  units?: StageUnit[];
}

export interface StageUnit {
  card: number;
  kind: 'placed' | 'guest' | 'standby';
  lv?: number;
  /** deploy point it starts on */
  point?: number;
  /** cannot be moved */
  fixed?: number;
  token?: number;
  /** life lost if it is defeated */
  core?: number;
  /** NPC-only cards (no character page): their own skills, abilities, element and art id */
  skills?: number[];
  abilities?: number[];
  element?: number;
  icon?: number;
  /** NPC-only cards (no character page): the card's own name and title */
  name?: string;
  nameJa?: string;
  nick?: string;
}

export interface Enemy {
  name: string;
  /** the in-battle help window it opens (enemyhelp.json) */
  help?: number;
  nick?: string;
  element: number;
  life: number;
  power: number;
  defense: number;
  mdef: number;
  range: number;
  speed: number;
  tribe?: string;
  /** sub tribe */
  sub?: string;
  icon: number;
  abilities?: number[];
  resist?: Record<string, number>;
  cost?: number;
  text?: string;
  /** 1 when it flies */
  fly?: number;
  /** damage type: 1 physical, 2 magic, 3 piercing, 4 heal */
  hit?: number;
  targets?: number;
  /** how it orders its targets (effectnames.sort) */
  sort?: number;
  /** attack interval (frames) and attack speed % */
  interval?: number;
  aspeed?: number;
  /** hits per attack */
  hits?: number;
  traits?: number[];
  /** 1: not counted as an enemy to defeat */
  uninvolved?: number;
  /** every stage it appears in */
  stages?: number[];
}

/** A stage map: world size, deploy points, enemy routes and waves (positions with a top-left origin).
 *  points: [id, type (1 path / 2 ranged), x, y, element ids, flags (1 sealed, 2 hidden, 4 treasure), ability ids];
 *  wave deployments: [frame, route, enemy, flags (1 boss, 2 need not be defeated, 4 random, 8 ends the battle, 16 drop)]. */
export interface StageMap {
  w: number;
  h: number;
  ground?: number;
  /** battle size rate: deploy tiles are drawn this much larger (small maps 1.35) */
  scale?: number;
  core: [number, number][];
  points: [number, number, number, number, number[], number, number[]][];
  routes: Record<string, [number, number][]>;
  /** by: what starts a wave that does not start on its own: [enemy id, 'summon' | 'open', when] */
  waves: { id: number; start: number; auto: number; next: number; calls: number; d: [number, number, number, number][]; by?: [number, string, string][] }[];
}

/** Battle frames per second (a stage's 7200-frame limit shows in game as 4:00). */
export const BATTLE_FPS = 30;
export const battleTime = (frames: number) => {
  const s = frames / BATTLE_FPS;
  return s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.round(s * 10) / 10}s`;
};
export const HIT_TYPE: Record<number, string> = { 1: tx('Physical', '物理'), 2: tx('Magic', '魔法'), 3: tx('Piercing', '貫通'), 4: tx('Heal', '回復') };

export interface ShopItem {
  id: number;
  name: string;
  /** the row's own picture ([wallet kind, key]) when it is not the first reward's */
  icon?: [string, string];
  price: number;
  pay: [string, string];
  limit?: number;
  reset?: string;
  items?: Reward[];
  start?: string;
  end?: string;
}

export interface Shop {
  id: number;
  name: string;
  group: number;
  currency: [string, string] | null;
  start?: string;
  end?: string;
  items: ShopItem[];
}

export interface Beast {
  id: number;
  /** 見習い獣神: passive only, no active skill */
  apprentice?: number;
  name: string;
  released?: string;
  releasedVia?: string;
  nameEn?: string;
  title: string;
  titleEn?: string;
  kana: string;
  element: number;
  icon: number;
  life: number;
  power: number;
  skills: number[];
  abilities: number[];
  summon: Partial<Record<'time' | 'stock' | 'standby' | 'interval' | 'recoverCost', number>>;
  text: string;
  /** Spine files (battle sprite, story poses) */
  art: string[];
  passiveRecipe: RecipeLevel[];
  skillRecipe: RecipeLevel[];
}

export type RecipeLevel = { level: number; items: [string, number][] };

export interface BeastBuff { min: number; max: number; ability?: number }

export const useStages = () => useData<Stage[]>('stages');
/** Battle hints by help window id: text and picture parts, in the game's order. */
export const useEnemyHelp = () => useData<Record<string, { title: string; parts: ['t' | 'img', string][] }>>('enemyhelp');
export const useEnemies = () => useData<Record<string, Enemy>>('enemies');
export const useStageMap = (id: number | undefined) => useData<StageMap>(id ? `maps/${id}` : null);
export const useShops = () => useData<Shop[]>('shops');
/** Story standing art: every pose the story's character table uses, with the names it is shown under. */
export const useStoryArt = () => useData<StoryArt[]>('storyart');
export interface StoryArt {
  base: string; res: number; names: string[]; namesJa?: string[]; file: string; still?: number;
  /** the still's box in skeleton units [x, y, w, h] (origin = the skeleton's root, y down) */
  box?: [number, number, number, number];
}
export const useBeasts = () => useData<{ beasts: Beast[]; levelBuffs: BeastBuff[]; countBuffs: BeastBuff[] }>('beasts');
/** "<kind>:<key>" -> [name, icon url | null] */
export const useWallets = () => useData<Record<string, [string, string | null]>>('wallets');

/** The game's quest categories. */
export const STAGE_CATEGORY: Record<number, string> = {
  1: tx('Main story', 'メインストーリー'), 2: tx('Main story (hard)', 'メインストーリー（ハード）'), 3: tx('Daily', 'デイリー'), 4: tx('Event', 'イベント'),
  5: tx('Boss challenge', 'ボスチャレンジ'), 6: tx('Dungeon', 'ダンジョン'), 7: tx('Premium dungeon', 'プレミアムダンジョン'),
  8: tx('Special challenge', 'スペシャルチャレンジ'), 9: tx('Dungeon attack', 'ダンジョンアタック'), 10: tx('Sugoroku', 'すごろく'), 11: tx('Secret', 'シークレット'),
  12: tx('Temple tower', '神殿の塔'),
};

export interface GameEvent {
  id: number;
  name: string;
  type: number;
  /** banner art folder (img.event) */
  banner?: number;
  open?: string;
  close?: string;
  stages?: number[];
  /** exchange shop id */
  shop?: number;
}
export const useEvents = () => useData<GameEvent[]>('events');

/** One pull button of a banner (or one step of a step-up banner). */
export interface GachaPull {
  /** [wallet kind, wallet key, amount]: point:paid_coin = paid crystals only, point:stone = paid or free crystals,
   *  point:free_coin = free crystals, point:payment = bought directly (the amount is not in the files) */
  cost: [string, string, number];
  draw?: number;
  /** times per account (per day when `daily`) */
  limit?: number;
  daily?: number;
  /** what the pull guarantees */
  sure?: 'epic' | 'legend';
  /** extras given with every pull (gacha medals and the like) */
  bonus?: Reward[];
}

export interface Gacha {
  id: string;
  title: string;
  /** the game's own title (title is English when translated) */
  titleJa?: string;
  start?: string;
  end?: string;
  type?: 'normal' | 'step';
  /** banner art (img.gacha) */
  art?: string;
  /** pick your featured character */
  select?: number;
  /** a step-up that starts over after the last step */
  loop?: number;
  beginner?: number;
  pulls?: GachaPull[];
  /** featured characters (icon ids) */
  pickup?: number[];
  units?: number[];
  text?: string;
}
export const useGachas = () => useData<Gacha[]>('gachas');
/** "<kind>:<key>" -> [[stage or shop id, 'first' | 'clear' | 'drop' | 'high' | 'shop', chance %]] */
export const useSources = () => useData<Record<string, [number, string, number][]>>('sources');

/** [id, type (eMissionType), text, start, end, rewards, event id (0 = none)] */
export type Mission = [number, number, string, string, string, Reward[], number];
export const useMissions = () => useData<Mission[]>('missions');
export const MISSION_TYPE: Record<number, string> = {
  1: tx('Normal', '通常'), 2: tx('Daily', 'デイリー'), 3: tx('Weekly', 'ウィークリー'), 4: tx('Event', 'イベント'), 5: tx('Beginner panel', 'ビギナーパネル'),
  6: tx('Total login', '累計ログイン'), 7: tx('Start dash', 'スタートダッシュ'),
};

/** A story in the reader's index. Main-story episodes carry their chapter and quest; event episodes their event;
 *  character episodes the card they belong to (side = a second, side story); the rest a group (and sub-group). */
export interface StoryEntry {
  id: string;
  /** the main-story chapter in English (chapter is the game's, used to group) */
  chapterEn?: string;
  kind: 'main' | 'event' | 'unit' | 'other';
  title: string;
  order: number;
  /** spoken and narrated lines */
  lines: number;
  /** the background the story opens on (storyBg) */
  bg?: string;
  quest?: number;
  when?: 'before' | 'after' | '';
  chapter?: string;
  event?: number;
  card?: number;
  side?: 1;
  group?: string;
  sub?: string;
}
/** One character on stage: pose, x and y (1920x1080 screen pixels from the centre, y up), scale, layer order,
 *  expression (a pose animation). */
export type StoryCast = [pose: string, x: number, y: number, scale: number, z: number, expression: string];
/** One line of a story: a background change, a speaker's line, narration, a choice between options, or the
 *  characters on stage from here on. */
export type StoryLine = ['bg', string] | ['say', string, string] | ['n', string] | ['sel', string[]] | ['ch', StoryCast[]];
export const useStoryIndex = () => useData<StoryEntry[]>('story/index');
export const useStory = (id: string | undefined) => useData<StoryLine[]>(id ? `story/${id}` : null);
export const storyBg = (file: string, small = false) => artUrl(`/img/story/${file}${small ? '_s' : ''}.webp`);
/** The stories read one after another with this one: the same chapter, event, character or group, in order. */
export const storyGroupKey = (e: StoryEntry) =>
  e.kind === 'main' ? `m:${e.chapter}` : e.kind === 'event' && e.event ? `e:${e.event}` : e.kind === 'unit' ? `u:${e.card}`
    : `o:${e.group ?? ''}:${e.sub ?? ''}`;
