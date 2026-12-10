import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Breadcrumbs, EmptyState, InfoBox, LoadState, MetaChip, MetaChips, PageHeader, Panel, RewardGrid, TabPanel, UrlTabs, routerLinks,
} from '@altterisk/game-hub';
import {
  STAGE_CATEGORY, battleTime, img, useEffectNames, useEnemies, useStageMap, useStages, useTalents, useWallets, type Enemy, type StageMap,
} from '../data';
import { rewardItems } from '../rewards';
import { EnemyCard } from '../enemyParts';
import { StageMapView, routeColour } from '../stageMap';
import { artUrl } from '../assets';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';

const renderLink = routerLinks(Link, 'to');
const fmt = (n: number) => n.toLocaleString();

const FLAG_LABEL: [number, string, string][] = [
  [1, 'Boss', 'hub-badge--accent'],
  [2, 'Optional', ''],
  [4, 'Random', ''],
  [8, 'Ends the battle', ''],
  [16, 'Drops an item', ''],
];

/** How a wave starts: at a time, after another wave, summoned by an enemy, or (unknown) by something else. */
function WaveStart({ map, i, enemies }: { map: StageMap; i: number; enemies: Record<string, Enemy> | null | undefined }) {
  const w = map.waves[i];
  const after = map.waves.findIndex((x) => x.next === w.id);
  const repeat = w.calls > 1 ? `, runs ${w.calls} times` : '';
  if (w.auto) return <>{w.start ? `Starts at ${battleTime(w.start)}` : 'Starts with the battle'}{repeat}</>;
  if (w.by?.length) {
    return (
      <>
        {w.by.map(([eid, kind, when], k) => (
          <span key={k}>{k > 0 && '; '}{kind === 'open' ? 'Opened' : 'Summoned'} by <Link to={`/enemies/${eid}`}>{enemies?.[eid]?.name ?? `#${eid}`}</Link> ({when})</span>
        ))}
        {after >= 0 && <span>; or after wave {after + 1}</span>}
        {repeat}
      </>
    );
  }
  if (after >= 0) return <>Starts after wave {after + 1}{repeat}</>;
  return <>No trigger for this wave in the game data (it may go unused){repeat}</>;
}

/** Consecutive deployments of the same enemy on the same route collapse into one row ("×5, 0:12–0:20"). */
function rows(d: StageMap['waves'][number]['d']) {
  const out: { from: number; to: number; route: number; enemy: number; flags: number; n: number }[] = [];
  for (const [t, route, enemy, flags] of d) {
    const last = out[out.length - 1];
    if (last && last.enemy === enemy && last.route === route && last.flags === flags) { last.to = t; last.n++; } else out.push({ from: t, to: t, route, enemy, flags, n: 1 });
  }
  return out;
}

function Waves({ map, enemies, onRoute }: { map: StageMap; enemies: Record<string, Enemy> | null | undefined; onRoute: (r: number) => void }) {
  return (
    <div className="montd-stack">
      {map.waves.map((w, i) => (
        <Panel key={w.id} title={`Wave ${i + 1}`} note={<><WaveStart map={map} i={i} enemies={enemies} /> · {w.d.length} enemies</>}>
          <div className="hub-table-wrap">
            <table className="hub-table hub-table--stack">
              <thead><tr><th scope="col">Time</th><th scope="col">Enemy</th><th scope="col">Route</th><th scope="col">Notes</th></tr></thead>
              <tbody>
                {rows(w.d).map((r, k) => {
                  const e = enemies?.[r.enemy];
                  return (
                    <tr key={k}>
                      <td data-label="Time" className="montd-nowrap">{battleTime(r.from)}{r.to !== r.from && `–${battleTime(r.to)}`}</td>
                      <td data-label="Enemy" className="montd-cell-name">
                        <span className="montd-inline-icon">
                          {e && <img src={img.char(e.icon, 0, true)} alt="" loading="lazy" />}
                          <span><Link to={`/enemies/${r.enemy}`}>{e?.name ?? `#${r.enemy}`}</Link>{r.n > 1 && <span className="montd-muted"> ×{r.n}</span>}</span>
                        </span>
                      </td>
                      <td data-label="Route">
                        <button type="button" className="montd-route-chip" style={{ color: routeColour(r.route) }} onClick={() => onRoute(r.route)}
                          title="Show this route on the map">{r.route}</button>
                      </td>
                      <td data-label="Notes">
                        {FLAG_LABEL.filter(([f]) => r.flags & f).map(([f, l, cls]) => <span key={f} className={`hub-badge ${cls} montd-ml`}>{l}</span>)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      ))}
    </div>
  );
}

export default function StageDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, loading, error } = useStages();
  const { data: enemies } = useEnemies();
  const { data: wallets } = useWallets();
  const { data: talents } = useTalents();
  const { data: fxNames } = useEffectNames();
  const s = data?.find((x) => String(x.id) === id);
  const { data: map, loading: mapLoading } = useStageMap(s?.map);
  usePageMeta(!data ? null : !s ? NOT_FOUND_META : {
    title: s.name,
    description: `${s.name}: Monster Musume TD stage — map, enemy routes, waves, enemies, rewards and drop rates.`,
  });
  const tabs = useMemo(() => [
    { id: 'overview', label: 'Overview' },
    { id: 'enemies', label: 'Enemies', count: s?.enemies?.length },
    { id: 'map', label: 'Map', hidden: !s?.map },
    { id: 'waves', label: 'Waves', count: map?.waves.length, hidden: !s?.map },
  ], [s, map]);
  const tab = tabs.some((t) => t.id === params.get('tab') && !t.hidden) ? params.get('tab')! : 'overview';
  const route = Number(params.get('route')) || 0;
  const setParam = (changes: Record<string, string | null>) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v) n.set(k, v); else n.delete(k); }
    setParams(n, { replace: true });
  };
  const setTab = (t: string) => setParam({ tab: t === 'overview' ? null : t });
  const showRoute = (r: number) => setParam({ tab: 'map', route: r ? String(r) : null });

  if (!data) return <LoadState loading={loading} error={error} />;
  if (!s) {
    return (
      <>
        <h1 className="montd-visually-hidden">Stage not found</h1>
        <EmptyState title="Stage not found" hint={`No stage with ID ${id}.`} action={<Link className="hub-btn" to="/stages">All stages</Link>} />
      </>
    );
  }
  const need = s.need ? data.find((x) => x.id === s.need) : undefined;
  const sections: [string, string, typeof s.first][] = [
    ['First clear', 'Given once, on the first clear.', s.first],
    ['Clear rewards', 'Each roll has its own chance.', s.clear],
    ['Drops', 'Dropped by enemies.', s.drop],
    ['High-level rewards', '', s.high],
  ];
  const elementName = (el: number) => fxNames?.elementEn?.[el] ?? fxNames?.element[el] ?? String(el);

  return (
    <>
      <Breadcrumbs items={[{ label: 'Stages', href: `/stages?cat=${s.cat}` }, { label: s.name }]} renderLink={renderLink} />
      <PageHeader
        title={s.name}
        id={<span className="hub-id">#{s.id}</span>}
        meta={(
          <MetaChips>
            <MetaChip label="Kind" value={STAGE_CATEGORY[s.cat] ?? s.cat} href={`/stages?cat=${s.cat}`} renderLink={renderLink} />
            <MetaChip label="Stamina" value={s.stamina} icon={<img src={artUrl('/img/wallet/instant_stamina.webp')} alt="" />} />
            <MetaChip label="Rec. level" value={s.lv} />
            {s.rev !== 100 && <MetaChip label="Enemy strength" value={`${s.rev}%`} />}
            {s.limit ? <MetaChip label="Time limit" value={battleTime(s.limit)} /> : null}
          </MetaChips>
        )}
      />
      <UrlTabs label="Stage sections" idBase="montd-stage" active={tab} onChange={setTab} tabs={tabs} />
      <div className="montd-detail">
        <div className="montd-detail__main">
          {tab === 'overview' && (
            <TabPanel tab="overview" idBase="montd-stage">
              <div className="montd-stack">
                {s.text && <Panel title="Briefing"><p className="montd-ttext">{s.text}</p></Panel>}
                {sections.filter(([, , list]) => list?.length).map(([title, note, list]) => (
                  <Panel key={title} title={title} note={note || undefined}>
                    <RewardGrid items={rewardItems(list, wallets)} renderLink={renderLink} />
                  </Panel>
                ))}
              </div>
            </TabPanel>
          )}
          {tab === 'enemies' && (
            <TabPanel tab="enemies" idBase="montd-stage">
              <Panel title="Enemies" note={`How many of each appear. HP and attack are at this stage's strength (${s.rev}%).`}>
                {!s.enemies?.length && <p className="montd-muted">No enemies listed for this stage.</p>}
                <div className="montd-enemies">
                  {s.enemies?.map(([eid, count, boss]) => {
                    const e = enemies?.[eid];
                    return e ? <EnemyCard key={eid} id={eid} e={e} count={count} boss={!!boss} rev={s.rev} names={fxNames ?? undefined} talents={talents ?? undefined} /> : null;
                  })}
                </div>
              </Panel>
            </TabPanel>
          )}
          {tab === 'map' && (
            <TabPanel tab="map" idBase="montd-stage">
              <Panel title="Map" note="Enemies walk the numbered routes towards the core. Pick a route to highlight it; the Waves tab lists who uses which route.">
                {!map && <LoadState loading={mapLoading} error={null} />}
                {map && <StageMapView map={map} route={route} onRoute={(r) => setParam({ route: r ? String(r) : null })} elementName={elementName} />}
                {map && route > 0 && (
                  <p className="montd-note">
                    Route {route}: {[...new Set(map.waves.flatMap((w) => w.d.filter((d) => d[1] === route).map((d) => d[2])))]
                      .map((eid) => enemies?.[eid]?.name ?? `#${eid}`).join(', ') || 'no enemies'}
                  </p>
                )}
              </Panel>
            </TabPanel>
          )}
          {tab === 'waves' && (
            <TabPanel tab="waves" idBase="montd-stage">
              {!map && <LoadState loading={mapLoading} error={null} />}
              {map && (
                <>
                  <p className="montd-note">Times count from the start of the battle (30 battle frames a second). Optional enemies need not be defeated to clear.</p>
                  <Waves map={map} enemies={enemies} onRoute={showRoute} />
                </>
              )}
            </TabPanel>
          )}
        </div>
        <InfoBox
          className="montd-detail__side"
          rows={[
            { label: 'Stamina', value: s.stamina },
            { label: 'Starting cost', value: s.cost },
            { label: 'Unit limit', value: s.count },
            { label: 'Life', value: s.life },
            { label: 'Recommended level', value: s.lv },
            ...(s.limit ? [{ label: 'Time limit', value: battleTime(s.limit) }] : []),
            { label: 'Player EXP', value: fmt(s.exp) },
            { label: 'Unit EXP', value: fmt(s.uexp) },
            { label: 'Gold', value: fmt(s.gold) },
            ...(need ? [{ label: 'Unlocked by', value: <Link to={`/stages/${need.id}`}>{need.name}</Link> }] : []),
            ...(s.open ? [{ label: 'Opens', value: s.open }] : []),
            ...(s.close ? [{ label: 'Closes', value: s.close }] : []),
          ]}
        />
      </div>
    </>
  );
}
