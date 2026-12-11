import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, LoadState, SearchBox, TabPanel, UrlTabs } from '@altterisk/game-hub';
import { displayName, img, storyBg, storyGroupKey, useArt, useCharacters, useEvents, useStoryIndex, type Character, type StoryEntry } from '../data';
import { HUB, tx } from '../i18n';

type Tab = 'main' | 'event' | 'unit' | 'other';
const TABS: { id: Tab; label: string }[] = [
  { id: 'main', label: tx('Main story', 'メインストーリー') }, { id: 'event', label: tx('Events', 'イベント') }, { id: 'unit', label: tx('Characters', 'キャラクター') }, { id: 'other', label: tx('Other', 'その他') },
];

/** The first character of each card (its base outfit): the face and name a card's stories are filed under. */
export function cardCharacters(chars: Character[] | undefined): Map<number, Character> {
  const m = new Map<number, Character>();
  for (const c of [...(chars ?? [])].sort((a, b) => a.id - b.id)) if (c.card && !m.has(c.card)) m.set(c.card, c);
  return m;
}

/** A story's name within its group: main-story titles repeat their chapter ("序章_01話前半", "１章_01話前半"). */
export const episodeTitle = (e: StoryEntry) => (e.kind === 'main' ? e.title.replace(/^[^_]+_\s*/, '').replace(/^(?:Prologue|Chapter \d+|序章|\d+章) · /, '') : e.title);

/** The heading of a story's group. */
export function groupTitle(e: StoryEntry, cards: Map<number, Character>): string {
  if (e.kind === 'main') return e.chapterEn ?? e.chapter ?? '';
  if (e.kind === 'unit') { const c = cards.get(e.card ?? 0); return c ? displayName(c) : `${tx('Card', 'カード')} ${e.card}`; }
  return [e.group, e.sub].filter(Boolean).join(' · ') || tx('Other', 'その他');
}

interface Group { key: string; title: string; icon?: number; list: StoryEntry[] }

/** A group's picture: the event's banner, else the background its first story opens on; a character's group adds
 *  her standing art. */
interface GroupArt { src: string; banner?: boolean; chara?: string }

/** Every story the game ships outside adult scenes, by main-story chapter, event, character and the rest. */
export default function Story() {
  const [params, setParams] = useSearchParams();
  const { data, loading, error } = useStoryIndex();
  const { data: chars } = useCharacters();
  const { data: events } = useEvents();
  const { data: art } = useArt();
  const tab: Tab = TABS.some((t) => t.id === params.get('tab')) ? (params.get('tab') as Tab) : 'main';
  const q = params.get('q') ?? '';
  const set = (changes: Record<string, string | null>) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v) n.set(k, v); else n.delete(k); }
    setParams(n, { replace: true });
  };
  const cards = useMemo(() => cardCharacters(chars), [chars]);

  const groups = useMemo(() => {
    const by = new Map<string, Group>();
    for (const e of data ?? []) {
      if (e.kind !== tab) continue;
      const key = storyGroupKey(e);
      if (!by.has(key)) {
        by.set(key, { key, title: groupTitle(e, cards), icon: e.kind === 'unit' ? cards.get(e.card ?? 0)?.id : undefined, list: [] });
      }
      by.get(key)!.list.push(e);
    }
    const all = [...by.values()];
    for (const g of all) g.list.sort((a, b) => (a.side ?? 0) - (b.side ?? 0) || a.order - b.order);
    // newest first for events and characters; the main story and the rest in the game's order
    if (tab === 'event') all.sort((a, b) => (b.list[0].event ?? 0) - (a.list[0].event ?? 0));
    if (tab === 'unit') all.sort((a, b) => (b.list[0].card ?? 0) - (a.list[0].card ?? 0));
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.flatMap((g) => {
      if (g.title.toLowerCase().includes(needle)) return [g];
      const list = g.list.filter((e) => e.title.toLowerCase().includes(needle));
      return list.length ? [{ ...g, list }] : [];
    });
  }, [data, tab, cards, q]);

  const artOf = useMemo(() => {
    const banner = new Map<number, string>();
    for (const e of events ?? []) {
      const files = art?.events.find((x) => x.id === e.banner)?.files;
      const f = files?.find((x) => x.startsWith('banner_event')) ?? files?.[0];
      if (e.banner && f) banner.set(e.id, img.event(e.banner, f));
    }
    return (g: Group): GroupArt | null => {
      const ev = g.list[0].event;
      if (ev && banner.has(ev)) return { src: banner.get(ev)!, banner: true };
      const bg = g.list.find((e) => e.bg)?.bg;
      const pose = g.icon != null ? chars?.find((c) => c.id === g.icon)?.poses?.[0]?.replace(/\.json$/, '') : undefined;
      if (!bg && !pose) return null;
      return { src: bg ? storyBg(bg, true) : '', chara: pose ? img.pose(pose, true) : undefined };
    };
  }, [events, art, chars]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of data ?? []) c[e.kind] = (c[e.kind] ?? 0) + 1;
    return c;
  }, [data]);

  return (
    <>
      <h1 className="montd-page-title">{tx('Story', 'ストーリー')}</h1>
      <p className="montd-muted">{tx('The game\'s scenario text: English where translated, Japanese otherwise (Settings › Language switches). Adult scenes are left out.', 'ゲームのシナリオテキストです。成人向けシーンは除外しています。')}</p>
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {data && (
        <>
          <UrlTabs label={tx('Story sections', 'ストーリーの項目')} idBase="montd-story" active={tab} onChange={(t) => set({ tab: t === 'main' ? null : t })}
            tabs={TABS.map((t) => ({ ...t, count: counts[t.id] }))} />
          <TabPanel tab={tab} idBase="montd-story">
            <div className="montd-stack">
              <SearchBox value={q} onChange={(v) => set({ q: v || null })} label={tx('Search stories', 'ストーリーを検索')}
                placeholder={tab === 'unit' ? tx('Search by character or story title', 'キャラクター名・タイトルで検索') : tx('Search by title', 'タイトルで検索')} />
              {!groups.length && <EmptyState title={tx('No stories match', '該当するストーリーがありません')} hint={tx('Try a different search.', '別の言葉で検索してください。')} />}
              <div className="montd-story-cards">
                {groups.map((g) => {
                  const a = artOf(g);
                  return (
                    <article key={g.key} className="montd-story-card">
                      <Link className={`montd-story-card__art${a?.banner ? ' montd-story-card__art--banner' : ''}`} to={`/story/${g.list[0].id}`}
                        aria-label={g.title} tabIndex={-1}>
                        {a?.src && <img className="montd-story-card__bg" src={a.src} alt="" loading="lazy" />}
                        {a?.chara && <img className="montd-story-card__chara" src={a.chara} alt="" loading="lazy" />}
                      </Link>
                      <div className="montd-story-card__body">
                        <h2 className="montd-story-card__title">
                          {g.icon != null && <img src={img.char(g.icon, 0, true)} alt="" width={28} height={28} loading="lazy" />}
                          {g.icon != null ? <Link to={`/characters/${g.icon}`}>{g.title}</Link> : g.title}
                          <span className="montd-muted montd-story-card__count">{g.list.length === 1 ? tx('1 story', '1話') : tx(`${g.list.length} stories`, `${g.list.length}話`)}</span>
                        </h2>
                        <ul className="montd-story-eps">
                          {g.list.map((e) => (
                            <li key={e.id}>
                              <Link className="hub-btn hub-btn--sm" to={`/story/${e.id}`}>
                                {e.side ? tx('Side story: ', 'サイドストーリー: ') : ''}{episodeTitle(e)}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </TabPanel>
        </>
      )}
    </>
  );
}
