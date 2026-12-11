import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, LoadState, MetaChip, MetaChips, PageHeader, Panel, routerLinks } from '@altterisk/game-hub';
import { STAGE_CATEGORY, img, useEffectNames, useEnemies, useStages, useTalents } from '../data';
import { EnemyCard, enemyTags } from '../enemyParts';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { HUB, tn, tx } from '../i18n';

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
    description: tx(`${e.name}: Monster Musume TD enemy — stats, resistances, abilities and the stages it appears in.`, `${e.name}：モンスター娘TDの敵。ステータス、耐性、アビリティ、出現ステージ。`),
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

  if (!enemies) return <LoadState loading={loading} error={error} labels={HUB.load} />;
  if (!e) {
    return (
      <>
        <h1 className="montd-visually-hidden">{tx('Enemy not found', '敵が見つかりません')}</h1>
        <EmptyState title={tx('Enemy not found', '敵が見つかりません')} hint={tx(`No enemy with ID ${id}.`, `ID ${id} の敵はいません。`)}
          action={<Link className="hub-btn" to="/enemies">{tx('All enemies', '敵一覧')}</Link>} />
      </>
    );
  }
  const byCat = new Map<number, typeof appears>();
  for (const a of appears) byCat.set(a.s.cat, [...(byCat.get(a.s.cat) ?? []), a]);

  return (
    <>
      <Breadcrumbs items={[{ label: tx('Enemies', '敵'), href: '/enemies' }, { label: e.name }]} renderLink={renderLink} />
      <PageHeader
        art={<img src={img.char(e.icon, 0, true)} alt="" width={96} height={96} />}
        title={e.name}
        subtitle={e.nick}
        id={<span className="hub-id">#{id}</span>}
        meta={(
          <MetaChips>
            {enemyTags(e, names ?? undefined).map((t) => <MetaChip key={t} value={t} />)}
            <MetaChip label={tx('Stages', 'ステージ')} value={appears.length} />
          </MetaChips>
        )}
      />
      <div className="montd-stack">
        {e.text && <Panel title={tx('Description', '説明')}><p className="montd-ttext">{e.text}</p></Panel>}
        <Panel title={tx('Stats', 'ステータス')} note={tx('Base values (100% strength). A stage scales HP and attack by its enemy strength.', '基本値（強さ100%）。ステージごとに敵の強さでHPと攻撃力が変わります。')}>
          <EnemyCard id={Number(id)} e={e} rev={100} names={names ?? undefined} talents={talents ?? undefined} helpOpen />
        </Panel>
        <Panel title={tx('Appears in', '出現ステージ')} note={tx(`${appears.length} stages, grouped by kind. HP and attack at each stage's strength.`, `${appears.length}ステージ（種類別）。HPと攻撃力は各ステージの強さで表示。`)}>
          {!appears.length && <p className="montd-muted">{tx('Not placed in any stage.', 'どのステージにも配置されていません。')}</p>}
          {[...byCat].map(([cat, list]) => (
            <section key={cat} className="montd-appears">
              <h3 className="montd-subhead">{STAGE_CATEGORY[cat] ?? `${tx('Kind', '種類')} ${cat}`} <span className="montd-muted">({list.length})</span></h3>
              <div className="hub-table-wrap">
                <table className="hub-table hub-table--stack">
                  <thead><tr><th scope="col">{tx('Stage', 'ステージ')}</th><th scope="col">{tx('Count', '数')}</th><th scope="col">{tx('Strength', '強さ')}</th><th scope="col">HP</th><th scope="col">{tx('Attack', '攻撃力')}</th></tr></thead>
                  <tbody>
                    {list.map(({ s, count, boss }) => (
                      <tr key={s.id}>
                        <td data-label={tx('Stage', 'ステージ')} className="montd-cell-name"><Link to={`/stages/${s.id}?tab=enemies`}>{s.name}</Link>
                          {boss && <span className="hub-badge hub-badge--accent montd-ml">{tx('Boss', 'ボス')}</span>}</td>
                        <td data-label={tx('Count', '数')}>{count || '—'}</td>
                        <td data-label={tx('Strength', '強さ')}>{s.rev}%</td>
                        <td data-label="HP">{fmt(Math.trunc(e.life * s.rev / 100))}</td>
                        <td data-label={tx('Attack', '攻撃力')}>{fmt(Math.trunc(e.power * s.rev / 100))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </Panel>
        {variants.length > 0 && (
          <Panel title={tx('Same name, other versions', '同名の別バージョン')} note={tx('Enemies with this name but their own stats or abilities.', '同じ名前で、ステータスやアビリティが異なる敵。')}>
            <ul className="montd-versions">
              {variants.map(([vid, v]) => (
                <li key={vid}>
                  <Link to={`/enemies/${vid}`} className="montd-inline-icon"><img src={img.char(v.icon, 0, true)} alt="" loading="lazy" />{v.name} <span className="hub-id">#{vid}</span></Link>
                  <span className="montd-muted"> HP {fmt(v.life)} · {tx('ATK', '攻撃')} {fmt(v.power)} · {tn(v.stages?.length ?? 0, 'stage', 'stages', 'ステージ')}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
