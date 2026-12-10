import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { HomeHero, LoadState, SectionHead, SectionTiles, UnitGrid, UnitTile, routerLinks } from '@altterisk/game-hub';
import { TimeLeft, useNow } from '@altterisk/game-hub/time';
import {
  byRelease, displayName, img, useArt, useCharacters, useEvents, useGachas, useMeta, useStages, SITE_NAME, type GameEvent,
} from '../data';
import { HOME_ART } from '../homeArt';

const renderLink = routerLinks(Link, 'to');

/** Game times are Japan time; event openings are stored 1000 years early ("1026/12/03" = 2026/12/03). */
function jst(s: string | undefined): number {
  const m = /^(\d{4})[-/](\d{2})[-/](\d{2})[ T]?(\d{2}:\d{2}(?::\d{2})?)?/.exec(s ?? '');
  if (!m) return NaN;
  const year = Number(m[1]) < 2000 ? Number(m[1]) + 1000 : Number(m[1]);
  return Date.parse(`${year}-${m[2]}-${m[3]}T${(m[4] ?? '00:00').padEnd(8, ':00').slice(0, 8)}+09:00`);
}
/** "12/03 11:00" in Japan time */
const short = (t: number) => new Date(t).toLocaleString('en-US', { timeZone: 'Asia/Tokyo', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace(',', '');
/** Permanent content closes decades ahead (2122): it is not "running" in the timed sense. */
const timed = (end: string | undefined) => jst(end) < Date.parse('2040-01-01');
const LEFT = { left: (x: string) => `Ends in ${x}`, upcoming: (x: string) => `Starts in ${x}` };

/** What is on right now: events, rate-up gachas and the weekend Premium Dungeon rotation. */
function NowRunning() {
  const now = useNow(60_000);
  const { data: events } = useEvents();
  const { data: gachas } = useGachas();
  const { data: stages } = useStages();
  const { data: art } = useArt();
  const open = (a?: string, b?: string) => now !== null && jst(a) <= now && now < jst(b);
  const running = useMemo(() => (events ?? []).filter((e) => e.close && timed(e.close) && open(e.open, e.close)).sort((a, b) => jst(a.close) - jst(b.close)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, now]);
  const rateUps = useMemo(() => (gachas ?? []).filter((g) => g.pickup?.length && timed(g.end) && open(g.start, g.end)).sort((a, b) => jst(a.end) - jst(b.end)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gachas, now]);
  // Premium Dungeon: a pair of stages each weekend; the open pair, else the next window, else the latest one
  const premium = useMemo(() => {
    const wins = new Map<string, { start: string; end: string; names: string[] }>();
    for (const s of stages ?? []) {
      if (s.cat !== 7 || !s.open || !s.close) continue;
      const k = `${s.open}|${s.close}`;
      const w = wins.get(k) ?? { start: s.open, end: s.close, names: [] };
      w.names.push(s.name);
      wins.set(k, w);
    }
    const list = [...wins.values()].sort((a, b) => jst(a.start) - jst(b.start));
    if (now === null) return null;
    return list.find((w) => open(w.start, w.end)) ?? list.find((w) => jst(w.start) > now) ?? list[list.length - 1] ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stages, now]);
  const bannerOf = (e: GameEvent) => {
    const files = art?.events.find((x) => x.id === e.banner)?.files;
    const f = files?.find((x) => x.startsWith('banner_event')) ?? files?.[0];
    return e.banner && f ? img.event(e.banner, f) : null;
  };
  if (now === null) return null;
  const premiumOpen = premium && open(premium.start, premium.end);
  return (
    <>
      <SectionHead title="Now running" more={{ href: '/events', label: 'All events' }} renderLink={renderLink} />
      <div className="montd-running">
        {running.map((e) => {
          const b = bannerOf(e);
          return (
            <article key={e.id} className="montd-running__card">
              {b ? <img className="montd-running__art" src={b} alt="" loading="lazy" /> : <span className="montd-running__art montd-card__art--none" />}
              <div className="montd-running__body">
                <span className="hub-badge">Event</span>
                <Link to={`/stages?cat=event&ch=${e.id}`} className="montd-running__title">{e.name}</Link>
                <span className="montd-muted">{short(jst(e.open))} – {short(jst(e.close))} JST</span>
                <TimeLeft window={{ start: jst(e.open), end: jst(e.close) }} labels={LEFT} />
              </div>
            </article>
          );
        })}
        {rateUps.map((g) => (
          <article key={g.id} className="montd-running__card">
            <div className="montd-running__body">
              <span className="hub-badge hub-badge--accent">Rate up</span>
              <Link to={`/gachas?q=${encodeURIComponent(g.title)}`} className="montd-running__title">{g.title}</Link>
              <span className="montd-muted">{short(jst(g.start))} – {short(jst(g.end))} JST</span>
              <TimeLeft window={{ start: jst(g.start), end: jst(g.end) }} labels={LEFT} />
              <span className="montd-running__units">
                {g.pickup!.map((id) => <Link key={id} to={`/characters/${id}`}><img src={img.char(id, 0, true)} alt="" loading="lazy" /></Link>)}
              </span>
            </div>
          </article>
        ))}
        {premium && (
          <article className="montd-running__card">
            <div className="montd-running__body">
              <span className="hub-badge">{premiumOpen ? 'Dungeon' : jst(premium.start) > now ? 'Dungeon · next' : 'Dungeon · last'}</span>
              <Link to="/stages?cat=dungeon" className="montd-running__title">Premium Dungeon: {premium.names.join(', ')}</Link>
              <span className="montd-muted">{short(jst(premium.start))} – {short(jst(premium.end))} JST · opens a pair each weekend</span>
              {premiumOpen && <TimeLeft window={{ start: jst(premium.start), end: jst(premium.end) }} labels={LEFT} />}
            </div>
          </article>
        )}
        {!running.length && !rateUps.length && !premium && <p className="montd-muted">Nothing running right now.</p>}
      </div>
    </>
  );
}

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
      <NowRunning />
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
