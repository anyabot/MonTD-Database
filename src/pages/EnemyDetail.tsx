import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, LoadState, MetaChip, MetaChips, PageHeader, Panel, routerLinks } from '@altterisk/game-hub';
import { STAGE_CATEGORY, img, useEffectNames, useEnemies, useStages, useTalents } from '../data';
import { EnemyCard, enemyTags } from '../enemyParts';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';

const renderLink = routerLinks(Link, 'to');
const fmt = (n: number) => n.toLocaleString();

/** One enemy: base stats, resistances and abilities, every stage it appears in, and its same-name variants. */
export default function EnemyDetail() {
  const { id } = useParams();
  const { data: enemies, loading, error } = useEnemies();
  const { data: stages } = useStages();
  const { data: talents } = useTalents();
  const { data: names } = useEffectNames();
  const e = enemies?.[id ?? ''];
  usePageMeta(!enemies ? null : !e ? NOT_FOUND_META : {
    title: e.name,
    description: `${e.name}: Monster Musume TD enemy — stats, resistances, abilities and the stages it appears in.`,
  });
  const appears = useMemo(() => {
    if (!e || !stages) return [];
    const ids = new Set(e.stages ?? []);
    return stages.filter((s) => ids.has(s.id)).map((s) => {
      const row = s.enemies?.find((x) => String(x[0]) === id);
      return { s, count: row?.[1] ?? 0, boss: !!row?.[2] };
    });
  }, [e, stages, id]);
  const variants = useMemo(() => Object.entries(enemies ?? {}).filter(([k, x]) => k !== id && e && x.name === e.name), [enemies, e, id]);

  if (!enemies) return <LoadState loading={loading} error={error} />;
  if (!e) {
    return (
      <>
        <h1 className="montd-visually-hidden">Enemy not found</h1>
        <EmptyState title="Enemy not found" hint={`No enemy with ID ${id}.`} action={<Link className="hub-btn" to="/enemies">All enemies</Link>} />
      </>
    );
  }
  const byCat = new Map<number, typeof appears>();
  for (const a of appears) byCat.set(a.s.cat, [...(byCat.get(a.s.cat) ?? []), a]);

  return (
    <>
      <Breadcrumbs items={[{ label: 'Enemies', href: '/enemies' }, { label: e.name }]} renderLink={renderLink} />
      <PageHeader
        art={<img src={img.char(e.icon, 0)} alt="" width={96} height={96} />}
        title={e.name}
        subtitle={e.nick}
        id={<span className="hub-id">#{id}</span>}
        meta={(
          <MetaChips>
            {enemyTags(e, names ?? undefined).map((t) => <MetaChip key={t} value={t} />)}
            <MetaChip label="Stages" value={appears.length} />
          </MetaChips>
        )}
      />
      <div className="montd-stack">
        {e.text && <Panel title="Description"><p className="montd-ttext">{e.text}</p></Panel>}
        <Panel title="Stats" note="Base values (100% strength). A stage scales HP and attack by its enemy strength.">
          <EnemyCard id={Number(id)} e={e} rev={100} names={names ?? undefined} talents={talents ?? undefined} helpOpen />
        </Panel>
        <Panel title="Appears in" note={`${appears.length} stages, grouped by kind. HP and attack at each stage's strength.`}>
          {!appears.length && <p className="montd-muted">Not placed in any stage.</p>}
          {[...byCat].map(([cat, list]) => (
            <section key={cat} className="montd-appears">
              <h3 className="montd-subhead">{STAGE_CATEGORY[cat] ?? `Kind ${cat}`} <span className="montd-muted">({list.length})</span></h3>
              <div className="hub-table-wrap">
                <table className="hub-table hub-table--stack">
                  <thead><tr><th scope="col">Stage</th><th scope="col">Count</th><th scope="col">Strength</th><th scope="col">HP</th><th scope="col">Attack</th></tr></thead>
                  <tbody>
                    {list.map(({ s, count, boss }) => (
                      <tr key={s.id}>
                        <td data-label="Stage" className="montd-cell-name"><Link to={`/stages/${s.id}?tab=enemies`}>{s.name}</Link>
                          {boss && <span className="hub-badge hub-badge--accent montd-ml">Boss</span>}</td>
                        <td data-label="Count">{count || '—'}</td>
                        <td data-label="Strength">{s.rev}%</td>
                        <td data-label="HP">{fmt(Math.trunc(e.life * s.rev / 100))}</td>
                        <td data-label="Attack">{fmt(Math.trunc(e.power * s.rev / 100))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </Panel>
        {variants.length > 0 && (
          <Panel title="Same name, other versions" note="Enemies with this name but their own stats or abilities.">
            <ul className="montd-versions">
              {variants.map(([vid, v]) => (
                <li key={vid}>
                  <Link to={`/enemies/${vid}`} className="montd-inline-icon"><img src={img.char(v.icon, 0, true)} alt="" loading="lazy" />{v.name} <span className="hub-id">#{vid}</span></Link>
                  <span className="montd-muted"> HP {fmt(v.life)} · ATK {fmt(v.power)} · {v.stages?.length ?? 0} stages</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
