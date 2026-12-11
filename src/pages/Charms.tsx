import { useMemo } from 'react';
import { EmptyState, LoadState, Panel } from '@altterisk/game-hub';
import { img, useCharms } from '../data';

/** A line as the game shows it: its own text with the value put in ("Critical rate +{0}%" -> "Critical rate +2%"). */
const lineText = (text: string, value: number | string) => text.replace('{0}', String(value));

export default function Charms() {
  const { data, loading, error } = useCharms();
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
          <Panel title="Charm kinds" note={`The ${data.charms.length} charms in the game files.`}>
            <ul className="montd-charms">
              {data.charms.map((c) => (
                <li key={c.id} className="montd-charm">
                  <img src={img.charm(c.icon)} alt="" width={64} height={64} loading="lazy" />
                  <div>
                    <strong>{c.name}</strong> <span className="hub-id">#{c.id}</span>
                    <div className="montd-muted montd-inline-icon"><img src={img.rarity(c.rarity)} alt="" />{c.rarityName || c.rarityEn || c.rarity}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Stat lines" note="The lines a charm can roll, worded as the game shows them. Low and high are the two values the game files give each line; an owned charm's value is rolled by the server.">
            <div className="hub-table-wrap">
              <table className="hub-table hub-table--stack">
                <thead><tr><th scope="col">Line</th><th scope="col">Low</th><th scope="col">High</th></tr></thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.id}>
                      <td data-label="Line" className="montd-cell-name">{lineText(l.text, 'N')} <span className="hub-id">#{l.id}</span>
                        <div className="montd-muted">{l.name}</div></td>
                      <td data-label="Low">{lineText(l.text, l.param)}</td>
                      <td data-label="High">{lineText(l.text, l.maxParam)}</td>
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
