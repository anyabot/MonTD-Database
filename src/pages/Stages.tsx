import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ListToolbar, LoadState, Pager, SearchBox } from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { useJson } from '@altterisk/game-hub/data';
import { img, loader, useArt, useEnemies, useEvents, useStages, type Enemy, type GameEvent, type Stage } from '../data';
import { artUrl } from '../assets';
import { HUB, JA, tn, tx } from '../i18n';

const PAGE_SIZE = 100;

interface StageMenu {
  chapters: Record<string, string>;
  secret: { id: number; title: string; short: string; order: number; quests: number[] }[];
  substory: number[];
}

/** The quest menu's sections, as the game's top menu lays them out (each with its own button art). Event stages have
 *  no top button in the game: they show their event banners. */
interface Section {
  key: string;
  title: string;
  /** quest categories the section holds */
  cats: number[];
  art?: string;
  /** stage chapter -> quest_chapter_data id, for sections the game splits into chapter buttons */
  chapter?: (s: Stage) => string;
  events?: 'event' | 'substory';
  /** sections that are one resident event: its stages in order (event type) */
  eventType?: number;
  secret?: boolean;
}
const SECTIONS: Section[] = [
  { key: 'main', title: tx('Main Story', 'メインストーリー'), cats: [1, 2], art: 'quest_btntopmainoff', chapter: (s) => String(s.chapter) },
  { key: 'substory', title: tx('Sub Story', 'サブストーリー'), cats: [4], art: 'quest_btntopsubstoryoff', events: 'substory' },
  { key: 'event', title: tx('Events', 'イベント'), cats: [4], events: 'event' },
  { key: 'special', title: tx('Special Challenge', 'スペシャルチャレンジ'), cats: [8], art: 'quest_btntopchallengeoff', chapter: (s) => String(1000 + s.chapter) },
  { key: 'boss', title: tx('Boss Challenge', 'ボスチャレンジ'), cats: [5], art: 'quest_btntopbossoff' },
  { key: 'dungeon', title: tx('Dungeon Defense', 'ダンジョンディフェンス'), cats: [6, 7], art: 'quest_btntopdungeontoff' },
  // 魔獣の大迷宮: a resident event (type 5) whose floors drop exclusive-weapon materials
  { key: 'labyrinth', title: tx('Great Labyrinth', '魔獣の大迷宮'), cats: [4], art: 'quest_btntoplabyrinthoff', eventType: 5 },
  { key: 'secret', title: tx('Monster Girl Secrets', 'モン娘の秘密'), cats: [11], art: 'quest_btntopsecretoff', secret: true },
  { key: 'temple', title: tx('Forbidden Temple', '禁断の神殿'), cats: [12], art: 'quest_btntoptempletoweroff' },
  { key: 'training', title: tx('Training Quests', '修行クエスト'), cats: [3], art: 'quest_btntoptrainingoff', chapter: (s) => String(s.chapter) },
  { key: 'sugoroku', title: tx('Sugoroku', 'すごろく'), cats: [10] },
];
/** Old links used the category number (?cat=5). */
const sectionOf = (cat: string | null) => SECTIONS.find((x) => x.key === cat)
  ?? SECTIONS.find((x) => x.events === undefined && x.eventType === undefined && x.cats.includes(Number(cat)));
/** Event types that have their own section, so the Events section leaves them out. */
const OWN_SECTION = new Set(SECTIONS.map((x) => x.eventType).filter((x): x is number => x !== undefined));
const questArt = (name: string) => artUrl(`/img/quest/${name}.webp`);

/** Chapter titles in English where they are plain chapter numbers or the training materials. */
const CHAPTER_EN: Record<string, string> = {
  '序章': 'Prologue', '光&闇素材': 'Light & Dark materials', '地&風素材': 'Earth & Wind materials', '火&水素材': 'Fire & Water materials',
  'ゴールドコイン': 'Gold coins', 'EXPミルク': 'EXP milk', '超絶クエスト': 'Ultimate quests',
};
const chapterEn = (t: string) => (JA ? t : CHAPTER_EN[t] ?? t.replace(/^(\d+)章$/, 'Chapter $1'));

function StageTable({ stages, enemies }: { stages: Stage[]; enemies: Record<string, Enemy> | null | undefined }) {
  return (
    <div className="hub-table-wrap">
      <table className="hub-table hub-table--stack">
        <thead>
          <tr><th scope="col">{tx('Stage', 'ステージ')}</th><th scope="col">{tx('Stamina', 'スタミナ')}</th><th scope="col">{tx('Start cost', '初期コスト')}</th><th scope="col">{tx('Units', '出撃数')}</th><th scope="col">{tx('Rec. Lv', '推奨Lv')}</th><th scope="col">{tx('Enemies', '敵')}</th></tr>
        </thead>
        <tbody>
          {stages.map((s) => (
            <tr key={s.id}>
              <td data-label={tx('Stage', 'ステージ')} className="montd-cell-name"><Link to={`/stages/${s.id}`}>{s.name}</Link> <span className="hub-id">#{s.id}</span></td>
              <td data-label={tx('Stamina', 'スタミナ')}>{s.stamina}</td>
              <td data-label={tx('Start cost', '初期コスト')}>{s.cost}</td>
              <td data-label={tx('Units', '出撃数')}>{s.count}</td>
              <td data-label={tx('Rec. Lv', '推奨Lv')}>{s.lv}</td>
              <td data-label={tx('Enemies', '敵')}>
                <span className="montd-enemy-strip">
                  {(s.enemies ?? []).slice(0, 8).map(([id]) => {
                    const e = enemies?.[id];
                    return e ? <img key={id} src={img.char(e.icon, 0, true)} alt={e.name} title={e.name} loading="lazy" /> : null;
                  })}
                  {(s.enemies?.length ?? 0) > 8 && <span className="montd-muted">+{(s.enemies?.length ?? 0) - 8}</span>}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Stages as the game's quest menu shows them: its top-menu buttons, then chapters, events or secret categories. */
export default function Stages() {
  const { data, loading, error } = useStages();
  const { data: enemies } = useEnemies();
  const { data: events } = useEvents();
  const { data: art } = useArt();
  const { data: menu } = useJson<StageMenu>(loader, 'stagemenu');
  const [params, setParams] = useSearchParams();
  const all = useMemo(() => data ?? [], [data]);
  const section = sectionOf(params.get('cat'));
  const sub = params.get('ch');
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const go = (next: Record<string, string | null>) => {
    const n = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) n.set(k, v);
    setParams(n);
  };

  const subStory = useMemo(() => new Set(menu?.substory ?? []), [menu]);
  const eventsOf = (kind: 'event' | 'substory') => (events ?? [])
    .filter((e) => e.stages?.length && !OWN_SECTION.has(e.type) && (kind === 'substory') === subStory.has(e.id))
    .sort((a, b) => (b.open ?? '').localeCompare(a.open ?? '') || b.id - a.id);
  const bannerOf = (e: GameEvent) => {
    const files = art?.events.find((x) => x.id === e.banner)?.files;
    const f = files?.find((x) => x.startsWith('banner_event')) ?? files?.[0];
    return e.banner && f ? img.event(e.banner, f) : null;
  };
  const residentStages = (type: number) => {
    const ids = new Set((events ?? []).filter((e) => e.type === type).flatMap((e) => e.stages ?? []));
    return all.filter((x) => ids.has(x.id)).sort((a, b) => a.id - b.id);
  };
  const count = (s: Section) => (s.events ? eventsOf(s.events).length
    : s.eventType !== undefined ? residentStages(s.eventType).length : all.filter((x) => s.cats.includes(x.cat)).length);

  const searching = q.trim().length > 0;
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    if (w) return all.filter((s) => `${s.id} ${s.name}`.toLowerCase().includes(w));
    if (!section) return [];
    if (section.events) {
      const ev = events?.find((e) => String(e.id) === sub);
      const ids = new Set(ev?.stages ?? []);
      return ev ? all.filter((s) => ids.has(s.id)) : [];
    }
    if (section.eventType !== undefined) return residentStages(section.eventType);
    if (section.secret) {
      const g = menu?.secret.find((x) => String(x.id) === sub);
      const ids = new Set(g?.quests ?? []);
      return g ? all.filter((s) => ids.has(s.id)) : [];
    }
    const list = all.filter((s) => section.cats.includes(s.cat));
    return section.chapter ? (sub ? list.filter((s) => section.chapter!(s) === sub) : []) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, q, section, sub, events, menu]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const items = paginate(shown, cur, PAGE_SIZE);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => { const n = new URLSearchParams(params); if (p > 1) n.set('page', String(p)); else n.delete('page'); setParams(n, { replace: true }); }} labels={HUB.pager} />;
  const table = (
    <>
      {data && !shown.length && <EmptyState title={tx('No stages here', 'ステージがありません')} hint={tx('Pick another section or change the search.', '別の項目を選ぶか、検索を変えてください。')} />}
      {pages > 1 && pager}
      {shown.length > 0 && <StageTable stages={items} enemies={enemies} />}
      {pages > 1 && pager}
    </>
  );

  // the second level of a section: chapter buttons, event banners or secret categories
  const chapters = section?.chapter
    ? [...new Set(all.filter((s) => section.cats.includes(s.cat)).map(section.chapter))].sort((a, b) => Number(a) - Number(b))
    : [];
  const subTitle = section && sub ? (section.chapter ? chapterEn(menu?.chapters[sub] ?? sub)
    : section.secret ? menu?.secret.find((x) => String(x.id) === sub)?.title
      : events?.find((e) => String(e.id) === sub)?.name) : null;

  return (
    <>
      <h1 className="montd-page-title">{tx('Stages', 'ステージ')}</h1>
      <ListToolbar
        labels={HUB.toolbar}
        search={<SearchBox value={q} onChange={(v) => go({ ...(section ? { cat: section.key } : {}), q: v || null })} placeholder={tx('Search every stage by name or ID', '全ステージを名前・IDで検索')} label={tx('Search stages', 'ステージを検索')} clearLabel={HUB.clearSearch} />}
        count={searching || (section && (!section.chapter && !section.events && !section.secret || sub)) ? tn(shown.length, 'stage', 'stages', 'ステージ') : undefined}
      />
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {searching ? table : !section ? (
        <nav className="montd-portal" aria-label={tx('Stage sections', 'ステージの項目')}>
          {SECTIONS.filter((s) => count(s) > 0).map((s) => {
            // a section without a menu button shows the newest event banner it has
            const pic = s.art ? questArt(s.art) : s.events ? eventsOf(s.events).map(bannerOf).find(Boolean) ?? null : null;
            return (
              <button key={s.key} type="button" className={`montd-portal__tile${s.art ? '' : ' montd-portal__tile--banner'}`} onClick={() => go({ cat: s.key })}>
                {pic ? <img src={pic} alt="" loading="lazy" /> : <span className="montd-portal__blank" aria-hidden="true" />}
                <span className="montd-portal__label">{s.title} <span className="montd-muted">{count(s)}</span></span>
              </button>
            );
          })}
        </nav>
      ) : (
        <>
          <div className="montd-portal__head">
            <button type="button" className="hub-btn" onClick={() => go(sub ? { cat: section.key } : {})}>← {sub ? section.title : tx('All sections', 'すべての項目')}</button>
            {section.art && <img src={questArt(section.art)} alt="" className="montd-portal__head-art" />}
            <h2 className="montd-portal__title">{section.title}{subTitle && <span className="montd-muted"> · {subTitle}</span>}</h2>
          </div>
          {section.chapter && !sub && (
            <div className="montd-chapters">
              {chapters.map((c) => (
                <button key={c} type="button" className="montd-chapter" onClick={() => go({ cat: section.key, ch: c })}>
                  <img src={questArt('quest_btnmainoff')} alt="" />
                  <span>{chapterEn(menu?.chapters[c] ?? c)}</span>
                </button>
              ))}
            </div>
          )}
          {section.events && !sub && (
            <div className="montd-cards">
              {eventsOf(section.events).map((e) => {
                const b = bannerOf(e);
                return (
                  <button key={e.id} type="button" className="montd-card" onClick={() => go({ cat: section.key, ch: String(e.id) })}>
                    {b ? <img className="montd-card__art" src={b} alt="" loading="lazy" /> : <span className="montd-card__art montd-card__art--none" />}
                    <span className="montd-card__body"><span className="montd-card__title">{e.name}</span>
                      <span className="montd-muted">{tn(e.stages?.length ?? 0, 'stage', 'stages', 'ステージ')}{e.open ? tx(` · from ${e.open.slice(0, 10)}`, ` · ${e.open.slice(0, 10)}〜`) : ''}</span></span>
                  </button>
                );
              })}
            </div>
          )}
          {section.secret && !sub && (
            <div className="montd-chapters montd-chapters--wide">
              {[...(menu?.secret ?? [])].filter((g) => g.quests.length).sort((a, b) => b.order - a.order || a.id - b.id).map((g) => (
                <button key={g.id} type="button" className="montd-chapter montd-chapter--text" onClick={() => go({ cat: section.key, ch: String(g.id) })}>
                  <img src={questArt('questcategory_secret')} alt="" />
                  <span>{g.title}</span>
                </button>
              ))}
            </div>
          )}
          {(sub || (!section.chapter && !section.events && !section.secret)) && table}
        </>
      )}
    </>
  );
}
