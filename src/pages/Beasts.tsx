import { Link } from 'react-router-dom';
import { LoadState, Panel, UnitGrid, UnitTile, routerLinks } from '@altterisk/game-hub';
import { img, useBeasts, useNames, useTalents, type BeastBuff } from '../data';
import { EffectList, useEffects } from '../unitParts';
import { effectsOf } from '../effects';
import type { Talents } from '../talentText';

const renderLink = routerLinks(Link, 'to');

/** One compact row per range: the effect lines only, the game's text on hover. */
function BuffTable({ title, note, rows, talents, unit }: { title: string; note: string; rows: BeastBuff[]; talents: Talents; unit: string }) {
  const fxNames = useEffects();
  return (
    <Panel title={title} note={note}>
      <div className="hub-table-wrap">
        <table className="hub-table">
          <thead><tr><th scope="col">{unit}</th><th scope="col">Effects</th></tr></thead>
          <tbody>
            {rows.filter((r) => r.ability && talents.abilities[r.ability]).map((r) => {
              const a = talents.abilities[r.ability!];
              return (
                <tr key={`${r.min}-${r.max}`} title={a.text}>
                  <td data-label={unit} className="montd-cell-name">{r.min === r.max ? r.min : `${r.min}–${r.max}`}</td>
                  <td data-label="Effects" className="montd-cell-wide">
                    {fxNames ? <EffectList items={effectsOf(a.talents, a.fx, fxNames)} /> : a.text}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Divine Beasts (獣神): one tile each, then the team buffs from their total level and how many you own. */
export default function Beasts() {
  const { data, loading, error } = useBeasts();
  const { data: talents } = useTalents();
  const { data: names } = useNames();
  return (
    <>
      <h1 className="montd-page-title">Divine Beasts</h1>
      <p className="montd-note">獣神: summoned during battle. Each has a passive and (except apprentices) a skill that level up; the team gains buffs from their total level and from how many you own.</p>
      <LoadState loading={loading} error={error} />
      {data && (
        <UnitGrid density="row" className="montd-home-units">
          {data.beasts.map((b) => (
            <UnitTile key={b.id} density="row" href={`/beasts/${b.id}`} renderLink={renderLink}
              art={<img src={img.char(b.icon, 0, true)} alt="" width={56} height={56} loading="lazy" />}
              title={b.nameEn ?? b.name} id={<span className="hub-id">#{b.id}</span>}
              subtitle={[b.name, b.titleEn ?? b.title, names?.elementEn[b.element]].filter(Boolean).join(' · ')}
              start={<img className="montd-tile-icon" src={img.type(b.element)} alt="" />} />
          ))}
        </UnitGrid>
      )}
      {data && talents && (
        <div className="montd-pair">
          <BuffTable title="Total level buffs" note="While the total level of your Divine Beasts is in the range." rows={data.levelBuffs} talents={talents} unit="Total level" />
          <BuffTable title="Collection buffs" note="With this many Divine Beasts owned." rows={data.countBuffs} talents={talents} unit="Owned" />
        </div>
      )}
    </>
  );
}
