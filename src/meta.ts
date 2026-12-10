// Page titles and descriptions, applied at runtime by usePageMeta.
import { createSiteMeta, type PageMeta } from '@altterisk/game-hub/meta';
import { HUB_GAME, SITE_NAME } from './data';

export type { PageMeta };

export const DEFAULT_DESCRIPTION =
  'Fan-made Monster Musume TD database: every monster girl with her rarity, element, class, skills, abilities, outfits, battle sprites and story art, plus equipment and gallery art.';

export const site = createSiteMeta({
  game: HUB_GAME,
  url: 'https://montd.altterisk.cc',
  name: SITE_NAME,
  format: (title, s) => `${title} · ${s.name}`,
  defaultDescription: DEFAULT_DESCRIPTION,
});

/** Index pages, keyed by path. */
export const LIST_META: Record<string, PageMeta> = {
  '': { title: '', description: DEFAULT_DESCRIPTION },
  '/characters': {
    title: 'Characters',
    description: 'Every Monster Musume TD monster girl and outfit: rarity, element, class, tribe and traits. Filter by rarity, element and class.',
  },
  '/equipment': {
    title: 'Equipment',
    description: 'Monster Musume TD equipment, unique weapons, class icons, weapon types and elements by name.',
  },
  '/subskills': { title: 'Sub skills', description: 'Every Monster Musume TD sub skill: rarity, effect, combine recipe and where it drops.' },
  '/stages': { title: 'Stages', description: 'Every Monster Musume TD stage: enemies, stamina, rewards and drop rates.' },
  '/beasts': { title: 'Divine Beasts', description: 'Monster Musume TD Divine Beasts (獣神): skills, summon stats and team buffs.' },
  '/exchange': { title: 'Exchange', description: 'Monster Musume TD exchange shops: what each event currency, medal and ticket buys.' },
  '/events': { title: 'Events', description: 'Monster Musume TD events: banners, periods, stages and exchange shops.' },
  '/enemies': { title: 'Enemies', description: 'Every Monster Musume TD enemy: stats, element, tribe and the stages it appears in.' },
  '/weather': { title: 'Weather', description: 'Every Monster Musume TD weather: what it does, which skills and enemies bring it, and who gets stronger in it.' },
  '/gachas': { title: 'Gachas', description: 'Monster Musume TD gachas: periods, costs, featured characters and line-ups.' },
  '/missions': { title: 'Missions', description: 'Monster Musume TD missions: normal, daily, weekly and event missions with their rewards.' },
  '/buffs': { title: 'Buffs', description: 'Which Monster Musume TD characters give the biggest of each effect: attack, damage, defense, cost and more.' },
  '/story': { title: 'Story', description: 'Monster Musume TD story text: the main story, event stories and every character\'s stories.' },
  '/gallery': { title: 'Gallery', description: 'Monster Musume TD gallery art, announcement images and event banners.' },
};

export const NOT_FOUND_META: PageMeta = { title: 'Page not found', description: DEFAULT_DESCRIPTION, noindex: true };
