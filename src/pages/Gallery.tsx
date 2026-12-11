import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  EmptyState, FilterChip, FilterRow, Lightbox, ListToolbar, LoadState, Pager, SearchBox, UrlTabs, queryNorm, type LightboxItem,
} from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { displayName, img, useArt, useBeasts, useCharacters, useStoryArt } from '../data';

const PAGE_SIZE = 48;

interface Pic { key: string; src: string; full?: string; label: string; wide?: boolean; tall?: boolean; search?: string; playable?: boolean }

const TABS = [
  ['gallery', 'Gallery'],
  ['story', 'Story art'],
  ['announce', 'Announcements'],
  ['events', 'Event banners'],
] as const;
type Tab = (typeof TABS)[number][0];

const WHO = [['', 'Everyone'], ['units', 'Playable characters'], ['others', 'Story-only characters']] as const;

export default function Gallery() {
  const { data, loading, error } = useArt();
  const [params, setParams] = useSearchParams();
  const tab: Tab = (TABS.find(([k]) => k === params.get('tab'))?.[0] ?? 'gallery');
  const { data: story, loading: storyLoading, error: storyError } = useStoryArt();
  const { data: chars } = useCharacters();
  const { data: beasts } = useBeasts();
  const page = Math.max(1, Number(params.get('page')) || 1); // 1-based, as paginate and Pager count
  const q = params.get('q') ?? '';
  const who = params.get('who') ?? '';
  const [open, setOpen] = useState<number | null>(null);
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    if (key !== 'page') n.delete('page');
    if (key === 'tab') { n.delete('q'); n.delete('who'); }
    setParams(n, { replace: true });
  };

  const storyPics: Pic[] = useMemo(() => {
    const byId = new Map((chars ?? []).map((c) => [c.id, c]));
    const beastOf = new Map((beasts?.beasts ?? []).flatMap((b) => b.art.map((f) => [f, b.nameEn ?? b.name] as const)));
    // a character's poses numbered in order ("pose 1", "pose 2"), only when it has more than one
    const perRes = new Map<number, string[]>();
    for (const e of story ?? []) perRes.set(e.res, [...(perRes.get(e.res) ?? []), e.base]);
    return (story ?? []).filter((e) => e.still).map((e) => {
      const c = byId.get(e.res);
      const label = c ? displayName(c) : beastOf.get(e.file) ?? (e.names.join(' / ') || e.base);
      const siblings = perRes.get(e.res) ?? [];
      const others = e.names.filter((x) => x !== label);
      return {
        key: e.base, src: img.pose(e.base, true), full: img.pose(e.base), tall: true, playable: !!c,
        label: siblings.length > 1 ? `${label} · pose ${siblings.indexOf(e.base) + 1}` : label,
        search: queryNorm(`${e.base} ${label} ${others.join(' ')} ${(e.namesJa ?? []).join(' ')} ${c?.name ?? ''}`),
      };
    });
  }, [story, chars, beasts]);

  const pics: Pic[] = useMemo(() => {
    if (tab === 'story') {
      const w = queryNorm(q.trim());
      return storyPics.filter((p) => (!who || (who === 'units') === !!p.playable) && (!w || p.search!.includes(w)));
    }
    if (!data) return [];
    if (tab === 'gallery') return [...data.gallery].reverse().map((g) => ({ key: `g${g.id}`, src: img.gallery(g.id), label: `Gallery ${g.id}`, wide: g.w > g.h * 1.4 }));
    if (tab === 'announce') return [...data.announce].reverse().map((a) => ({ key: `a${a.id}`, src: img.announce(a.id), label: `Announcement ${a.id}`, wide: true }));
    return [...data.events].reverse().flatMap((e) => e.files.map((f) => ({ key: `e${e.id}${f}`, src: img.event(e.id, f), label: `Event ${e.id} · ${f}`, wide: true })));
  }, [data, tab, storyPics, q, who]);

  const pages = Math.max(1, Math.ceil(pics.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const shown = paginate(pics, cur, PAGE_SIZE);
  const lightbox: LightboxItem[] = shown.map((p) => ({ srcs: [p.full ?? p.src], label: p.label, alt: p.label }));
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set('page', p > 1 ? String(p) : null)} />;
  const count = (k: Tab) => (k === 'story' ? storyPics.length || undefined : data ? (k === 'events' ? data.events.length : data[k].length) : undefined);

  return (
    <>
      <h1 className="montd-page-title">Gallery</h1>
      <UrlTabs label="Art kind" idBase="montd-art" active={tab} onChange={(v) => set('tab', v === 'gallery' ? null : v)}
        tabs={TABS.map(([k, l]) => ({ id: k, label: l, count: count(k) }))} />
      {tab === 'story' ? (
        <>
          <p className="montd-note">Every character the story shows, humans and other story-only characters included, as a still in its default expression. Open a character&apos;s page to play the expressions.</p>
          <FilterRow label="Who">
            {WHO.map(([k, l]) => (
              <FilterChip key={k || 'all'} active={who === k} onClick={() => set('who', k || null)}
                count={k ? storyPics.filter((p) => (k === 'units') === !!p.playable).length : storyPics.length}>{l}</FilterChip>
            ))}
          </FilterRow>
          <ListToolbar
            search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder="Search by name" label="Search story art" />}
            count={`${pics.length} pictures`}
          />
          <LoadState loading={storyLoading} error={storyError} />
          {story && !pics.length && <EmptyState title="No story art matches" hint="Change the search or the filter." />}
        </>
      ) : <LoadState loading={loading} error={error} />}
      {pages > 1 && pager}
      <div className="montd-gallery">
        {shown.map((p, i) => (
          <button key={p.key} type="button" className={`montd-gallery__item${p.wide ? ' montd-gallery__item--wide' : ''}${p.tall ? ' montd-gallery__item--tall' : ''}`} onClick={() => setOpen(i)} aria-label={`Open ${p.label}`}>
            <img src={p.src} alt="" loading="lazy" />
            <span className="montd-gallery__label">{p.label}</span>
          </button>
        ))}
      </div>
      {pages > 1 && pager}
      <Lightbox items={lightbox} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </>
  );
}
