// Hand-written account of the site's new features (no fixes, no data refreshes), newest first. Add a release at the
// top; `date` is its identity and the key the once-per-update popup remembers.
import type { Release } from '@altterisk/game-hub';
import { createSeenStore } from '@altterisk/game-hub/persist';
import { tx } from './i18n';

const entry = (en: string, ja: string) => ({ text: tx(en, ja) });

export const RELEASES: Release[] = [
  {
    date: '2026-12-12',
    title: tx('Model viewer, boss attacks and targeting', 'モデルビューア、ボスの特殊攻撃、攻撃対象の優先順'),
    entries: [
      entry('Viewer: every character, outfit and Divine Beast model in one list, with story art and battle sprites to play, record and save. A link opens the same model and animation.',
        'ビューア: 全キャラクター・衣装・獣神のモデルを一覧から選び、立ち絵とバトルキャラを再生・録画・保存できます。リンクで同じモデルとアニメーションを開けます。'),
      entry('Enemy pages show the special attacks bosses use: damage, hits, area, windup and what they inflict, with the chance of each random action, reinforcements and form changes.',
        '敵のページにボスの特殊攻撃を追加。ダメージ、ヒット数、範囲、予備動作、付与する状態異常に加え、ランダム行動の確率、増援、変身も表示します。'),
      entry('Who gets attacked first: the target order of every enemy, and of every class on character pages.',
        '攻撃対象の優先順を、敵のページとキャラクターのクラスアビリティに表示します。'),
      entry('Skills list the bonuses gained per enemy hit and per token summoned, and say when they have no time limit.',
        'スキルに、命中した敵ごと・召喚したトークンごとの強化と、効果時間無制限の表示を追加しました。'),
      entry('More stage waves say which enemy calls them.', 'どの敵が呼ぶウェーブなのか、より多くのステージで分かるようになりました。'),
      entry("This page, with a mark in the menu when there is an update you have not read.", 'このページ。未読の更新があるとメニューに印が付きます。'),
    ],
  },
  {
    date: '2026-12-11',
    title: tx('English text and Japanese pages', '英語テキストと日本語ページ'),
    entries: [
      entry('English for item, skill, stage, enemy and mission text, and for the main story and the latest events.', 'アイテム・スキル・ステージ・敵・ミッションのテキストと、メインストーリー・最近のイベントの英語版。'),
      entry('The whole site in Japanese under /ja/, with the game\'s own text.', 'サイト全体の日本語版（/ja/）。ゲームのテキストをそのまま表示します。'),
      entry('Stories play as scenes: background, characters on stage and the text box, beside the plain text view.', 'ストーリーを背景・キャラクター・テキスト枠付きのシーンで再生できます（テキスト表示も選べます）。'),
      entry('Gallery: the standing art of every character in the story, story-only characters included.', 'ギャラリーに、ストーリーのみのキャラクターも含む全員の立ち絵を追加。'),
      entry('Gacha banners with filters, and a page for every exchange shop.', 'ガチャバナーと絞り込み、交換所ごとのページ。'),
      entry('Stages show their battle hints, the units they lend you and mid-battle changes.', 'ステージにバトルヒント、貸与ユニット、戦闘中の変化を表示。'),
    ],
  },
  {
    date: '2026-12-10',
    title: tx('First release', '公開'),
    entries: [
      entry('Characters with skills and abilities at every level, a stat calculator, class chains, exclusive equipment, outfits and voices.', 'キャラクター: 全レベルのスキルとアビリティ、ステータス計算、クラスチェンジ、専用装備、衣装、ボイス。'),
      entry('Stages with maps, enemy routes, waves, rewards and drop rates; enemies and weather.', 'ステージ: マップ、敵のルート、ウェーブ、報酬、ドロップ率。敵と天候。'),
      entry('Divine Beasts, equipment, sub skills, charms, events, exchange shops, gachas, missions and a story reader.', '獣神、装備、サブスキル、チャーム、イベント、交換所、ガチャ、ミッション、ストーリー。'),
      entry('Buffs: which characters give the biggest of each effect. Where to get every item and character.', 'バフ: 効果ごとに最大のキャラクター。アイテムとキャラクターの入手方法。'),
    ],
  },
];

export const latestKey = () => `changelog:${RELEASES[0].date}`;

const SEEN_KEY = 'montd.seen';
const seen = createSeenStore(SEEN_KEY);
export const restoreSeen = seen.restore;
export const markSeen = seen.markSeen;
export const useShouldShow = seen.useShouldShow;
const RELEASE_KEYS = RELEASES.map((r) => `changelog:${r.date}`);
/** Releases since the last one the reader saw, for the menu badge. */
export const useUnseenReleases = () => seen.useUnseenCount(RELEASE_KEYS);
/** A first visit has nothing to catch up on. */
export const isFreshVisitor = () => seen.isFresh();
