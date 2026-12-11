import { useMemo } from 'react';
import { EmptyState, LoadState, Panel } from '@altterisk/game-hub';
import { img, useCharms } from '../data';
import { HUB, tx } from '../i18n';

/** A line as the game shows it: its own text with the value put in ("Critical rate +{0}%" -> "Critical rate +2%"). */
const lineText = (text: string, value: number | string) => text.replace('{0}', String(value));

export default function Charms() {
  const { data, loading, error } = useCharms();
  const lines = useMemo(() => data?.lines ?? [], [data]);

  return (
    <>
      <h1 className="montd-page-title">{tx('Charms', 'チャーム')}</h1>
      <p className="montd-muted">
        {tx('Charms go in a character\'s charm slots. Each charm you get comes with its own random stat lines: which lines it has and their values are rolled by the server for each charm, so two charms of the same kind can differ.',
          'チャームはキャラクターのチャーム枠に装備します。入手したチャームごとにランダムな効果が付き、効果の種類と数値はサーバーで抽選されるため、同じ種類でも違いがあります。')}
      </p>
      <LoadState loading={loading} error={error} labels={HUB.load} />
      {data && !data.charms.length && <EmptyState title={tx('No charms in the data', 'チャームのデータがありません')} />}
      {data && (
        <div className="montd-stack">
          <Panel title={tx('Charm kinds', 'チャームの種類')} note={tx(`The ${data.charms.length} charms in the game files.`, `ゲームのファイルにある${data.charms.length}種類のチャーム。`)}>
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
          <Panel title={tx('Stat lines', '効果')} note={tx('The lines a charm can roll, worded as the game shows them. Low and high are the two values the game files give each line; an owned charm\'s value is rolled by the server.', 'チャームに付く効果（ゲームの表記）。最小・最大はゲームのファイルにある2つの値で、実際の値はサーバーで抽選されます。')}>
            <div className="hub-table-wrap">
              <table className="hub-table hub-table--stack">
                <thead><tr><th scope="col">{tx('Line', '効果')}</th><th scope="col">{tx('Low', '最小')}</th><th scope="col">{tx('High', '最大')}</th></tr></thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.id}>
                      <td data-label={tx('Line', '効果')} className="montd-cell-name">{lineText(l.text, 'N')} <span className="hub-id">#{l.id}</span>
                        <div className="montd-muted">{l.name}</div></td>
                      <td data-label={tx('Low', '最小')}>{lineText(l.text, l.param)}</td>
                      <td data-label={tx('High', '最大')}>{lineText(l.text, l.maxParam)}</td>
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
