// Page titles and descriptions, applied at runtime by usePageMeta.
import { createSiteMeta, type PageMeta } from '@altterisk/game-hub/meta';
import { HUB_GAME, SITE_NAME } from './data';
import { tx } from './i18n';

export type { PageMeta };

export const DEFAULT_DESCRIPTION = tx(
  'Fan-made Monster Musume TD database: every monster girl with her rarity, element, class, skills, abilities, outfits, battle sprites and story art, plus equipment and gallery art.',
  'モンスター娘TDの非公式データベース。全キャラクターのレアリティ・属性・クラス・スキル・アビリティ・衣装・バトルキャラ・立ち絵、装備やギャラリーも。',
);

export const site = createSiteMeta({
  game: HUB_GAME,
  url: 'https://montd.altterisk.cc',
  name: SITE_NAME,
  format: (title, s) => `${title} · ${s.name}`,
  defaultDescription: DEFAULT_DESCRIPTION,
});

const page = (en: string, ja: string, enText: string, jaText: string): PageMeta => ({ title: tx(en, ja), description: tx(enText, jaText) });

/** Index pages, keyed by path. */
export const LIST_META: Record<string, PageMeta> = {
  '': { title: '', description: DEFAULT_DESCRIPTION },
  '/characters': page('Characters', 'キャラクター',
    'Every Monster Musume TD monster girl and outfit: rarity, element, class, tribe and traits. Filter by rarity, element and class.',
    'モンスター娘TDの全キャラクターと衣装。レアリティ・属性・クラス・種族・特性で絞り込み。'),
  '/equipment': page('Equipment', '装備',
    'Monster Musume TD equipment, unique weapons, class icons, weapon types and elements by name.',
    'モンスター娘TDの装備、専用装備、クラス・武器種・属性のアイコン。'),
  '/subskills': page('Sub skills', 'サブスキル', 'Every Monster Musume TD sub skill: rarity, effect, combine recipe and where it drops.', 'モンスター娘TDの全サブスキル。レアリティ、効果、合成レシピ、ドロップ先。'),
  '/charms': page('Charms', 'チャーム', 'Every Monster Musume TD charm and the lines it can roll.', 'モンスター娘TDの全チャームと付与される効果。'),
  '/stages': page('Stages', 'ステージ', 'Every Monster Musume TD stage: enemies, stamina, rewards and drop rates.', 'モンスター娘TDの全ステージ。敵、スタミナ、報酬、ドロップ率。'),
  '/beasts': page('Divine Beasts', '獣神', 'Monster Musume TD Divine Beasts (獣神): skills, summon stats and team buffs.', 'モンスター娘TDの獣神。スキル、召喚ステータス、編成バフ。'),
  '/exchange': page('Exchange', '交換所', 'Monster Musume TD exchange shops: what each event currency, medal and ticket buys.', 'モンスター娘TDの交換所。イベント通貨・メダル・チケットで交換できるもの。'),
  '/events': page('Events', 'イベント', 'Monster Musume TD events: banners, periods, stages and exchange shops.', 'モンスター娘TDのイベント。バナー、期間、ステージ、交換所。'),
  '/enemies': page('Enemies', '敵', 'Every Monster Musume TD enemy: stats, element, tribe and the stages it appears in.', 'モンスター娘TDの全ての敵。ステータス、属性、種族、出現ステージ。'),
  '/weather': page('Weather', '天候', 'Every Monster Musume TD weather: what it does, which skills and enemies bring it, and who gets stronger in it.', 'モンスター娘TDの天候。効果、天候を変えるスキルや敵、天候で強くなるキャラクター。'),
  '/gachas': page('Gachas', 'ガチャ', 'Monster Musume TD gachas: periods, costs, featured characters and line-ups.', 'モンスター娘TDのガチャ。期間、価格、ピックアップ、排出キャラクター。'),
  '/missions': page('Missions', 'ミッション', 'Monster Musume TD missions: normal, daily, weekly and event missions with their rewards.', 'モンスター娘TDのミッション。通常・デイリー・ウィークリー・イベントと報酬。'),
  '/buffs': page('Buffs', 'バフ', 'Which Monster Musume TD characters give the biggest of each effect: attack, damage, defense, cost and more.', 'モンスター娘TDで効果ごとに最大のバフを持つキャラクター。攻撃、ダメージ、防御、コストなど。'),
  '/viewer': page('Viewer', 'ビューア', 'Play every Monster Musume TD character, outfit and Divine Beast model: story art expressions and battle sprite animations, with recording and stills.', 'モンスター娘TDの全キャラクター・衣装・獣神のモデルを再生。立ち絵の表情とバトルキャラのアニメーション、録画と静止画の保存。'),
  '/changelog': page("What's new", '更新情報', 'New features of the Monster Musume TD database, newest first.', 'モンスター娘TDデータベースの新機能を新しい順に。'),
  '/story': page('Story', 'ストーリー', 'Monster Musume TD story text: the main story, event stories and every character\'s stories.', 'モンスター娘TDのストーリー。メイン、イベント、キャラクターストーリー。'),
  '/gallery': page('Gallery', 'ギャラリー', 'Monster Musume TD gallery art, story art, announcement images and event banners.', 'モンスター娘TDのギャラリー、立ち絵、お知らせ画像、イベントバナー。'),
};

export const NOT_FOUND_META: PageMeta = { title: tx('Page not found', 'ページが見つかりません'), description: DEFAULT_DESCRIPTION, noindex: true };
