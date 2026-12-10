import { Link } from 'react-router-dom';
import { HomeHero, LoadState, SectionHead, SectionTiles, UnitGrid, UnitTile, routerLinks } from '@altterisk/game-hub';
import { byRelease, displayName, img, useCharacters, useMeta, SITE_NAME } from '../data';
import { HOME_ART } from '../homeArt';

const renderLink = routerLinks(Link, 'to');

export default function Home() {
  const { data: chars, loading, error } = useCharacters();
  const { data: meta } = useMeta();
  const n = meta?.counts ?? {};
  // the latest releases (characters, not outfits), newest first
  const fresh = chars ? byRelease(chars.filter((c) => !c.outfit && c.released)).slice(0, 12) : [];
  const latest = fresh[0]?.released;

  return (
    <>
      <HomeHero
        scene={{ src: HOME_ART.hero, pos: '50% 30%' }}
        eyebrow="Monster Musume TD"
        title={SITE_NAME}
        sub="Characters with skills and stat calculator, stages with drops, Divine Beasts, exchange shops and gachas, from the game's own files."
        links={[{ href: '/characters', label: 'Characters' }, { href: '/stages', label: 'Stages' }, { href: '/gallery', label: 'Gallery' }]}
        renderLink={renderLink}
      />
      <SectionHead title="Latest characters" note={latest ? `Newest release ${latest}` : undefined}
        more={{ href: '/characters?sort=new', label: 'All characters' }} renderLink={renderLink} />
      <LoadState loading={loading} error={error} />
      <UnitGrid density="icon" className="montd-home-units">
        {fresh.map((c) => (
          <UnitTile key={c.id} density="icon" href={`/characters/${c.id}`} renderLink={renderLink}
            art={<img src={img.char(c.id)} alt="" loading="lazy" />} title={displayName(c)} />
        ))}
      </UnitGrid>
      <SectionHead title="Browse" />
      <SectionTiles renderLink={renderLink} items={[
        { href: '/characters', title: 'Characters', count: n.characters, desc: 'Icons, battle sprites, story art and voices', art: { src: HOME_ART.characters, pos: '50% 25%' } },
        { href: '/equipment', title: 'Equipment', count: n.equipment, desc: 'Equipment, unique weapons and class icons', art: { src: HOME_ART.equipment, fit: 'contain' } },
        { href: '/beasts', title: 'Divine Beasts', desc: 'Skills, summon stats and team buffs', art: { src: HOME_ART.beasts } },
        { href: '/stages', title: 'Stages', desc: 'Enemies, rewards and drop rates', art: { src: HOME_ART.stages } },
        { href: '/events', title: 'Events', desc: 'Event stages and exchange shops', art: { src: HOME_ART.events } },
        { href: '/gachas', title: 'Gachas', desc: 'Featured characters and line-ups', art: { src: HOME_ART.gachas } },
        { href: '/gallery', title: 'Gallery', count: n.gallery, desc: 'Gallery art, announcements and event banners', art: { src: HOME_ART.gallery } },
      ]} />
      {meta && <p className="montd-built">Data built {meta.built} from the game's files. Names, skills and other text are shown in Japanese, as the game holds them.</p>}
    </>
  );
}
