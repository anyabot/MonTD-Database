import { useMemo } from 'react';
import { EmptyState, LoadState, Panel } from '@altterisk/game-hub';
import { img, useCharms, useEffectNames } from '../data';
import { effectsOf, type Fx } from '../effects';

/** A charm stat line's text at one value, the same way skills describe that stat ("Max HP +10%"). */
function statText(talent: number, value: number, names: ReturnType<typeof useEffectNames>['data']): string {
  if (!names) return String(value);
  const fx: Fx[] = [[talent, 0, 0, [], []]];
  return effectsOf([[[[value]], [[0]], []]], fx, names)[0]?.text ?? String(value);
}

/** The game files name the charms "チャーム1".."チャーム4". */
const charmName = (name: string) => name.replace(/^チャーム(\d+)$/, 'Charm $1');

export default function Charms() {
  const { data, loading, error } = useCharms();
  const { data: names } = useEffectNames();
  const lines = useMemo(() => data?.lines ?? [], [data]);

  return (
    <>
      <h1 className="montd-page-title">Charms</h1>
      <p className="montd-muted">
        Charms go in a character's charm slots. Each charm you get comes with its own random stat lines: which lines it has
        and their values are rolled by the server for each charm, so two charms of the same kind can differ.
      </p>
      <LoadState loading={loading} error={error} />
      {data && !data.charms.length && <EmptyState title="No charms in the data" />}
      {data && (
        <div className="montd-stack">
          <Panel title="Charm kinds" note="The four charms in the game files, one per rarity.">
            <ul className="montd-charms">
              {data.charms.map((c) => (
                <li key={c.id} className="montd-charm">
                  <img src={img.charm(c.icon)} alt="" width={64} height={64} loading="lazy" />
                  <div>
                    <strong>{charmName(c.name)}</strong> <span className="hub-id">#{c.id}</span>
                    <div className="montd-muted">{[...new Set([c.rarityEn || c.rarity, c.rarityName])].join(' · ')}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Stat lines" note="The lines a charm can roll. Base and max are the two values the game files give each line.">
            <div className="hub-table-wrap">
              <table className="hub-table hub-table--stack">
                <thead><tr><th scope="col">Stat</th><th scope="col">Game text</th><th scope="col">Base</th><th scope="col">Max</th></tr></thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.id}>
                      <td data-label="Stat" className="montd-cell-name">{statText(l.talent, 0, names).replace(/\s*[-+=]\s*0%?$/, '')} <span className="hub-id">#{l.id}</span></td>
                      <td data-label="Game text">{l.text.replace('{0}', 'N')} <span className="montd-muted">({l.name})</span></td>
                      <td data-label="Base">{statText(l.talent, l.param, names)}</td>
                      <td data-label="Max">{statText(l.talent, l.maxParam, names)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
