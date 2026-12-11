import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Breadcrumbs, EmptyState, LoadState, MetaChip, MetaChips, PageHeader, ReadingSizeControl, StoryLines, routerLinks, useReadingSize,
  type StoryLineView,
} from '@altterisk/game-hub';
import { img, storyBg, storyGroupKey, useCharacters, useStages, useStory, useStoryIndex, type StoryLine } from '../data';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { cardCharacters, episodeTitle, groupTitle } from './Story';
import { HUB, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');
const SECTION: Record<string, [label: string, tab: string]> = {
  main: [tx('Main story', 'メインストーリー'), ''], event: [tx('Events', 'イベント'), '?tab=event'], unit: [tx('Characters', 'キャラクター'), '?tab=unit'], other: [tx('Other', 'その他'), '?tab=other'],
};

/** One story as text: background changes as scene breaks, speakers linked to their character when the name is one card's. */
export default function StoryDetail() {
  const { id } = useParams();
  const { data: index, loading, error } = useStoryIndex();
  const { data: lines, loading: linesLoading, error: linesError } = useStory(id);
  const { data: chars } = useCharacters();
  const { data: stages } = useStages();
  const [size] = useReadingSize();
  const e = index?.find((x) => x.id === id);
  const cards = useMemo(() => cardCharacters(chars), [chars]);
  const title = e ? episodeTitle(e) : '';
  const group = e ? groupTitle(e, cards) : '';
  usePageMeta(!index ? null : !e ? NOT_FOUND_META : {
    title: `${group} ${title}`,
    description: tx(`${group} — ${title}: Monster Musume TD story text.`, `${group} — ${title}：モンスター娘TDのストーリー。`),
  });

  // a speaker's name -> the character it names, when exactly one card goes by that name
  const speaker = useMemo(() => {
    const by = new Map<string, Set<number>>();
    for (const c of chars ?? []) {
      if (!c.card || !c.name) continue;
      // the Japanese name, and the English one the English story uses
      for (const n of new Set([c.name, c.nameEn].filter(Boolean) as string[])) {
        if (!by.has(n)) by.set(n, new Set());
        by.get(n)!.add(c.card);
      }
    }
    // in a character's own story, her name is her even when other cards share it
    const own = e?.kind === 'unit' ? cards.get(e.card ?? 0) : undefined;
    return (name: string) => {
      if (own && (own.name === name || own.nameEn === name)) return own;
      const set = by.get(name);
      return set?.size === 1 ? cards.get([...set][0]) : undefined;
    };
  }, [chars, cards, e]);

  const views = useMemo(() => (lines ?? []).map((l: StoryLine): StoryLineView[] => {
    if (l[0] === 'bg') return [{ kind: 'place', text: <img className="montd-story-bg" src={storyBg(l[1])} alt="" loading="lazy" /> }];
    if (l[0] === 'n') return [{ kind: 'narration', text: l[1] }];
    if (l[0] === 'sel') return l[1].map((t) => ({ kind: 'choice', text: t }));
    const c = speaker(l[1]);
    return [{
      kind: 'say', name: l[1], text: l[2],
      ...(c ? { nameHref: `/characters/${c.id}`, avatar: <img src={img.char(c.id, 0, true)} alt="" width={40} height={40} loading="lazy" /> } : {}),
    }];
  }).flat(), [lines, speaker]);

  if (!index) return <LoadState loading={loading} error={error} labels={HUB.load} />;
  if (!e) {
    return (
      <>
        <h1 className="montd-visually-hidden">{tx('Story not found', 'ストーリーが見つかりません')}</h1>
        <EmptyState title={tx('Story not found', 'ストーリーが見つかりません')} hint={tx(`No story with ID ${id}.`, `ID ${id} のストーリーはありません。`)}
          action={<Link className="hub-btn" to="/story">{tx('All stories', 'ストーリー一覧')}</Link>} />
      </>
    );
  }
  const key = storyGroupKey(e);
  const siblings = index.filter((x) => storyGroupKey(x) === key).sort((a, b) => (a.side ?? 0) - (b.side ?? 0) || a.order - b.order);
  const at = siblings.indexOf(e);
  const prev = siblings[at - 1];
  const next = siblings[at + 1];
  const stage = e.quest ? stages?.find((s) => s.id === e.quest) : undefined;
  const [section, tab] = SECTION[e.kind];
  const owner = e.kind === 'unit' ? cards.get(e.card ?? 0) : undefined;
  const nav = (
    <nav className="montd-story-nav" aria-label={tx('Stories in this group', 'このグループのストーリー')}>
      {prev ? <Link className="hub-btn" to={`/story/${prev.id}`}>← {episodeTitle(prev)}</Link> : <span />}
      {next ? <Link className="hub-btn" to={`/story/${next.id}`}>{episodeTitle(next)} →</Link> : <span />}
    </nav>
  );

  return (
    <>
      <Breadcrumbs items={[{ label: tx('Story', 'ストーリー'), href: `/story${tab}` }, { label: group }, { label: title }]} renderLink={renderLink} />
      <PageHeader
        title={title}
        subtitle={group}
        id={<span className="hub-id">{e.id}</span>}
        meta={(
          <MetaChips>
            <MetaChip label={tx('Section', '項目')} value={section} href={`/story${tab}`} renderLink={renderLink} />
            {owner && <MetaChip label={tx('Character', 'キャラクター')} value={group} href={`/characters/${owner.id}`} renderLink={renderLink} />}
            {e.side ? <MetaChip label={tx('Kind', '種類')} value={tx('Side story', 'サイドストーリー')} /> : null}
            {e.event ? <MetaChip label={tx('Event', 'イベント')} value={e.group} href="/events" renderLink={renderLink} /> : null}
            {stage && <MetaChip label={e.when === 'after' ? tx('After battle', '戦闘後') : e.when === 'before' ? tx('Before battle', '戦闘前') : tx('Stage', 'ステージ')} value={stage.name} href={`/stages/${stage.id}`} renderLink={renderLink} />}
            <MetaChip label={tx('Lines', '行数')} value={e.lines} />
          </MetaChips>
        )}
        actions={<ReadingSizeControl />}
      />
      {nav}
      <LoadState loading={linesLoading} error={linesError} labels={HUB.load} />
      {lines && (
        <div className="montd-story" style={{ fontSize: `${size}em` }}>
          <StoryLines lines={views} lang="ja" renderLink={renderLink} empty={tx('This story has no text.', 'このストーリーにはテキストがありません。')} />
        </div>
      )}
      {lines && nav}
    </>
  );
}
