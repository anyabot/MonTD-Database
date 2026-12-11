import { useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  FilterChip, QueryStatus, QuerySyntax, SegmentedButtons, FilterPanel, FilterRow, ListToolbar, LoadState, EmptyState, Pager, SearchBox, UnitGrid,
  UnitTile, routerLinks, useListContext,
} from '@altterisk/game-hub';
import { paginate } from '@altterisk/game-hub/filters';
import { releasedWithin, useNow } from '@altterisk/game-hub/time';
import {
  RARITIES, RARITY_TIER, byRelease, rarityName, displayName, img, jobIcon, seriesOf, useCharacters, useNames, type Character, type Names,
} from '../data';
import { useTalents } from '../data';
import { useBuffRows } from '../buffRows';
import { CHAR_QUERY_EXAMPLES, CHAR_QUERY_ROWS, compileCharQuery } from '../charQuery';
import { RarityBadge } from '../unitParts';
import { HUB, JA, X_COSTUME, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');
/** The list the character page's previous / next links walk. */
export const CHAR_LIST_KEY = 'characters';
const PAGE_SIZE = 120;
const NEW_FLAG = { kind: 'new' as const, label: tx('New', '新') };

/** What a character page can show beyond the icon: the filter's "Has" row. */
const HAS: [key: string, label: string, test: (c: Character) => boolean][] = [
  ['battle', tx('Battle sprite', 'バトルキャラ'), (c) => !!c.battle],
  ['story', tx('Story art', '立ち絵'), (c) => !!c.poses?.length],
  ['voice', tx('Voice', 'ボイス'), (c) => !!c.voices?.length],
];

const SORTS: [string, string][] = [
  ['id', tx('ID ascending', 'ID 昇順')], ['-id', tx('ID descending', 'ID 降順')], ['rarity', tx('Rarity', 'レアリティ')], ['name', tx('Name', '名前')],
  ['new', tx('Newest release', '新しい順')],
];

const csv = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);
const rarityRank = (c: Character) => RARITIES.indexOf(c.rarity ?? '');

/** The tile's second line: 【title】, outfit. */
function subtitleOf(c: Character) {
  const title = c.titleEn ?? c.title;
  return [title && `【${title}】`, c.outfit].filter(Boolean).join(' · ') || undefined;
}

/** The class chain a job belongs to (its weapon type), as names.chains keys it. */
const chainKey = (job: number) => String(Math.floor(job / 10));

/** Main class (rank-1 job icon and name) and subclass (weapon-type icon, named from the 2nd class change). */
function classParts(job: number, names: Names | undefined) {
  const key = chainKey(job);
  const chain = names?.chains[key];
  const first = chain ? names?.class[chain[0]] : undefined;
  const second = chain ? names?.class[chain[1]] : undefined;
  return {
    main: { icon: jobIcon(chain?.[0] ?? job, names), label: first?.en ?? first?.name ?? '' },
    sub: { icon: img.weaponType(Number(key)), label: second?.en ?? second?.name ?? '' },
  };
}

function ClassMeta({ job, names }: { job: number; names: Names | undefined }) {
  const { main, sub } = classParts(job, names);
  return (
    <span className="montd-class-meta">
      <span><img src={main.icon} alt="" />{main.label}</span>
      <span><img src={sub.icon} alt="" />{sub.label}</span>
    </span>
  );
}

export default function Characters() {
  const { data, loading, error } = useCharacters();
  const { pathname, search } = useLocation();
  const { data: names } = useNames();
  const { data: talents } = useTalents();
  const { rows: buffRows, byUnit } = useBuffRows();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const q = params.get('q') ?? '';
  const rarity = csv(params.get('rarity'));
  const element = csv(params.get('element'));
  const main = csv(params.get('main'));
  const sub = csv(params.get('sub'));
  const series = csv(params.get('series'));
  const has = csv(params.get('has'));
  /** characters only by default; outfits (6xxxx skins) on request */
  const show = params.get('show') ?? 'characters';
  const sort = params.get('sort') ?? 'id';
  const page = Math.max(1, Number(params.get('page')) || 1); // 1-based, as paginate and Pager count

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };
  const toggle = (key: string, list: string[], v: string) =>
    set(key, (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]).join(','));
  /** toggling a main class drops subclasses that no longer belong to a selected one */
  const toggleMain = (v: string) => {
    const nextMain = main.includes(v) ? main.filter((x) => x !== v) : [...main, v];
    const allowed = new Set([...groups].filter(([sys]) => !nextMain.length || nextMain.includes(String(sys))).flatMap(([, g]) => g.subs.map((x) => x.key)));
    const next = new URLSearchParams(params);
    if (nextMain.length) next.set('main', nextMain.join(',')); else next.delete('main');
    const keep = sub.filter((x) => allowed.has(x));
    if (keep.length) next.set('sub', keep.join(',')); else next.delete('sub');
    next.delete('page');
    setParams(next, { replace: true });
  };

  const all = data ?? [];
  const now = useNow(60_000);
  const seriesList = useMemo(() => [...new Set(all.map((c) => seriesOf(c.id)))].sort(), [all]);
  const elements = useMemo(() => [...new Set(all.map((c) => c.element).filter((e): e is number => e != null))].sort((a, b) => a - b), [all]);
  /** main classes (named by their first rank) and their subclass chains (named from the 2nd class change) */
  const groups = useMemo(() => {
    const out = new Map<number, { label: string; icon: string; subs: { key: string; label: string; icon: string }[] }>();
    const used = new Set(all.map((c) => c.class != null ? String(Math.floor(c.class / 10)) : ''));
    for (const [key, chain] of Object.entries(names?.chains ?? {}).sort(([a], [b]) => Number(a) - Number(b))) {
      if (!used.has(key)) continue;
      const first = names?.class[chain[0]];
      const sys = first?.system;
      if (sys == null) continue;
      const g = out.get(sys) ?? { label: first?.en ?? first?.name ?? String(sys), icon: jobIcon(chain[0], names), subs: [] };
      const second = names?.class[chain[1]] ?? first;
      g.subs.push({ key, label: second?.en ?? second?.name ?? key, icon: img.weaponType(Number(key)) });
      out.set(sys, g);
    }
    return out;
  }, [all, names]);
  const systemOf = (c: Character) => (c.class != null ? names?.class[c.class]?.system : undefined);
  const chainOf = (c: Character) => (c.class != null ? chainKey(c.class) : '');
  const subs = [...groups].filter(([sys]) => !main.length || main.includes(String(sys))).flatMap(([, g]) => g.subs);
  const query = useMemo(() => compileCharQuery(q, { names, talents, buffs: byUnit }), [q, names, talents, byUnit]);
  const shown = useMemo(() => {
    const list = all.filter((c) => {
      return (show === 'all' || (show === 'outfits') === !!c.outfit)
        && query.test(c)
        && (!rarity.length || rarity.includes(c.rarity ?? ''))
        && (!element.length || element.includes(String(c.element)))
        && (!main.length || main.includes(String(systemOf(c))))
        && (!sub.length || sub.includes(chainOf(c)))
        && (!series.length || series.includes(seriesOf(c.id)))
        && has.every((k) => HAS.find(([key]) => key === k)?.[2](c) ?? true);
    });
    if (sort === '-id') list.sort((a, b) => b.id - a.id);
    else if (sort === 'rarity') list.sort((a, b) => rarityRank(b) - rarityRank(a) || a.id - b.id);
    else if (sort === 'name') list.sort((a, b) => (a.kana ?? '￿').localeCompare(b.kana ?? '￿', 'ja') || a.id - b.id);
    else if (sort === 'new') return byRelease(list);
    return list;
  }, [all, query, show, rarity.join(), element.join(), main.join(), sub.join(), names, series.join(), has.join(), sort]);

  useListContext(CHAR_LIST_KEY, useMemo(() => shown.map((c) => c.id), [shown]), pathname + search, !!data);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const items = paginate(shown, cur, PAGE_SIZE);
  const pager = <Pager page={cur} pages={pages} onPage={(p) => set('page', p > 1 ? String(p) : null)} labels={HUB.pager} />;
  const moreActive = main.length + sub.length + series.length + has.length;
  const active = rarity.length + element.length + moreActive;
  const count = (test: (c: Character) => boolean) => all.filter(test).length;
  // a "has" badge or filter only where some of the listed characters lack it (every character has a battle sprite)
  const pool = all.filter((c) => show === 'all' || (show === 'outfits') === !!c.outfit);
  const hasRows = HAS.filter(([key, , t]) => has.includes(key) || !pool.every(t));

  return (
    <>
      <h1 className="montd-page-title">{tx('Characters', 'キャラクター')}</h1>
      <FilterPanel labels={HUB.filters} open={open} onToggle={() => setOpen(!open)} activeCount={active} phoneOnly
        more={{
          summary: tx(`Class, Subclass, Series${hasRows.length ? ', Has' : ''}`, `クラス・サブクラス・シリーズ${hasRows.length ? '・データ' : ''}`),
          active: moreActive,
          content: (
            <>
              <FilterRow label={tx('Class', 'クラス')}>
                {[...groups].map(([sys, g]) => (
                  <FilterChip key={sys} active={main.includes(String(sys))} onClick={() => toggleMain(String(sys))}
                    count={count((c) => systemOf(c) === sys)}><img className="montd-chip-icon" src={g.icon} alt="" />{g.label}</FilterChip>
                ))}
              </FilterRow>
              <FilterRow label={tx('Subclass', 'サブクラス')}>
                {subs.map((s) => (
                  <FilterChip key={s.key} active={sub.includes(s.key)} onClick={() => toggle('sub', sub, s.key)}
                    count={count((c) => chainOf(c) === s.key)}><img className="montd-chip-icon" src={s.icon} alt="" />{s.label}</FilterChip>
                ))}
              </FilterRow>
              <FilterRow label={tx('Series', 'シリーズ')}>
                {seriesList.map((s) => (
                  <FilterChip key={s} active={series.includes(s)} onClick={() => toggle('series', series, s)}
                    count={count((c) => seriesOf(c.id) === s)}>{s}</FilterChip>
                ))}
              </FilterRow>
              {hasRows.length > 0 && (
                <FilterRow label={tx('Has', 'データ')}>
                  {hasRows.map(([key, label, test]) => (
                    <FilterChip key={key} active={has.includes(key)} onClick={() => toggle('has', has, key)}
                      count={pool.filter(test).length}>{label}</FilterChip>
                  ))}
                </FilterRow>
              )}
            </>
          ),
        }}>
        <FilterRow label={tx('Rarity', 'レアリティ')}>
          {[...RARITIES].reverse().map((r) => (
            <FilterChip key={r} active={rarity.includes(r)} onClick={() => toggle('rarity', rarity, r)}
              count={count((c) => c.rarity === r)}><img className="montd-chip-icon" src={img.rarity(r)} alt="" />{rarityName(r, names)}</FilterChip>
          ))}
        </FilterRow>
        <FilterRow label={tx('Element', '属性')}>
          {elements.map((e) => (
            <FilterChip key={e} active={element.includes(String(e))} onClick={() => toggle('element', element, String(e))}
              count={count((c) => c.element === e)}>
              <img className="montd-chip-icon" src={img.type(e)} alt="" />{names?.elementEn[e] ?? names?.element[e] ?? e}
            </FilterChip>
          ))}
        </FilterRow>
      </FilterPanel>
      <ListToolbar
        labels={HUB.toolbar}
        search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder={tx('Name, or a query: r:legend e:fire buff:attack>=50', '名前、または検索式: r:レジェンド e:火 buff:attack>=50')}
          label={tx('Search characters', 'キャラクターを検索')} clearLabel={HUB.clearSearch} />}
        count={JA ? `${shown.length}${show === 'outfits' ? '衣装' : show === 'all' ? '件' : '体'}` : `${shown.length} ${show === 'outfits' ? 'outfits' : show === 'all' ? 'entries' : 'characters'}`}
        sort={(
          <select className="hub-input montd-sort" aria-label={tx('Sort', '並び順')} value={sort} onChange={(e) => set('sort', e.target.value === 'id' ? null : e.target.value)}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
        actions={(
          <SegmentedButtons label={tx('Show', '表示')} selected={show} onToggle={(v) => set('show', v === 'characters' ? null : v)}
            options={[{ value: 'characters', label: tx('Characters', 'キャラクター') }, { value: 'outfits', label: tx('Outfits', '衣装') }, { value: 'all', label: tx('Both', '両方') }]} />
        )}
        activeFilters={active}
        onClearFilters={() => {
          const n = new URLSearchParams(params);
          for (const k of ['show', 'rarity', 'element', 'main', 'sub', 'series', 'has', 'page']) n.delete(k);
          setParams(n, { replace: true });
        }}
      />
      <QueryStatus query={query} loading={query.fields.has('buff') && !buffRows} labels={HUB.queryStatus} />
      <QuerySyntax rows={CHAR_QUERY_ROWS} examples={CHAR_QUERY_EXAMPLES} onPick={(v) => set('q', v)} labels={HUB.querySyntax} />
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {data && !shown.length && <EmptyState title={tx('No characters match', '該当するキャラクターがいません')} hint={tx('Clear a filter or change the search.', '絞り込みを解除するか、検索を変えてください。')} />}
      {pages > 1 && pager}
      <UnitGrid density="row">
        {items.map((c) => (
          <UnitTile key={c.id} density="row" href={`/characters/${c.id}`} renderLink={renderLink}
            art={<img src={img.char(c.id, 0, true)} alt="" width={56} height={56} loading="lazy" />}
            title={displayName(c)}
            id={<span className="hub-id">#{c.id}</span>}
            subtitle={subtitleOf(c)}
            meta={c.class != null ? <ClassMeta job={c.class} names={names} /> : undefined}
            tier={c.rarity ? RARITY_TIER[c.rarity] : undefined}
            start={c.element != null ? <img className="montd-tile-icon" src={img.type(c.element)} alt={names?.elementEn[c.element] ?? ''} /> : undefined}
            badges={(c.rarity || c.xSkin || hasRows.some(([, , t]) => t(c))) ? (
              <>
                {c.rarity && <RarityBadge code={c.rarity} names={names} />}
                {c.xSkin && <span className="hub-badge" title={X_COSTUME.hint}>{X_COSTUME.label}</span>}
                {hasRows.filter(([, , t]) => t(c)).map(([k, l]) => <span key={k} className="hub-badge hub-badge--accent">{l}</span>)}
              </>
            ) : undefined}
            flag={now !== null && releasedWithin(c.released, now) ? NEW_FLAG : undefined} />
        ))}
      </UnitGrid>
      {pages > 1 && pager}
    </>
  );
}
