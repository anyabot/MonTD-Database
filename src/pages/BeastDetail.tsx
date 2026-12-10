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

const renderLink = routerLinks(Link, 'to');
const sec = (frames?: number) => (frames ? `${Math.round(frames / 6) / 10}s` : '—');
const artLabel = (f: string) => (f.startsWith('ch_') ? 'Battle sprite' : `Story art · Pose ${Number(/_(\d+)\.\w+$/.exec(f)?.[1] ?? 0) + 1}`);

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
        <thead><tr><th scope="col">To level</th><th scope="col">Materials</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.level}>
              <td data-label="To level" className="montd-cell-name">Lv {r.level}</td>
              <td data-label="Materials" className="montd-cell-wide"><MaterialList items={r.items} wallets={wallets} /></td>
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
  usePageMeta(!data ? null : !b ? NOT_FOUND_META : { title: `${b.nameEn ?? b.name} (Divine Beast)`, description: `${b.title} ${b.name}: Monster Musume TD Divine Beast — passive, skill, summon stats and materials.` });

  if (!data) return <LoadState loading={loading} error={error} />;
  if (!b) {
    return (
      <>
        <h1 className="montd-visually-hidden">Divine Beast not found</h1>
        <EmptyState title="Divine Beast not found" hint={`No Divine Beast with ID ${id}.`} action={<Link className="hub-btn" to="/beasts">All Divine Beasts</Link>} />
      </>
    );
  }
  const spine: SpineEntry[] = b.art.map((f) => ({ file: f, label: artLabel(f) }));
  const pSkill = passive ? asSkill(passive) : undefined;
  const pLevel = Math.min(level ?? pSkill?.maxLevel ?? 1, pSkill?.maxLevel ?? 1);

  return (
    <>
      <Breadcrumbs items={[{ label: 'Divine Beasts', href: '/beasts' }, { label: b.nameEn ?? b.name }]} renderLink={renderLink} />
      <PageHeader art={<img src={img.char(b.icon, 0, true)} alt="" />} title={b.nameEn ?? b.name} id={<span className="hub-id">#{b.id}</span>}
        subtitle={`${b.titleEn ?? b.title} · 【${b.title}】${b.name}`} />
      <div className="montd-detail">
        <div className="montd-detail__main">
          {spine.length > 0 && <Panel title="Art"><SpineView entries={spine} /></Panel>}
          {pSkill && passive && (
            <Panel title="Passive" note="Levels up with materials; values at the chosen level.">
              <div className="montd-skill">
                <div className="montd-skill__head"><span className="hub-badge hub-badge--accent">Passive</span><strong>{passive.name}</strong></div>
                {pSkill.maxLevel > 1 && <LevelControl label={`Passive level (max ${pSkill.maxLevel})`} value={pLevel} min={1} max={pSkill.maxLevel} onChange={setLevel} />}
                <p className="montd-skill__text"><TalentText parts={fillText(passive.text, passive.talents, pLevel, pSkill)} /></p>
                {fxNames && <EffectList items={effectsOf(passive.talents, passive.fx, fxNames, pLevel, pSkill)} />}
              </div>
              <RecipeTable rows={b.passiveRecipe} wallets={wallets} />
            </Panel>
          )}
          {b.apprentice ? <p className="montd-muted">Apprentice Divine Beasts have no active skill, only the passive.</p> : null}
          {talents && b.skills.length > 0 && (
            <>
              <SkillPanel talents={talents} c={{ id: b.id, skins: [], first: '', skills: b.skills.map((sid) => ({ id: sid, slot: '獣神スキル' })) }} />
              {b.skillRecipe.length > 0 && (
                <Panel title="Skill level materials"><RecipeTable rows={b.skillRecipe} wallets={wallets} /></Panel>
              )}
            </>
          )}
        </div>
        <InfoBox
          className="montd-detail__side"
          rows={[
            { label: 'Element', value: names?.elementEn[b.element] ?? b.element },
            ...(b.released ? [{ label: 'Released', value: b.releasedVia ? `${b.released} · ${b.releasedVia}` : b.released }] : []),
            { label: 'Summon time', value: `${b.summon.time ?? '—'}s` },
            { label: 'Uses per battle', value: b.summon.stock ?? '—' },
            { label: 'First wait', value: sec(b.summon.standby) },
            { label: 'Cool down', value: sec(b.summon.interval) },
            ...(b.summon.recoverCost ? [{ label: 'Recover cost', value: b.summon.recoverCost }] : []),
          ]}
        />
      </div>
    </>
  );
}
