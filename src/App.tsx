import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { EntityPreview, SegmentedButtons, SettingRow, SiteShell, homeLink, routerLinks, type HubMenuGroup, type NavIconName } from '@altterisk/game-hub';
import { gameTextSetting, useGameText } from './gameText';
import { HUB_GAME } from './data';
import { charQuerySuggest, loadPreview, previewKey, renderPreview, searchEntries } from './hubExtras';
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
  [null, [['/', 'Home', 'home']]],
  ['Database', [['/characters', 'Characters', 'units'], ['/beasts', 'Divine Beasts', 'prince'], ['/equipment', 'Equipment', 'equipment'], ['/subskills', 'Sub skills', 'equipment'], ['/charms', 'Charms', 'equipment']]],
  ['Tools', [['/buffs', 'Buffs', 'buffs']]],
  ['Play', [['/events', 'Events', 'events'], ['/stages', 'Stages', 'stages'], ['/enemies', 'Enemies', 'enemies'], ['/weather', 'Weather', 'weather'], ['/exchange', 'Exchange', 'collection'], ['/gachas', 'Gachas', 'gacha'], ['/missions', 'Missions', 'quests']]],
  ['Art', [['/gallery', 'Gallery', 'banners'], ['/story', 'Story', 'story']]],
];
const NAV = GROUPS.flatMap(([, items]) => items);

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

export default function App() {
  // list pages here; the character page and NotFound call usePageMeta themselves
  const { pathname } = useLocation();
  usePageMeta(LIST_META[pathname.replace(/\/$/, '')] ?? null);
  const navigate = useNavigate();
  const gameText = useGameText();
  const menu: HubMenuGroup[] = GROUPS.map(([title, items]) => ({
    title: title ?? undefined,
    items: items.map(([href, label, icon]) => ({ href, label, icon, active: isActive(pathname, href) })),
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
      sidebar
      search={{ load: () => searchEntries(NAV.map(([href, label]) => [href, label])), navigate, suggest: charQuerySuggest }}
      renderLink={renderLink}
      settings={{
        panel: {
          ids: true, sound: true, version: VERSION,
          sections: [{
            title: 'Game text',
            children: (
              <SettingRow label="Language" hint="Item, shop, gacha, stage and enemy names, skill texts and briefings. English where translated, else the game's Japanese.">
                <SegmentedButtons label="Game text language" selected={gameText} onToggle={(v) => gameTextSetting.set(v === 'ja' ? 'ja' : 'en')}
                  options={[{ value: 'en', label: 'English' }, { value: 'ja', label: '日本語' }]} />
              </SettingRow>
            ),
          }],
        },
        feedback: FEEDBACK_URL ? { endpoint: FEEDBACK_URL, site: 'montd', version: VERSION } : undefined,
      }}
      resetKey={pathname}
      displayFont
      footer={{
        links: [{ label: 'Source', href: 'https://github.com/anyabot/MonTD-Database' }],
        legal: 'Monster Musume TD art and data © DMM GAMES. Fan-made site, not affiliated with the game\'s publisher.',
      }}
    >
      <Outlet />
      <EntityPreview match={previewKey} load={loadPreview} render={renderPreview} />
    </SiteShell>
  );
}
