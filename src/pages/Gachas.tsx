import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BannerCard, EmptyState, FilterChip, FilterPanel, FilterRow, ListToolbar, LoadState, Pager, SearchBox, TabPanel, UrlTabs, routerLinks } from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { TimeLeft, useNow } from '@altterisk/game-hub/time';
import { jst, period, statusOf } from '../when';
import { displayName, img, useCharacters, useGachas, type Gacha } from '../data';
import { KIND_LABEL, PAY_LABEL, RULES, kindOf, payOf, type GachaKind, type GachaPay } from '../gachaInfo';
import { HUB, TIME_LEFT, tn, tx } from '../i18n';

const PAGE_SIZE = 24;
type When = 'now' | 'soon' | 'ended';
const TABS: { id: When; label: string }[] = [{ id: 'now', label: tx('Running', '開催中') }, { id: 'soon', label: tx('Coming', '開催予定') }, { id: 'ended', label: tx('Ended', '終了') }];
const LEFT = TIME_LEFT;
const renderLink = routerLinks(Link, 'to');
const PAYS = Object.keys(PAY_LABEL) as GachaPay[];
const KINDS = Object.keys(KIND_LABEL) as GachaKind[];

/** Comma list in the URL <-> a set. */
const listParam = (v: string | null) => new Set((v ?? '').split(',').filter(Boolean));

/** Gacha banners with their art: running, coming and past, filtered by currency, kind and special rules. */
export default function Gachas() {
  const { data, loading, error } = useGachas();
  const { data: chars } = useCharacters();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pays = listParam(params.get('pay'));
  const kinds = listParam(params.get('kind'));
  const rules = listParam(params.get('rule'));
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    if (key !== 'page') n.delete('page');
    setParams(n, { replace: true });
  };
  const toggle = (key: string, cur: Set<string>, v: string) => {
    const next = new Set(cur);
    if (next.has(v)) next.delete(v); else next.add(v);
    set(key, [...next].join(',') || null);
  };
  const now = useNow(60_000) ?? Date.now();
  const byId = useMemo(() => new Map((chars ?? []).map((c) => [c.id, c])), [chars]);
  const whenOf = (g: Gacha): When => {
    const st = statusOf(g.start, g.end, now);
    return st === 'always' ? 'now' : st;
  };
  const all = data ?? [];
  const counts = useMemo(() => {
    const c: Record<When, number> = { now: 0, soon: 0, ended: 0 };
    for (const g of all) c[whenOf(g)] += 1;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, now]);
  const asked = params.get('when') as When | null;
  const when: When = asked && TABS.some((t) => t.id === asked) ? asked : counts.now ? 'now' : 'ended';
  const inTab = useMemo(() => {
    const w = q.trim().toLowerCase();
    return all.filter((g) => whenOf(g) === when
      && (!w || `${g.title} ${(g.pickup ?? []).map((id) => { const c = byId.get(id); return c ? `${c.name ?? ''} ${c.nameEn ?? ''}` : ''; }).join(' ')}`.toLowerCase().includes(w)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, q, byId, when, now]);
  const passes = (g: Gacha, skip?: 'pay' | 'kind' | 'rule') => (skip === 'pay' || !pays.size || pays.has(payOf(g)))
    && (skip === 'kind' || !kinds.size || kinds.has(kindOf(g)))
    && (skip === 'rule' || [...rules].every((r) => RULES.find((x) => x.id === r)?.test(g) ?? true));
  const shown = useMemo(() => {
    const list = inTab.filter((g) => passes(g));
    // running: ending soonest first; coming: starting soonest first; ended: newest first (the data's order)
    if (when === 'now') list.sort((a, b) => jst(a.end) - jst(b.end));
    if (when === 'soon') list.sort((a, b) => jst(a.start) - jst(b.start));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inTab, params, when]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set('page', p > 1 ? String(p) : null)} labels={HUB.pager} />;
  const active = pays.size + kinds.size + rules.size;

  return (
    <>
      <h1 className="montd-page-title">{tx('Gachas', 'ガチャ')}</h1>
      <UrlTabs label={tx('Gacha period', 'ガチャの期間')} idBase="montd-gachas" active={when} onChange={(v) => set('when', v === 'now' ? null : v)}
        tabs={TABS.map((t) => ({ ...t, count: counts[t.id] }))} />
      <TabPanel tab={when} idBase="montd-gachas">
        <FilterPanel labels={HUB.filters} open={open} onToggle={() => setOpen(!open)} activeCount={active} phoneOnly
          more={{
            summary: tx('Special rules', '特別ルール'),
            active: rules.size,
            content: (
              <FilterRow label={tx('Rules', 'ルール')}>
                {RULES.map((r) => {
                  const n = inTab.filter((g) => passes(g, 'rule') && r.test(g)).length;
                  return n || rules.has(r.id) ? (
                    <FilterChip key={r.id} active={rules.has(r.id)} count={n} onClick={() => toggle('rule', rules, r.id)}>{r.label}</FilterChip>
                  ) : null;
                })}
              </FilterRow>
            ),
          }}>
          <FilterRow label={tx('Currency', '通貨')}>
            {PAYS.map((p) => {
              const n = inTab.filter((g) => passes(g, 'pay') && payOf(g) === p).length;
              return n || pays.has(p) ? <FilterChip key={p} active={pays.has(p)} count={n} onClick={() => toggle('pay', pays, p)}>{PAY_LABEL[p]}</FilterChip> : null;
            })}
          </FilterRow>
          <FilterRow label={tx('Kind', '種類')}>
            {KINDS.map((k) => {
              const n = inTab.filter((g) => passes(g, 'kind') && kindOf(g) === k).length;
              return n || kinds.has(k) ? <FilterChip key={k} active={kinds.has(k)} count={n} onClick={() => toggle('kind', kinds, k)}>{KIND_LABEL[k]}</FilterChip> : null;
            })}
          </FilterRow>
        </FilterPanel>
        <ListToolbar
        labels={HUB.toolbar}
          search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder={tx('Search by gacha or featured character', 'ガチャ名・ピックアップで検索')} label={tx('Search gachas', 'ガチャを検索')} />}
          count={tn(shown.length, 'gacha', 'gachas', '件')}
          activeFilters={active}
          onClearFilters={() => { const n = new URLSearchParams(params); ['pay', 'kind', 'rule', 'page'].forEach((k) => n.delete(k)); setParams(n, { replace: true }); }}
        />
        <LoadState loading={loading} error={error} labels={HUB.load} />
        {data && !shown.length && <EmptyState title={tx('No gachas match', '該当するガチャがありません')} hint={tx('Change the search or the filters.', '検索か絞り込みを変えてください。')} />}
        {pages > 1 && pager}
        <div className="montd-banner-grid">
          {paginate(shown, cur, PAGE_SIZE).map((g) => {
            const kind = kindOf(g);
            const tags = RULES.filter((r) => r.id !== 'featured' && r.test(g)).map((r) => r.label);
            return (
              <BannerCard key={g.id} href={`/gachas/${encodeURIComponent(g.id)}`} renderLink={renderLink}
                art={g.art
                  ? <img className="montd-banner-art" src={img.gacha(g.art)} alt="" loading="lazy" width={960} height={540} />
                  : <span className="montd-banner-art montd-banner-art--none">{(g.pickup?.length ? g.pickup : g.units ?? []).slice(0, 4).map((id) => <img key={id} src={img.char(id, 0, true)} alt="" loading="lazy" />)}</span>}
                badge={kind !== 'normal' ? KIND_LABEL[kind] : undefined}
                window={when === 'ended' || statusOf(g.start, g.end, now) === 'always' ? (period(g.start, g.end) || tx('Always open', '常設')) : <TimeLeft window={{ start: jst(g.start), end: jst(g.end) }} labels={LEFT} />}
                title={g.title}
                count={(
                  <span className="montd-banner-meta">
                    <span className="montd-tags">
                      <span className="hub-badge">{PAY_LABEL[payOf(g)]}</span>
                      {tags.map((t) => <span key={t} className="hub-badge">{t}</span>)}
                    </span>
                    {!!g.pickup?.length && (
                      <span className="montd-banner-units">
                        {g.pickup.slice(0, 6).map((id) => { const c = byId.get(id); return <img key={id} src={img.char(id, 0, true)} alt={c ? displayName(c) : ''} title={c ? displayName(c) : undefined} loading="lazy" />; })}
                        {g.pickup.length > 6 && <span className="montd-muted">+{g.pickup.length - 6}</span>}
                      </span>
                    )}
                  </span>
                )}
              />
            );
          })}
        </div>
        {pages > 1 && pager}
      </TabPanel>
    </>
  );
}
