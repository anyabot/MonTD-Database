import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs, EmptyState, InfoBox, LevelControl, LoadState, PageHeader, Panel, routerLinks } from '@altterisk/game-hub';
import { img, useBeasts, useNames, useTalents, useWallets, type RecipeLevel } from '../data';
import { SpineView, type SpineEntry } from '../SpineView';
import { EffectList, MaterialList, SkillPanel, TalentText, useEffects } from '../unitParts';
import { effectsOf } from '../effects';
import { fillText, type AbilityDef, type SkillDef } from '../talentText';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { HUB, JA, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');
const sec = (frames?: number) => (frames ? `${Math.round(frames / 6) / 10}${tx('s', '秒')}` : '—');
const artLabel = (f: string) => (f.startsWith('ch_') ? tx('Battle sprite', 'バトルキャラ') : `${tx('Story art · Pose', '立ち絵 · ポーズ')} ${Number(/_(\d+)\.\w+$/.exec(f)?.[1] ?? 0) + 1}`);

/** A levelled passive shown like a skill: values at the chosen level. */
const asSkill = (a: AbilityDef): SkillDef => ({
  name: a.name, text: a.text, talents: a.talents, fx: a.fx, maxLevel: a.maxLevel ?? 1, addMax: 0,
  cool: [0, 0], duration: [0, 0], cost: [0, 0],
});

function RecipeTable({ rows, wallets }: { rows: RecipeLevel[]; wallets: Parameters<typeof MaterialList>[0]['wallets'] }) {
  if (!rows.length) return null;
  return (
    <div className="hub-table-wrap">
      <table className="hub-table hub-table--stack">
        <thead><tr><th scope="col">{tx('To level', 'レベル')}</th><th scope="col">{tx('Materials', '素材')}</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.level}>
              <td data-label={tx('To level', 'レベル')} className="montd-cell-name">Lv {r.level}</td>
              <td data-label={tx('Materials', '素材')} className="montd-cell-wide"><MaterialList items={r.items} wallets={wallets} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function BeastDetail() {
  const { id } = useParams();
  const { data, loading, error } = useBeasts();
  const { data: talents } = useTalents();
  const { data: names } = useNames();
  const { data: wallets } = useWallets();
  const fxNames = useEffects();
  const b = data?.beasts.find((x) => String(x.id) === id);
  const passive = b?.abilities[0] && talents ? talents.abilities[b.abilities[0]] : undefined;
  const [level, setLevel] = useState<number | null>(null);
  usePageMeta(!data ? null : !b ? NOT_FOUND_META : { title: tx(`${b.nameEn ?? b.name} (Divine Beast)`, `${b.name}（獣神）`), description: tx(`${b.title} ${b.name}: Monster Musume TD Divine Beast — passive, skill, summon stats and materials.`, `【${b.title}】${b.name}：モンスター娘TDの獣神。パッシブ、スキル、召喚ステータス、素材。`) });

  if (!data) return <LoadState loading={loading} error={error} labels={HUB.load} />;
  if (!b) {
    return (
      <>
        <h1 className="montd-visually-hidden">{tx('Divine Beast not found', '獣神が見つかりません')}</h1>
        <EmptyState title={tx('Divine Beast not found', '獣神が見つかりません')} hint={tx(`No Divine Beast with ID ${id}.`, `ID ${id} の獣神はいません。`)}
          action={<Link className="hub-btn" to="/beasts">{tx('All Divine Beasts', '獣神一覧')}</Link>} />
      </>
    );
  }
  const spine: SpineEntry[] = b.art.map((f) => ({ file: f, label: artLabel(f) }));
  const pSkill = passive ? asSkill(passive) : undefined;
  const pLevel = Math.min(level ?? pSkill?.maxLevel ?? 1, pSkill?.maxLevel ?? 1);

  return (
    <>
      <Breadcrumbs items={[{ label: tx('Divine Beasts', '獣神'), href: '/beasts' }, { label: b.nameEn ?? b.name }]} renderLink={renderLink} />
      <PageHeader art={<img src={img.char(b.icon, 0, true)} alt="" />} title={b.nameEn ?? b.name} id={<span className="hub-id">#{b.id}</span>}
        subtitle={JA ? `【${b.title}】` : `${b.titleEn ?? b.title} · 【${b.title}】${b.name}`} />
      <div className="montd-detail">
        <div className="montd-detail__main">
          {spine.length > 0 && <Panel title={tx('Art', 'アート')}><SpineView entries={spine} /></Panel>}
          {pSkill && passive && (
            <Panel title={tx('Passive', 'パッシブ')} note={tx('Levels up with materials; values at the chosen level.', '素材でレベルアップ。選んだレベルでの値。')}>
              <div className="montd-skill">
                <div className="montd-skill__head"><span className="hub-badge hub-badge--accent">{tx('Passive', 'パッシブ')}</span><strong>{passive.name}</strong></div>
                {pSkill.maxLevel > 1 && <LevelControl label={tx(`Passive level (max ${pSkill.maxLevel})`, `パッシブレベル（最大 ${pSkill.maxLevel}）`)} value={pLevel} min={1} max={pSkill.maxLevel} onChange={setLevel} />}
                <p className="montd-skill__text"><TalentText parts={fillText(passive.text, passive.talents, pLevel, pSkill)} /></p>
                {fxNames && <EffectList items={effectsOf(passive.talents, passive.fx, fxNames, pLevel, pSkill)} />}
              </div>
              <RecipeTable rows={b.passiveRecipe} wallets={wallets} />
            </Panel>
          )}
          {b.apprentice ? <p className="montd-muted">{tx('Apprentice Divine Beasts have no active skill, only the passive.', '見習い獣神はスキルを持たず、パッシブのみです。')}</p> : null}
          {talents && b.skills.length > 0 && (
            <>
              <SkillPanel talents={talents} c={{ id: b.id, skins: [], first: '', skills: b.skills.map((sid) => ({ id: sid, slot: '獣神スキル' })) }} />
              {b.skillRecipe.length > 0 && (
                <Panel title={tx('Skill level materials', 'スキルレベル素材')}><RecipeTable rows={b.skillRecipe} wallets={wallets} /></Panel>
              )}
            </>
          )}
        </div>
        <InfoBox
          className="montd-detail__side"
          rows={[
            { label: tx('Element', '属性'), value: names?.elementEn[b.element] ?? b.element },
            ...(b.released ? [{ label: tx('Released', '実装'), value: b.releasedVia ? `${b.released} · ${b.releasedVia}` : b.released }] : []),
            { label: tx('Summon time', '召喚時間'), value: `${b.summon.time ?? '—'}${tx('s', '秒')}` },
            { label: tx('Uses per battle', '1戦闘の使用回数'), value: b.summon.stock ?? '—' },
            { label: tx('First wait', '初回待機'), value: sec(b.summon.standby) },
            { label: tx('Cool down', 'クールダウン'), value: sec(b.summon.interval) },
            ...(b.summon.recoverCost ? [{ label: tx('Recover cost', '回復コスト'), value: b.summon.recoverCost }] : []),
          ]}
        />
      </div>
    </>
  );
}
