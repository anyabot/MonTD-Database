// Every published model in one place: pick from the list, play it beside it. The address holds the choice
// (?tab, ?id, ?model, ?anim), so a link opens the same model and animation.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ListToolbar, LoadState, QueryStatus, SearchBox, SegmentedButtons, UrlTabs, queryNorm } from '@altterisk/game-hub';
import { compileCharQuery } from '../charQuery';
import { displayName, img, modelLabel, useBeasts, useCharacters, useNames } from '../data';
import { HUB, tn, tx } from '../i18n';
import { SpineView } from '../SpineView';

type Tab = 'story' | 'battle' | 'beasts';
const TABS: [Tab, string][] = [['story', tx('Story art', '立ち絵')], ['battle', tx('Battle sprites', 'バトルキャラ')], ['beasts', tx('Divine Beasts', '獣神')]];

interface Row { id: number; icon: number; name: string; sub?: string; href: string; files: string[] }

export default function Viewer() {
  const { data: chars, loading, error } = useCharacters();
  const { data: beasts } = useBeasts();
  const { data: names } = useNames();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([k]) => k === params.get('tab'))?.[0] ?? 'story';
  const q = params.get('q') ?? '';
  const show = params.get('show') ?? 'all';
  const [link, setLink] = useState<'idle' | 'copied'>('idle');

  /** Sets and clears parameters; a new model drops the ones that only fit the old one. */
  const set = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(values)) { if (v) next.set(k, v); else next.delete(k); }
    setParams(next, { replace: true });
  };

  const query = useMemo(() => compileCharQuery(tab === 'beasts' ? '' : q, { names, talents: undefined, buffs: new Map() }), [q, tab, names]);
  const all: Row[] = useMemo(() => {
    if (tab === 'beasts') {
      const w = queryNorm(q.trim());
      return (beasts?.beasts ?? []).filter((b) => b.art.length && (!w || queryNorm(`${b.id} ${b.nameEn ?? ''} ${b.name} ${b.kana}`).includes(w)))
        .map((b) => ({ id: b.id, icon: b.icon, name: b.nameEn ?? b.name, sub: b.titleEn ?? b.title, href: `/beasts/${b.id}`, files: b.art }));
    }
    return (chars ?? [])
      .filter((c) => (show === 'all' || (show === 'outfits') === !!c.outfit) && query.test(c))
      .map((c) => ({
        id: c.id, icon: c.id, name: displayName(c), sub: c.outfit ?? c.titleEn ?? c.title, href: `/characters/${c.id}`,
        files: tab === 'battle' ? (c.battle ? [c.battle] : []) : c.poses ?? [],
      }))
      .filter((r) => r.files.length);
  }, [tab, beasts, chars, q, show, query]);

  // a linked model stays open even when the search no longer lists it
  const wanted = Number(params.get('id')) || 0;
  const keep = useRef<Row | null>(null);
  const listed = all.find((r) => r.id === wanted);
  if (listed) keep.current = listed;
  const linked = wanted && tab !== 'beasts' ? chars?.find((c) => c.id === wanted) : undefined;
  const current: Row | null = listed
    ?? (keep.current?.id === wanted && wanted ? keep.current : null)
    ?? (linked ? { id: linked.id, icon: linked.id, name: displayName(linked), sub: linked.outfit ?? linked.titleEn ?? linked.title, href: `/characters/${linked.id}`, files: tab === 'battle' ? [linked.battle ?? ''].filter(Boolean) : linked.poses ?? [] } : null)
    ?? all[0] ?? null;

  // bring a linked model into view in the list, without moving the page
  const listRef = useRef<HTMLUListElement>(null);
  const ready = all.length > 0;
  useEffect(() => {
    const list = listRef.current;
    const on = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (list && on) list.scrollTop = on.offsetTop - list.clientHeight / 2;
  }, [tab, ready]);

  const copyLink = async () => {
    const url = new URL(window.location.href);
    if (current) url.searchParams.set('id', String(current.id));
    try { await navigator.clipboard.writeText(url.toString()); setLink('copied'); setTimeout(() => setLink('idle'), 2000); } catch { /* no clipboard: the address bar holds the link */ }
  };

  return (
    <>
      <h1 className="montd-page-title">{tx('Viewer', 'ビューア')}</h1>
      <UrlTabs label={tx('Model kind', 'モデルの種類')} idBase="montd-viewer" active={tab} tabs={TABS.map(([id, label]) => ({ id, label }))}
        onChange={(v) => { keep.current = null; set({ tab: v === 'story' ? null : v, model: null, anim: null, ...(v === 'beasts' || tab === 'beasts' ? { id: null, q: null } : {}) }); }} />
      <ListToolbar labels={HUB.toolbar}
        search={<SearchBox value={q} onChange={(v) => set({ q: v || null })} label={tx('Search models', 'モデルを検索')} clearLabel={HUB.clearSearch}
          placeholder={tab === 'beasts' ? tx('Search by name', '名前で検索') : tx('Name, or a query: r:legend e:fire', '名前、または検索式: r:レジェンド e:火')} />}
        count={tn(all.length, 'model', 'models', '件')}
        actions={tab === 'beasts' ? undefined : (
          <SegmentedButtons label={tx('Show', '表示')} selected={show} onToggle={(v) => set({ show: v === 'all' ? null : v })}
            options={[{ value: 'all', label: tx('Both', '両方') }, { value: 'characters', label: tx('Characters', 'キャラクター') }, { value: 'outfits', label: tx('Outfits', '衣装') }]} />
        )} />
      {tab !== 'beasts' && <QueryStatus query={query} labels={HUB.queryStatus} />}
      {(tab === 'beasts' ? !beasts : !chars) && <LoadState loading={loading || tab === 'beasts'} error={error} labels={HUB.load} />}
      <div className="montd-viewer">
        <div className="montd-viewer__list">
          <ul ref={listRef}>
            {all.map((r) => (
              <li key={r.id}>
                <button type="button" aria-current={r.id === current?.id ? 'true' : undefined} onClick={() => set({ id: String(r.id), model: null, anim: null })}>
                  <img src={img.char(r.icon, 0, true)} alt="" width={40} height={40} loading="lazy" />
                  <span><strong>{r.name}</strong>{r.sub && <span className="montd-muted">{r.sub}</span>}</span>
                </button>
              </li>
            ))}
          </ul>
          {(tab === 'beasts' ? beasts : chars) && !all.length && <p className="montd-muted">{tx('No models match. Change the search.', '該当するモデルがありません。検索を変えてください。')}</p>}
        </div>
        <div className="montd-viewer__stage">
          {current && current.files.length > 0 ? (
            <>
              <div className="montd-viewer__head">
                <h2>{current.name}</h2>
                {current.sub && <span className="montd-muted">{current.sub}</span>}
                <span className="hub-id">#{current.id}</span>
                <Link className="hub-btn hub-btn--sm" to={current.href}>{tab === 'beasts' ? tx('Divine Beast page', '獣神のページ') : tx('Character page', 'キャラクターのページ')}</Link>
                <button type="button" className="hub-btn hub-btn--sm" onClick={() => { void copyLink(); }}>{link === 'copied' ? tx('Copied', 'コピーしました') : tx('Copy link', 'リンクをコピー')}</button>
              </div>
              <SpineView key={`${tab}-${current.id}`} height="70vh" entries={current.files.map((f) => ({ file: f, label: modelLabel(f) }))}
                start={{ file: params.get('model') ? `${params.get('model')}.json` : undefined, animation: params.get('anim') ?? undefined }}
                onPick={(file, animation) => set({ id: String(current.id), model: file.replace(/\.\w+$/, ''), anim: animation || null })} />
            </>
          ) : ready && <EmptyState title={tx('Nothing to play', '再生できるモデルがありません')} hint={tx('Pick a model from the list.', '一覧からモデルを選んでください。')} />}
        </div>
      </div>
      <p className="montd-note">{tx('Drag to move, scroll or pinch to zoom. Characters that only appear in the story are in the ', 'ドラッグで移動、ホイールかピンチで拡大。ストーリーのみのキャラクターは')}
        <Link to="/gallery?tab=story">{tx('Gallery', 'ギャラリー')}</Link>{tx(' as stills.', 'で静止画を見られます。')}</p>
    </>
  );
}
