// Site language (English / 日本語). The address decides it: English has no prefix (/characters/1), Japanese lives
// under /ja/ (/ja/characters/1), so shared links and search engines get the language they point at. On a first
// visit the init script (game-hub languageInitScript, vite.config.ts) moves a reader to /ja/ when they chose
// Japanese before or their browser prefers it. In Japanese the interface is Japanese and game text is the game's own.
import { createSetting } from '@altterisk/game-hub/persist';
import { languageBase, languagePath, splitLanguagePath, type LanguageConfig } from '@altterisk/game-hub';
import type {
  ErrorBoundaryLabels, FilterPanelLabels, HubBarLabels, HubFooterLabels, HubSidebarLabels, ListToolbarLabels, LoadStateLabels,
  PagerLabels, SettingsLabels, SiteSearchLabels, UnitNeighborsLabels,
} from '@altterisk/game-hub';

export type Lang = 'en' | 'ja';

/** The saved key is the old game-text setting's, so a reader who picked Japanese text keeps it. */
export const LANG_CONFIG: LanguageConfig<Lang> & { savedKey: string } = { languages: ['en', 'ja'], savedKey: 'montd.gameText' };

/** This page's language, from its address; fixed for the page's life (switching reloads). English in the build. */
export const LANG: Lang = typeof location === 'undefined' ? 'en' : splitLanguagePath(LANG_CONFIG, location.pathname).lang;
export const JA = LANG === 'ja';
/** The router basename and link prefix: "/ja" or "". */
export const LANG_BASE = languageBase(LANG_CONFIG, LANG);
if (typeof document !== 'undefined') document.documentElement.lang = LANG;

const saved = createSetting<Lang | null>({
  key: LANG_CONFIG.savedKey,
  initial: null,
  sanitize: (raw) => (raw === 'ja' || raw === 'en' ? raw : null),
});

/** Remember the reader's choice without leaving the page. */
export const saveLang = (lang: Lang) => saved.set(lang);

/** Remember the choice and open this page in that language. */
export function setLang(next: Lang) {
  saved.set(next);
  if (next === LANG || typeof location === 'undefined') return;
  const here = splitLanguagePath(LANG_CONFIG, location.pathname).path;
  location.assign(languagePath(LANG_CONFIG, next, here) + location.search + location.hash);
}

export const useLang = (): Lang => LANG;

/** The English or the Japanese, by the page's language. */
export const tx = (en: string, ja: string): string => (JA ? ja : en);

/** TimeLeft labels: "Ends in 2d 3h". */
export const TIME_LEFT = JA
  ? { left: (x: string) => `終了まで ${x}`, upcoming: (x: string) => `開始まで ${x}` }
  : { left: (x: string) => `Ends in ${x}`, upcoming: (x: string) => `Starts in ${x}` };

/** The X costume badge (the game's Xコスチューム): the outfit is all-ages, it only unlocks adult scenes. */
export const X_COSTUME = {
  label: tx('X costume', 'Xコスチューム'),
  hint: tx('An X costume: the outfit itself is all-ages; it also unlocks adult scenes, which this site leaves out.',
    'Xコスチューム: 衣装自体は全年齢向けです。成人向けシーンも解放されますが、このサイトには載せていません。'),
};

/** "Water · 水", or one name when both are the same (Japanese pages). */
export const both = (a: string, b: string): string => (a === b ? a : `${a} · ${b}`);

/** A count with its noun: tn(3, 'stage', 'stages', 'ステージ') -> "3 stages" / "3ステージ". */
export const tn = (n: number, one: string, many: string, ja: string): string => (JA ? `${n.toLocaleString()}${ja}` : `${n.toLocaleString()} ${n === 1 ? one : many}`);

/** The one-time language line, each in the language it offers. */
export const SUGGEST = {
  ja: { message: 'このサイトは日本語でも表示できます。', switchTo: '日本語で表示', keep: 'English のまま' },
  en: { message: 'This site is also available in English.', switchTo: 'Show English', keep: '日本語のまま' },
};

/** Labels for game-hub's own parts (bar, footer, pager, filters, settings...): undefined keeps the hub's English. */
export const HUB = (() => {
  if (!JA) return {} as Record<string, undefined>;
  const bar: Partial<HubBarLabels> = { switchGame: 'ゲームを切り替え', allGames: 'すべてのゲーム', here: '表示中', menu: 'メニュー', closeMenu: 'メニューを閉じる' };
  const footer: Partial<HubFooterLabels> = {
    source: 'ソース', portfolio: 'ポートフォリオ', donate: 'Ko-fi', allGames: 'すべてのゲーム',
    rights: (owner, title) => `非公式のファンサイトです。${title}の画像・データ・その他のゲーム素材は${owner}に帰属します。`,
    unowned: '非公式のファンサイトです。ゲームの画像・音声・テキストは各権利者に帰属します。',
    license: 'サイトのコード: AGPL-3.0',
  };
  const error: Partial<ErrorBoundaryLabels> = { title: 'このページで問題が発生しました。', hint: 'もう一度試すか、ページを再読み込みしてください。', retry: '再試行' };
  const pager: Partial<PagerLabels> = { first: '« 最初', prev: '‹ 前', next: '次 ›', last: '最後 »', page: (p, n) => `${p} / ${n} ページ`, jump: 'ページへ移動' };
  const load: Partial<LoadStateLabels> = { loading: '読み込み中…', error: 'データを読み込めませんでした。', retry: '再試行' };
  const toolbar: Partial<ListToolbarLabels> = { clearFilters: '絞り込みを解除' };
  const filters: Partial<FilterPanelLabels> = { filters: '絞り込み', show: '絞り込みを表示', hide: '絞り込みを隠す', more: 'その他の絞り込み', fewer: '絞り込みを減らす' };
  const settings: Partial<SettingsLabels> = {
    title: '設定', close: '閉じる',
    motion: 'アニメーション', motionHint: '回転する枠、演出、ページの切り替え。',
    motionSystem: '端末の設定に従う', motionReduce: '減らす', motionFull: 'すべて',
    sound: '音量', master: '全体', voice: 'ボイス', music: 'BGM',
    feedback: 'フィードバック', feedbackHint: '不具合、載っていないデータ、ご提案など。', feedbackButton: 'フィードバックを送る',
    display: '表示', ids: '内部ID', idsHint: '一覧やページ見出しのキャラクター番号。',
    contrast: 'ハイコントラスト', contrastHint: '補助テキストと罫線を明るくし、背景の絵を消します。',
    on: 'オン', off: 'オフ', version: (v) => `バージョン ${v}`,
  };
  const neighbors: Partial<UnitNeighborsLabels> = { nav: 'この一覧のキャラクター', prev: '前へ', next: '次へ', back: '一覧へ戻る' };
  const sidebar: Partial<HubSidebarLabels> = { nav: 'コンテンツ', collapse: 'サイドバーを畳む', expand: 'サイドバーを開く' };
  const search: Partial<SiteSearchLabels> = { button: '検索', placeholder: 'キャラクター・装備・ページを検索', recent: '最近の検索', empty: '見つかりません', loading: '読み込み中…', results: '検索結果' };
  const queryStatus = { searchingFor: '検索条件:', ignored: '（無視）', loading: '読み込み中…' };
  const querySyntax = { summary: '検索の書き方', examples: '例' };
  return {
    queryStatus, querySyntax,
    bar, footer, error, pager, load, toolbar, filters, settings, neighbors, sidebar, search,
    settingsButton: '設定', skip: '本文へ移動', clearSearch: '検索をクリア',
  };
})();
