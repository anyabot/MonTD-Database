import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, FilterChip, FilterPanel, FilterRow, ListToolbar, LoadState, SearchBox } from '@altterisk/game-hub';
import { img, useNames, useSubSkills, useTalents } from '../data';
import { EffectList, TalentText, useEffects } from '../unitParts';
import { effectsOf } from '../effects';
import { fillText } from '../talentText';

/** Sub skill rarities from rarest (gear_rarity idName). */
const ORDER = ['SSR1', 'SR1', 'R1', 'C1'];

/** Sub skill categories, the colours the game sorts sub skills by. 0 (None) is only used by placeholder data. */
const CATEGORY: Record<number, { key: string; label: string }> = {
  1: { key: 'attack', label: 'Attack' },
  2: { key: 'defense', label: 'Defense' },
  3: { key: 'support', label: 'Support' },
};

/** 究極 (ultimate) sub skills: one per team, equipped from the formation screen only. */
export function CategoryBadge({ category, ultimate }: { category: number; ultimate?: boolean }) {
  const c = CATEGORY[category];
  return (
    <span className="montd-subcat-badges">
      {c && <span className={`montd-subcat montd-subcat--${c.key}`}>{c.label}</span>}
      {ultimate && <span className="montd-subcat montd-subcat--ultimate" title="Equipped from the formation screen only">Ultimate · one per team</span>}
    </span>
  );
}

export default function SubSkills() {
  const { data, loading, error } = useSubSkills();
  const { data: talents } = useTalents();
  const { data: names } = useNames();
  const fxNames = useEffects();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const q = params.get('q') ?? '';
  const rarity = params.get('rarity') ?? '';
  const cat = params.get('cat') ?? '';
  const ult = params.get('ult') === '1';
  const set = (key: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(key, v); else n.delete(key);
    setParams(n, { replace: true });
  };
  // category 0 entries are placeholder data (named ダミーデータ in the game files)
  const all = useMemo(() => (data ?? []).filter((s) => CATEGORY[s.category]), [data]);
  const nameOf = (id: number) => talents?.abilities[id]?.name ?? `#${id}`;
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    return all
      .filter((s) => (!rarity || s.rarity === rarity)
        && (!cat || String(s.category) === cat)
        && (!ult || !!s.ultimate)
        && (!w || `${s.id} ${nameOf(s.id)} ${s.kana} ${talents?.abilities[s.id]?.text ?? ''}`.toLowerCase().includes(w)))
      .sort((a, b) => ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity) || a.id - b.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, q, rarity, cat, ult, talents]);

  return (
    <>
      <h1 className="montd-page-title">Sub skills</h1>
      <p className="montd-muted">Equipped in a character's sub skill slots. Combined from other sub skills or dropped by quests.
        Ultimate (究極) sub skills are limited to one per team and are equipped from the formation screen.</p>
      <FilterPanel open={open} onToggle={() => setOpen(!open)} activeCount={(rarity ? 1 : 0) + (cat ? 1 : 0) + (ult ? 1 : 0)} phoneOnly>
        <FilterRow label="Category">
          {Object.entries(CATEGORY).map(([id, c]) => (
            <FilterChip key={id} active={cat === id} onClick={() => set('cat', cat === id ? null : id)}
              count={all.filter((s) => String(s.category) === id).length}>
              <span className={`montd-subcat-dot montd-subcat-dot--${c.key}`} aria-hidden="true" />{c.label}
            </FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Limit">
          <FilterChip active={ult} onClick={() => set('ult', ult ? null : '1')} count={all.filter((s) => s.ultimate).length}>
            <span className="montd-subcat-dot montd-subcat-dot--ultimate" aria-hidden="true" />Ultimate (one per team)
          </FilterChip>
        </FilterRow>
        <FilterRow label="Rarity">
          {ORDER.map((r) => (
            <FilterChip key={r} active={rarity === r} onClick={() => set('rarity', rarity === r ? null : r)}
              count={all.filter((s) => s.rarity === r).length}><img className="montd-chip-icon" src={img.rarity(r)} alt="" />{names?.subRarity[r] ?? r}</FilterChip>
          ))}
        </FilterRow>
      </FilterPanel>
      <ListToolbar
        search={<SearchBox value={q} onChange={(v) => set('q', v || null)} placeholder="Search by name or effect" label="Search sub skills" />}
        count={`${shown.length} sub skills`}
        activeFilters={(rarity ? 1 : 0) + (cat ? 1 : 0) + (ult ? 1 : 0)}
        onClearFilters={() => {
          const n = new URLSearchParams(params);
          for (const k of ['rarity', 'cat', 'ult']) n.delete(k);
          setParams(n, { replace: true });
        }}
      />
      <LoadState loading={loading} error={error} />
      {data && !shown.length && <EmptyState title="No sub skills match" hint="Change the search or the rarity." />}
      {talents && (
        <div className="hub-table-wrap">
          <table className="hub-table hub-table--stack">
            <thead><tr><th scope="col">Name</th><th scope="col">Category</th><th scope="col">Rarity</th><th scope="col">Effect</th><th scope="col">Made from</th><th scope="col">Where to get</th></tr></thead>
            <tbody>
              {shown.map((s) => {
                const a = talents.abilities[s.id];
                return (
                  <tr key={s.id} className={`montd-subrow montd-subrow--${CATEGORY[s.category]?.key ?? 'none'}`}>
                    <td data-label="Name" className="montd-cell-name">{a?.name ?? s.id} <span className="hub-id">#{s.id}</span></td>
                    <td data-label="Category"><CategoryBadge category={s.category} ultimate={!!s.ultimate} /></td>
                    <td data-label="Rarity"><span className="montd-inline-icon"><img src={img.rarity(s.rarity)} alt="" />{names?.subRarity[s.rarity] ?? s.rarity}</span></td>
                    <td data-label="Effect" className="montd-cell-wide">{a && <TalentText parts={fillText(a.text, a.talents)} />}{a && fxNames && <EffectList items={effectsOf(a.talents, a.fx, fxNames)} />}</td>
                    <td data-label="Made from">{s.recipe?.map(nameOf).join(' + ') ?? '—'}</td>
                    <td data-label="Where to get"><Link to={`/get/attachable/${s.id}`}>Sources</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
