import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Breadcrumbs, EmptyState, InfoBox, LoadState, MetaChip, MetaChips, PageHeader, Panel, RewardGrid, TabPanel, UrlTabs, routerLinks,
} from '@altterisk/game-hub';
import {
  STAGE_CATEGORY, battleTime, displayName, img, useBeasts, useCharacters, useEffectNames, useEnemies, useStageMap, useStages, useTalents,
  useWallets, type Enemy, type Stage, type StageMap,
} from '../data';
import { rewardItems } from '../rewards';
import { EnemyCard, EnemyHelp } from '../enemyParts';
import { AbilityList, SkillCard } from '../unitParts';
import type { Talents } from '../talentText';
import { StageMapView, routeColour } from '../stageMap';
import { artUrl } from '../assets';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { HUB, JA, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');
const fmt = (n: number) => n.toLocaleString();

const FLAG_LABEL: [number, string, string][] = [
  [1, tx('Boss', 'ボス'), 'hub-badge--accent'],
  [2, tx('Optional', '撃破不要'), ''],
  [4, tx('Random', 'ランダム'), ''],
  [8, tx('Ends the battle', '戦闘終了'), ''],
  [16, tx('Drops an item', 'アイテムドロップ'), ''],
];

/** How a wave starts: at a time, after another wave, summoned by an enemy, or (unknown) by something else. */
function WaveStart({ map, i, enemies }: { map: StageMap; i: number; enemies: Record<string, Enemy> | null | undefined }) {
  const w = map.waves[i];
  const after = map.waves.findIndex((x) => x.next === w.id);
  const repeat = w.calls > 1 ? tx(`, runs ${w.calls} times`, `、${w.calls}回`) : '';
  if (w.auto) return <>{w.start ? tx(`Starts at ${battleTime(w.start)}`, `${battleTime(w.start)}に開始`) : tx('Starts with the battle', '戦闘開始時')}{repeat}</>;
  if (w.by?.length) {
    return (
      <>
        {w.by.map(([eid, kind, when], k) => (
          <span key={k}>{k > 0 && '; '}{!JA && `${kind === 'open' ? 'Opened' : 'Summoned'} by `}<Link to={`/enemies/${eid}`}>{enemies?.[eid]?.name ?? `#${eid}`}</Link>{JA && (kind === 'open' ? 'が開始' : 'が召喚')} ({when})</span>
        ))}
        {after >= 0 && <span>{tx(`; or after wave ${after + 1}`, `、またはウェーブ${after + 1}の後`)}</span>}
        {repeat}
      </>
    );
  }
  if (after >= 0) return <>{tx(`Starts after wave ${after + 1}`, `ウェーブ${after + 1}の後に開始`)}{repeat}</>;
  return <>{tx('No trigger for this wave in the game data (it may go unused)', 'このウェーブの開始条件はデータにありません（未使用の可能性）')}{repeat}</>;
}

const UNIT_HOW: Record<string, string> = {
  placed: tx('On the field from the start', '最初から配置'), guest: tx('Guest member', 'ゲストメンバー'), standby: tx('Joins your standby mid-battle', '戦闘中に待機に加入'),
};

/** What the stage does beyond its enemies: the hints it shows in battle, the units it hands you, its mid-battle events. */
function StageMechanics({ s, talents }: { s: Stage; talents: Talents | null | undefined }) {
  const { data: chars } = useCharacters();
  const { data: beasts } = useBeasts();
  const { data: fx } = useEffectNames();
  const byCard = useMemo(() => new Map((chars ?? []).filter((c) => c.card && !c.outfit).map((c) => [c.card!, c])), [chars]);
  const events = (s.events ?? []).map((e, i) => {
    const [kind, a, b] = e as [string, number, number];
    if (kind === 'weather') return <li key={i}>{JA ? `天候が${fx?.weather?.[a]?.[1] ?? a}に変わる${b > 0 ? `（${battleTime(b)}）` : ''}` : <>The weather turns to {fx?.weather?.[a]?.[1] ?? `weather ${a}`}{b > 0 && ` for ${battleTime(b)}`}</>}</li>;
    if (kind === 'beast') {
      const bb = beasts?.beasts.find((x) => x.id === a);
      return <li key={i}>{tx('Divine Beast ', '獣神')}<Link to={`/beasts/${a}`}>{bb?.nameEn ?? bb?.name ?? `#${a}`}</Link>{tx(' joins', 'が参戦')}</li>;
    }
    if (kind === 'flyban') return <li key={i}>{tx('Flying units can no longer fly', '飛行ユニットが飛べなくなる')}</li>;
    if (kind === 'nocost') return <li key={i}>{tx('Cost stops recovering by itself', 'コストの自然回復が止まる')}</li>;
    if (kind === 'hidepoint') return <li key={i}>{tx(`Deploy point ${a} is removed`, `配置マス${a}がなくなる`)}</li>;
    return null;
  });
  return (
    <>
      {!!s.units?.length && (
        <Panel title={tx('Units the stage gives you', 'ステージで加わるユニット')} note={tx('Fixed by the stage, on top of your own team.', '自分の編成とは別に、ステージで決まっています。')}>
          <div className="hub-table-wrap">
            <table className="hub-table hub-table--stack">
              <thead><tr><th scope="col">{tx('Unit', 'ユニット')}</th><th scope="col">{tx('How', '加入')}</th><th scope="col">{tx('Level', 'レベル')}</th><th scope="col">{tx('Notes', '備考')}</th></tr></thead>
              <tbody>
                {s.units.map((u, i) => {
                  const c = byCard.get(u.card);
                  return (
                    <tr key={i}>
                      <td data-label={tx('Unit', 'ユニット')} className="montd-cell-name">
                        {c ? (
                          <Link to={`/characters/${c.id}`} className="montd-inline-icon"><img src={img.char(c.id, 0, true)} alt="" loading="lazy" />{displayName(c)}</Link>
                        ) : (
                          <span className="montd-inline-icon">
                            {u.icon && <img src={img.char(u.icon, 0, true)} alt="" loading="lazy" />}
                            <span>{u.nick && <span className="montd-muted">{u.nick} </span>}{u.name ?? `${tx('Card', 'カード')} ${u.card}`}</span>
                          </span>
                        )}
                      </td>
                      <td data-label={tx('How', '加入')}>{UNIT_HOW[u.kind]}{u.point ? tx(` (point ${u.point})`, `（マス${u.point}）`) : ''}</td>
                      <td data-label={tx('Level', 'レベル')}>{u.lv ?? '—'}</td>
                      <td data-label={tx('Notes', '備考')}>
                        {u.fixed ? <span className="hub-badge">{tx('Cannot be moved', '移動不可')}</span> : null}
                        {u.core ? <span className="hub-badge hub-badge--accent montd-ml">{tx(`-${u.core} life if lost`, `撃破時ライフ-${u.core}`)}</span> : null}
                        {u.token ? <span className="hub-badge montd-ml">{tx('Token', 'トークン')}</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {talents && s.units.filter((u) => !byCard.has(u.card) && (u.skills?.length || u.abilities?.length))
            .filter((u, i, all) => all.findIndex((x) => x.card === u.card) === i).map((u) => (
              <section key={u.card} className="montd-npc">
                <h3 className="montd-lineup__head">{u.name ?? `${tx('Card', 'カード')} ${u.card}`} <span className="montd-muted">{u.nick}</span></h3>
                {u.skills?.map((id) => talents.skills[id] && <SkillCard key={id} id={id} skill={talents.skills[id]} slot={tx('Skill', 'スキル')} talents={talents} />)}
                {!!u.abilities?.length && <AbilityList items={u.abilities.map((id) => ({ id }))} talents={talents} />}
              </section>
            ))}
        </Panel>
      )}
      {events.length > 0 && <Panel title={tx('During the battle', '戦闘中の出来事')}><ul className="montd-list">{events}</ul></Panel>}
      {!!s.hints?.length && (
        <Panel title={tx('Battle hints', 'バトルヒント')} note={tx('The game\'s own hints, shown during this stage. They explain enemies and any trick the stage needs.', 'このステージで表示されるゲームのヒントです。敵やステージの攻略法を説明しています。')}>
          <div className="montd-stack">{s.hints.map((h, i) => <EnemyHelp key={h} id={h} open={i === 0} />)}</div>
        </Panel>
      )}
    </>
  );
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
        <Panel key={w.id} title={tx(`Wave ${i + 1}`, `ウェーブ${i + 1}`)} note={<><WaveStart map={map} i={i} enemies={enemies} /> · {tx(`${w.d.length} enemies`, `敵${w.d.length}体`)}</>}>
          <div className="hub-table-wrap">
            <table className="hub-table hub-table--stack">
              <thead><tr><th scope="col">{tx('Time', '時間')}</th><th scope="col">{tx('Enemy', '敵')}</th><th scope="col">{tx('Route', 'ルート')}</th><th scope="col">{tx('Notes', '備考')}</th></tr></thead>
              <tbody>
                {rows(w.d).map((r, k) => {
                  const e = enemies?.[r.enemy];
                  return (
                    <tr key={k}>
                      <td data-label={tx('Time', '時間')} className="montd-nowrap">{battleTime(r.from)}{r.to !== r.from && `–${battleTime(r.to)}`}</td>
                      <td data-label={tx('Enemy', '敵')} className="montd-cell-name">
                        <span className="montd-inline-icon">
                          {e && <img src={img.char(e.icon, 0, true)} alt="" loading="lazy" />}
                          <span><Link to={`/enemies/${r.enemy}`}>{e?.name ?? `#${r.enemy}`}</Link>{r.n > 1 && <span className="montd-muted"> ×{r.n}</span>}</span>
                        </span>
                      </td>
                      <td data-label={tx('Route', 'ルート')}>
                        <button type="button" className="montd-route-chip" style={{ color: routeColour(r.route) }} onClick={() => onRoute(r.route)}
                          title={tx('Show this route on the map', 'このルートをマップで表示')}>{r.route}</button>
                      </td>
                      <td data-label={tx('Notes', '備考')}>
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
    description: tx(`${s.name}: Monster Musume TD stage — map, enemy routes, waves, enemies, rewards and drop rates.`, `${s.name}：モンスター娘TDのステージ。マップ、敵のルート、ウェーブ、敵、報酬、ドロップ率。`),
  });
  const tabs = useMemo(() => [
    { id: 'overview', label: tx('Overview', '概要') },
    { id: 'enemies', label: tx('Enemies', '敵'), count: s?.enemies?.length },
    { id: 'map', label: tx('Map', 'マップ'), hidden: !s?.map },
    { id: 'waves', label: tx('Waves', 'ウェーブ'), count: map?.waves.length, hidden: !s?.map },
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

  if (!data) return <LoadState loading={loading} error={error} labels={HUB.load} />;
  if (!s) {
    return (
      <>
        <h1 className="montd-visually-hidden">{tx('Stage not found', 'ステージが見つかりません')}</h1>
        <EmptyState title={tx('Stage not found', 'ステージが見つかりません')} hint={tx(`No stage with ID ${id}.`, `ID ${id} のステージはありません。`)}
          action={<Link className="hub-btn" to="/stages">{tx('All stages', 'ステージ一覧')}</Link>} />
      </>
    );
  }
  const need = s.need ? data.find((x) => x.id === s.need) : undefined;
  const sections: [string, string, typeof s.first][] = [
    [tx('First clear', '初回クリア報酬'), tx('Given once, on the first clear.', '初回クリア時に一度だけ。'), s.first],
    [tx('Clear rewards', 'クリア報酬'), tx('Each roll has its own chance.', '抽選ごとに確率があります。'), s.clear],
    [tx('Drops', 'ドロップ'), tx('Dropped by enemies.', '敵がドロップします。'), s.drop],
    [tx('High-level rewards', '高レベル報酬'), '', s.high],
  ];
  const elementName = (el: number) => fxNames?.elementEn?.[el] ?? fxNames?.element[el] ?? String(el);

  return (
    <>
      <Breadcrumbs items={[{ label: tx('Stages', 'ステージ'), href: `/stages?cat=${s.cat}` }, { label: s.name }]} renderLink={renderLink} />
      <PageHeader
        title={s.name}
        id={<span className="hub-id">#{s.id}</span>}
        meta={(
          <MetaChips>
            <MetaChip label={tx('Kind', '種類')} value={STAGE_CATEGORY[s.cat] ?? s.cat} href={`/stages?cat=${s.cat}`} renderLink={renderLink} />
            <MetaChip label={tx('Stamina', 'スタミナ')} value={s.stamina} icon={<img src={artUrl('/img/wallet/instant_stamina.webp')} alt="" />} />
            <MetaChip label={tx('Rec. level', '推奨レベル')} value={s.lv} />
            {s.rev !== 100 && <MetaChip label={tx('Enemy strength', '敵の強さ')} value={`${s.rev}%`} />}
            {s.limit ? <MetaChip label={tx('Time limit', '制限時間')} value={battleTime(s.limit)} /> : null}
          </MetaChips>
        )}
      />
      <UrlTabs label={tx('Stage sections', 'ステージの項目')} idBase="montd-stage" active={tab} onChange={setTab} tabs={tabs} />
      <div className="montd-detail">
        <div className="montd-detail__main">
          {tab === 'overview' && (
            <TabPanel tab="overview" idBase="montd-stage">
              <div className="montd-stack">
                {s.text && <Panel title={tx('Briefing', 'ブリーフィング')}><p className="montd-ttext">{s.text}</p></Panel>}
                <StageMechanics s={s} talents={talents} />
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
              <Panel title={tx('Enemies', '敵')} note={tx(`How many of each appear. HP and attack are at this stage's strength (${s.rev}%).`, `出現数。HPと攻撃力はこのステージの強さ（${s.rev}%）で表示。`)}>
                {!s.enemies?.length && <p className="montd-muted">{tx('No enemies listed for this stage.', 'このステージの敵データはありません。')}</p>}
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
              <Panel title={tx('Map', 'マップ')} note={tx('Enemies walk the numbered routes towards the core. Pick a route to highlight it; the Waves tab lists who uses which route.', '敵は番号付きのルートを通って拠点へ向かいます。ルートを選ぶと強調表示します。どの敵がどのルートかはウェーブのタブにあります。')}>
                {!map && <LoadState loading={mapLoading} error={null} labels={HUB.load} />}
                {map && <StageMapView map={map} route={route} onRoute={(r) => setParam({ route: r ? String(r) : null })} elementName={elementName} />}
                {map && route > 0 && (
                  <p className="montd-note">
                    {tx('Route', 'ルート')} {route}: {[...new Set(map.waves.flatMap((w) => w.d.filter((d) => d[1] === route).map((d) => d[2])))]
                      .map((eid) => enemies?.[eid]?.name ?? `#${eid}`).join(', ') || tx('no enemies', '敵なし')}
                  </p>
                )}
              </Panel>
            </TabPanel>
          )}
          {tab === 'waves' && (
            <TabPanel tab="waves" idBase="montd-stage">
              {!map && <LoadState loading={mapLoading} error={null} labels={HUB.load} />}
              {map && (
                <>
                  <p className="montd-note">{tx('Times count from the start of the battle (30 battle frames a second). Optional enemies need not be defeated to clear.', '時間は戦闘開始からの経過（1秒＝30フレーム）。「撃破不要」の敵は倒さなくてもクリアできます。')}</p>
                  <Waves map={map} enemies={enemies} onRoute={showRoute} />
                </>
              )}
            </TabPanel>
          )}
        </div>
        <InfoBox
          className="montd-detail__side"
          rows={[
            { label: tx('Stamina', 'スタミナ'), value: s.stamina },
            { label: tx('Starting cost', '初期コスト'), value: s.cost },
            { label: tx('Unit limit', '出撃数'), value: s.count },
            { label: tx('Life', 'ライフ'), value: s.life },
            { label: tx('Recommended level', '推奨レベル'), value: s.lv },
            ...(s.limit ? [{ label: tx('Time limit', '制限時間'), value: battleTime(s.limit) }] : []),
            { label: tx('Player EXP', 'プレイヤーEXP'), value: fmt(s.exp) },
            { label: tx('Unit EXP', 'ユニットEXP'), value: fmt(s.uexp) },
            { label: tx('Gold', 'ゴールド'), value: fmt(s.gold) },
            ...(need ? [{ label: tx('Unlocked by', '解放条件'), value: <Link to={`/stages/${need.id}`}>{need.name}</Link> }] : []),
            ...(s.open ? [{ label: tx('Opens', '開始'), value: s.open }] : []),
            ...(s.close ? [{ label: tx('Closes', '終了'), value: s.close }] : []),
          ]}
        />
      </div>
    </>
  );
}
