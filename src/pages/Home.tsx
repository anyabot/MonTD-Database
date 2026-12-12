import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { HomeHero, LoadState, SectionHead, SectionTiles, UnitGrid, UnitTile, routerLinks } from '@altterisk/game-hub';
import { TimeLeft, useNow } from '@altterisk/game-hub/time';
import {
  byRelease, displayName, img, useArt, useCharacters, useEvents, useGachas, useMeta, useStages, SITE_NAME, type GameEvent,
} from '../data';
import { HOME_ART } from '../homeArt';
import { jst } from '../when';
import { HUB, JA, TIME_LEFT, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');

/** "12/03 11:00" in Japan time */
const short = (t: number) => new Date(t).toLocaleString(JA ? 'ja-JP' : 'en-US', { timeZone: 'Asia/Tokyo', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace(',', '');
/** Permanent content closes decades ahead (2122): it is not "running" in the timed sense. */
const timed = (end: string | undefined) => jst(end) < Date.parse('2040-01-01');
const LEFT = TIME_LEFT;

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
      <SectionHead title={tx('Now running', '開催中')} more={{ href: '/events', label: tx('All events', 'イベント一覧') }} renderLink={renderLink} />
      <div className="montd-running">
        {running.map((e) => {
          const b = bannerOf(e);
          return (
            <article key={e.id} className="montd-running__card">
              {b ? <img className="montd-running__art" src={b} alt="" loading="lazy" /> : <span className="montd-running__art montd-card__art--none" />}
              <div className="montd-running__body">
                <span className="hub-badge">{tx('Event', 'イベント')}</span>
                <Link to={`/stages?cat=event&ch=${e.id}`} className="montd-running__title">{e.name}</Link>
                <span className="montd-muted">{short(jst(e.open))} – {short(jst(e.close))} JST</span>
                <TimeLeft window={{ start: jst(e.open), end: jst(e.close) }} labels={LEFT} />
              </div>
            </article>
          );
        })}
        {rateUps.map((g) => (
          <article key={g.id} className="montd-running__card">
            {g.art && <Link to={`/gachas/${encodeURIComponent(g.id)}`} tabIndex={-1} aria-hidden="true"><img className="montd-running__art" src={img.gacha(g.art)} alt="" loading="lazy" /></Link>}
            <div className="montd-running__body">
              <span className="hub-badge hub-badge--accent">{tx('Rate up', '確率アップ')}</span>
              <Link to={`/gachas/${encodeURIComponent(g.id)}`} className="montd-running__title">{g.title}</Link>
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
              <span className="hub-badge">{premiumOpen ? tx('Dungeon', 'ダンジョン') : jst(premium.start) > now ? tx('Dungeon · next', 'ダンジョン · 次回') : tx('Dungeon · last', 'ダンジョン · 前回')}</span>
              <Link to="/stages?cat=dungeon" className="montd-running__title">{tx('Premium Dungeon: ', 'プレミアムダンジョン: ')}{premium.names.join(', ')}</Link>
              <span className="montd-muted">{short(jst(premium.start))} – {short(jst(premium.end))} JST · {tx('opens a pair each weekend', '毎週末に2つ開催')}</span>
              {premiumOpen && <TimeLeft window={{ start: jst(premium.start), end: jst(premium.end) }} labels={LEFT} />}
            </div>
          </article>
        )}
        {!running.length && !rateUps.length && !premium && <p className="montd-muted">{tx('Nothing running right now.', '現在開催中のものはありません。')}</p>}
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
        eyebrow={tx('Monster Musume TD', 'モンスター娘TD')}
        title={SITE_NAME}
        sub={tx('Characters with skills and stat calculator, stages with drops, Divine Beasts, exchange shops and gachas, from the game\'s own files.', 'スキルとステータス計算付きのキャラクター、ドロップ付きのステージ、獣神、交換所、ガチャ。ゲームのファイルから作成。')}
        links={[{ href: '/characters', label: tx('Characters', 'キャラクター') }, { href: '/stages', label: tx('Stages', 'ステージ') }, { href: '/viewer', label: tx('Viewer', 'ビューア') }, { href: '/gallery', label: tx('Gallery', 'ギャラリー') }]}
        renderLink={renderLink}
      />
      <NowRunning />
      <SectionHead title={tx('Latest characters', '新キャラクター')} note={latest ? tx(`Newest release ${latest}`, `最新実装 ${latest}`) : undefined}
        more={{ href: '/characters?sort=new', label: tx('All characters', 'キャラクター一覧') }} renderLink={renderLink} />
      <LoadState loading={loading} error={error} labels={HUB.load} />
      <UnitGrid density="icon" className="montd-home-units">
        {fresh.map((c) => (
          <UnitTile key={c.id} density="icon" href={`/characters/${c.id}`} renderLink={renderLink}
            art={<img src={img.char(c.id)} alt="" loading="lazy" />} title={displayName(c)} />
        ))}
      </UnitGrid>
      <SectionHead title={tx('Browse', 'コンテンツ')} />
      <SectionTiles renderLink={renderLink} items={[
        { href: '/characters', title: tx('Characters', 'キャラクター'), count: n.characters, desc: tx('Icons, battle sprites, story art and voices', 'アイコン、バトルキャラ、立ち絵、ボイス'), art: { src: HOME_ART.characters, pos: '50% 25%' } },
        { href: '/equipment', title: tx('Equipment', '装備'), count: n.equipment, desc: tx('Equipment, unique weapons and class icons', '装備、専用装備、クラスアイコン'), art: { src: HOME_ART.equipment, fit: 'contain' } },
        { href: '/beasts', title: tx('Divine Beasts', '獣神'), desc: tx('Skills, summon stats and team buffs', 'スキル、召喚ステータス、編成バフ'), art: { src: HOME_ART.beasts } },
        { href: '/stages', title: tx('Stages', 'ステージ'), desc: tx('Enemies, rewards and drop rates', '敵、報酬、ドロップ率'), art: { src: HOME_ART.stages } },
        { href: '/events', title: tx('Events', 'イベント'), desc: tx('Event stages and exchange shops', 'イベントステージと交換所'), art: { src: HOME_ART.events } },
        { href: '/gachas', title: tx('Gachas', 'ガチャ'), desc: tx('Featured characters and line-ups', 'ピックアップと排出キャラクター'), art: { src: HOME_ART.gachas } },
        { href: '/gallery', title: tx('Gallery', 'ギャラリー'), count: n.gallery, desc: tx('Gallery art, announcements and event banners', 'ギャラリー、お知らせ画像、イベントバナー、立ち絵'), art: { src: HOME_ART.gallery } },
      ]} />
      {meta && <p className="montd-built">{tx(`Data built ${meta.built} from the game's files. English text is translated where possible, else shown in Japanese as the game holds it.`, `データ更新 ${meta.built}（ゲームのファイルから作成）。`)}</p>}
    </>
  );
}
