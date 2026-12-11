import { Link, useSearchParams } from 'react-router-dom';
import { LoadState, SearchBox, ListToolbar, UnitGrid, UnitTile, UrlTabs, EmptyState, routerLinks } from '@altterisk/game-hub';

const renderLink = routerLinks(Link, 'to');
import { img, useItems, useNames, type Items, type Names } from '../data';
import { HUB, JA, tx } from '../i18n';

const TABS: [key: keyof Items, label: string, src: (id: number) => string][] = [
  ['equipment', tx('Equipment', '装備'), img.eq],
  ['unique', tx('Unique weapons', '専用装備'), img.uw],
  ['jobs', tx('Class icons', 'クラスアイコン'), img.job],
  ['weaponTypes', tx('Weapon types', '武器種'), img.weaponType],
  ['types', tx('Elements', '属性'), img.type],
];

/** The game's name for an icon, when the master data has one. */
function nameOf(names: Names | undefined, tab: keyof Items, id: number): string | undefined {
  if (!names) return undefined;
  switch (tab) {
    case 'equipment': return names.equipment[id]?.name;
    case 'unique': return names.unique[id];
    case 'jobs': return names.class[id]?.name;
    case 'weaponTypes': return Object.values(names.weapon).find((w) => w.icon === id)?.name;
    case 'types': return names.element[id];
  }
}

export default function Equipment() {
  const { data, loading, error } = useItems();
  const { data: names } = useNames();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find(([k]) => k === params.get('tab'))?.[0] ?? 'equipment') as keyof Items;
  const q = params.get('q') ?? '';
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    setParams(n, { replace: true });
  };
  const [, label, src] = TABS.find(([k]) => k === tab)!;
  const words = q.trim().toLowerCase();
  const ids = (data?.[tab] ?? []).filter((id) => !words || `${id} ${nameOf(names, tab, id) ?? ''}`.toLowerCase().includes(words));

  return (
    <>
      <h1 className="montd-page-title">{tx('Equipment', '装備')}</h1>
      <UrlTabs label={tx('Item kind', 'アイテムの種類')} idBase="montd-items" active={tab} onChange={(v) => set('tab', v === 'equipment' ? null : v)}
        tabs={TABS.map(([k, l]) => ({ id: k, label: l, count: data?.[k].length }))} />
      <ListToolbar
        labels={HUB.toolbar}
        search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder={tx('Search by name or ID', '名前・IDで検索')} label={tx(`Search ${label.toLowerCase()}`, `${label}を検索`)} clearLabel={HUB.clearSearch} />}
        count={JA ? `${ids.length}件` : `${ids.length} ${label.toLowerCase()}`}
      />
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {data && !ids.length && <EmptyState title={tx('Nothing matches', '該当なし')} hint={tx('Change the search.', '検索を変えてください。')} />}
      <UnitGrid density="icon">
        {ids.map((id) => (
          <UnitTile key={id} density="icon" href={tab === 'equipment' ? `/get/equip/${id}` : undefined} renderLink={renderLink} art={<img className="montd-icon-art" src={src(id)} alt="" loading="lazy" />} title={nameOf(names, tab, id) ?? `No. ${id}`}
            hint={tab === 'equipment' ? names?.equipment[id]?.text : undefined} />
        ))}
      </UnitGrid>
    </>
  );
}
