import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  EntityPreview, LanguageSuggest, SegmentedButtons, SettingRow, SiteShell, homeLink, routerLinks, type HubMenuGroup, type NavIconName,
} from '@altterisk/game-hub';
import { HUB, LANG, LANG_CONFIG, SUGGEST, saveLang, setLang, tx } from './i18n';
import { HUB_GAME } from './data';
import { charQuerySuggest, loadPreview, previewKey, renderPreview, searchEntries } from './hubExtras';
import { useUnseenReleases } from './changelog';
import { ChangelogDialog } from './pages/Changelog';
import { LIST_META } from './meta';
import { usePageMeta } from './usePageMeta';

/** The build's date: shown at the foot of Settings and sent with feedback. */
declare const __BUILD_DATE__: string | undefined;
const VERSION = typeof __BUILD_DATE__ === 'string' ? __BUILD_DATE__ : undefined;

/** Set in the deploy's settings only; without it there is no feedback button. */
const FEEDBACK_URL: string | undefined = import.meta.env.VITE_FEEDBACK_URL;

const renderLink = routerLinks(Link, 'to');

/** The sidebar (1280px and wider) and the phone drawer: every page, grouped by what it holds. */
const GROUPS: [title: string | null, items: [href: string, label: string, icon: NavIconName][]][] = [
  [null, [['/', tx('Home', 'ホーム'), 'home']]],
  [tx('Database', 'データベース'), [
    ['/characters', tx('Characters', 'キャラクター'), 'units'], ['/beasts', tx('Divine Beasts', '獣神'), 'prince'],
    ['/equipment', tx('Equipment', '装備'), 'equipment'], ['/subskills', tx('Sub skills', 'サブスキル'), 'equipment'],
    ['/charms', tx('Charms', 'チャーム'), 'equipment'],
  ]],
  [tx('Tools', 'ツール'), [['/buffs', tx('Buffs', 'バフ'), 'buffs']]],
  [tx('Play', 'プレイ'), [
    ['/events', tx('Events', 'イベント'), 'events'], ['/stages', tx('Stages', 'ステージ'), 'stages'], ['/enemies', tx('Enemies', '敵'), 'enemies'],
    ['/weather', tx('Weather', '天候'), 'weather'], ['/exchange', tx('Exchange', '交換所'), 'collection'], ['/gachas', tx('Gachas', 'ガチャ'), 'gacha'],
    ['/missions', tx('Missions', 'ミッション'), 'quests'],
  ]],
  [tx('Art', 'アート'), [['/viewer', tx('Viewer', 'ビューア'), 'people'], ['/gallery', tx('Gallery', 'ギャラリー'), 'banners'], ['/story', tx('Story', 'ストーリー'), 'story']]],
  [tx('Site', 'サイト'), [['/changelog', tx("What's new", '更新情報'), 'changelog']]],
];
const NAV = GROUPS.flatMap(([, items]) => items);

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

export default function App() {
  // list pages here; the character page and NotFound call usePageMeta themselves
  const { pathname } = useLocation();
  usePageMeta(LIST_META[pathname.replace(/\/$/, '')] ?? null);
  const navigate = useNavigate();
  const unseen = useUnseenReleases();
  const menu: HubMenuGroup[] = GROUPS.map(([title, items]) => ({
    title: title ?? undefined,
    items: items.map(([href, label, icon]) => ({
      href, label, icon, active: isActive(pathname, href),
      ...(href === '/changelog' && unseen > 0 ? { badge: unseen, badgeLabel: tx(unseen === 1 ? '1 unseen update' : `${unseen} unseen updates`, `未読の更新${unseen}件`) } : {}),
    })),
  }));
  return (
    <SiteShell
      game={HUB_GAME}
      logo={<img src="/logo.png" alt="" />}
      renderHomeLink={homeLink(Link, 'to')}
      nav={NAV.map(([href, label]) => (
        <Link key={href} to={href} className="hub-bar__link" aria-current={isActive(pathname, href) ? 'page' : undefined}>{label}</Link>
      ))}
      menu={menu}
      sidebar={{ labels: HUB.sidebar }}
      search={{ load: () => searchEntries(NAV.map(([href, label]) => [href, label])), navigate, suggest: charQuerySuggest, labels: HUB.search }}
      renderLink={renderLink}
      settings={{
        label: HUB.settingsButton,
        panel: {
          ids: true, sound: true, version: VERSION, labels: HUB.settings,
          sections: [{
            title: tx('Language', '言語'),
            children: (
              <SettingRow label={tx('Language', '言語')}
                hint={tx('The interface and game text. English game text is translated where possible, else the game\'s Japanese; Japanese pages live under /ja/.',
                  'サイトの表示とゲームテキスト。日本語ではゲームのテキストをそのまま表示します。')}>
                <SegmentedButtons label={tx('Language', '言語')} selected={LANG} onToggle={(v) => { if (v !== LANG) setLang(v === 'ja' ? 'ja' : 'en'); }}
                  options={[{ value: 'en', label: 'English' }, { value: 'ja', label: '日本語' }]} />
              </SettingRow>
            ),
          }],
        },
        feedback: FEEDBACK_URL ? { endpoint: FEEDBACK_URL, site: 'montd', version: VERSION } : undefined,
      }}
      belowBar={<LanguageSuggest config={LANG_CONFIG} current={LANG} labels={SUGGEST} onSwitch={setLang} onKeep={saveLang} />}
      barLabels={HUB.bar}
      errorLabels={HUB.error}
      skipLabel={HUB.skip}
      resetKey={pathname}
      displayFont
      footer={{
        links: [{ label: tx('Source', 'ソース'), href: 'https://github.com/anyabot/MonTD-Database' }],
        legal: tx('Monster Musume TD art and data © DMM GAMES. Fan-made site, not affiliated with the game\'s publisher.',
          'モンスター娘TDの画像・データ © DMM GAMES。非公式のファンサイトで、運営とは関係ありません。'),
        labels: HUB.footer,
      }}
    >
      <Outlet />
      <ChangelogDialog />
      <EntityPreview match={previewKey} load={loadPreview} render={renderPreview} loadingLabel={tx('Loading…', '読み込み中…')} />
    </SiteShell>
  );
}
