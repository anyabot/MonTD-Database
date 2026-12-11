import { Link } from 'react-router-dom';
import { LoadState, Panel, UnitGrid, UnitTile, routerLinks } from '@altterisk/game-hub';
import { img, useBeasts, useNames, useTalents, type BeastBuff } from '../data';
import { EffectList, useEffects } from '../unitParts';
import { effectsOf } from '../effects';
import type { Talents } from '../talentText';
import { HUB, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');

/** One compact row per range: the effect lines only, the game's text on hover. */
function BuffTable({ title, note, rows, talents, unit }: { title: string; note: string; rows: BeastBuff[]; talents: Talents; unit: string }) {
  const fxNames = useEffects();
  return (
    <Panel title={title} note={note}>
      <div className="hub-table-wrap">
        <table className="hub-table">
          <thead><tr><th scope="col">{unit}</th><th scope="col">{tx('Effects', '効果')}</th></tr></thead>
          <tbody>
            {rows.filter((r) => r.ability && talents.abilities[r.ability]).map((r) => {
              const a = talents.abilities[r.ability!];
              return (
                <tr key={`${r.min}-${r.max}`} title={a.text}>
                  <td data-label={unit} className="montd-cell-name">{r.min === r.max ? r.min : `${r.min}–${r.max}`}</td>
                  <td data-label={tx('Effects', '効果')} className="montd-cell-wide">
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
      <h1 className="montd-page-title">{tx('Divine Beasts', '獣神')}</h1>
      <p className="montd-note">{tx('獣神: summoned during battle. Each has a passive and (except apprentices) a skill that level up; the team gains buffs from their total level and from how many you own.', '戦闘中に召喚します。パッシブと（見習いを除き）スキルを持ち、レベルアップします。合計レベルと所持数に応じて編成にバフがかかります。')}</p>
      <LoadState loading={loading} error={error} labels={HUB.load} />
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
          <BuffTable title={tx('Total level buffs', '合計レベルバフ')} note={tx('While the total level of your Divine Beasts is in the range.', '獣神の合計レベルがこの範囲のとき。')} rows={data.levelBuffs} talents={talents} unit={tx('Total level', '合計レベル')} />
          <BuffTable title={tx('Collection buffs', '所持数バフ')} note={tx('With this many Divine Beasts owned.', 'この数の獣神を所持しているとき。')} rows={data.countBuffs} talents={talents} unit={tx('Owned', '所持数')} />
        </div>
      )}
    </>
  );
}
