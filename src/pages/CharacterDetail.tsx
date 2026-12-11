import { useEffect, useMemo, useState } from 'react';
import { createPlayer } from '@altterisk/game-hub/audio';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Breadcrumbs, EmptyState, VoiceLineList, useVolume, InfoBox, LoadState, MetaChip, MetaChips, PageHeader, Panel, TabPanel, UnitNeighbors, UrlTabs, routerLinks,
} from '@altterisk/game-hub';
import { sentence } from '@altterisk/game-hub/meta';
import { displayName, img, rarityName, jobIcon, seriesOf, useCharacters, useNames, useStoryIndex, useTalents } from '../data';
import { episodeTitle } from './Story';
import { AbilityList, ClassAbilities, ClassChain, HowToGet, SkillCard, SkillPanel, StatCalculator, UniqueWeapon, chainOf } from '../unitParts';
import { SpineView, type SpineEntry } from '../SpineView';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { CHAR_LIST_KEY } from './Characters';
import { HUB, JA, X_COSTUME, both, tx } from '../i18n';

const renderLink = routerLinks(Link, 'to');

/** "pose_10374_0.skel" -> "Pose 1" (the game numbers poses from 0). */
const poseLabel = (file: string) => `${tx('Pose', 'ポーズ')} ${Number(/_(\d+)\.\w+$/.exec(file)?.[1] ?? 0) + 1}`;

export default function CharacterDetail() {
  const { id } = useParams();
  const { data, loading, error } = useCharacters();
  const { data: names } = useNames();
  const { data: talents } = useTalents();
  const c = data?.find((x) => String(x.id) === id);
  const name = c ? displayName(c) : tx('Character', 'キャラクター');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  /** the class picked in the stat calculator; the overview's class ability follows it */
  const [pick, setPick] = useState<{ id: string; job: number } | null>(null);
  const { data: storyIndex } = useStoryIndex();
  const stories = useMemo(() => (storyIndex ?? []).filter((e) => e.kind === 'unit' && c?.card && e.card === c.card)
    .sort((a, b) => (a.side ?? 0) - (b.side ?? 0) || a.order - b.order), [storyIndex, c]);
  const tabs = [
    { id: 'overview', label: tx('Overview', '概要') }, { id: 'skills', label: tx('Skills', 'スキル') }, { id: 'growth', label: tx('Growth', '育成') },
    { id: 'art', label: tx('Art & voice', 'アート・ボイス') }, { id: 'story', label: tx('Story', 'ストーリー'), count: stories.length, hidden: !stories.length },
    { id: 'get', label: tx('How to get', '入手方法') },
  ];
  const tab = tabs.some((t) => t.id === params.get('tab') && !t.hidden) ? params.get('tab')! : 'overview';
  const setTab = (id: string) => { const n = new URLSearchParams(params); if (id === 'overview') n.delete('tab'); else n.set('tab', id); setParams(n, { replace: true }); };
  const elementName = c?.element != null ? names?.element[c.element] : undefined;
  const className = c?.class != null ? names?.class[c.class]?.name : undefined;
  usePageMeta(!data ? null : !c ? NOT_FOUND_META : {
    title: c.outfit ? `${name} (${c.outfit})` : name,
    description: sentence(
      JA ? `${c.title ? `【${c.title}】` : ''}${name}${c.outfit ? `（${c.outfit}）` : ''}：モンスター娘TDのキャラクター`
        : `${name}${c.titleEn || c.title ? `, ${c.titleEn ?? c.title}` : ''}${c.outfit ? ` (${c.outfit})` : ''}, a Monster Musume TD character`,
      [rarityName(c.rarity, names), elementName, className, c.tribe].filter(Boolean).join(' · '),
      c.skills?.length && talents ? `${tx('Skills', 'スキル')}: ${c.skills.map((x) => talents.skills[x.id]?.name).filter(Boolean).join(', ')}` : '',
    ),
    image: img.char(c.id),
  });

  if (!data) return <LoadState loading={loading} error={error} labels={HUB.load} />;
  if (!c) {
    return (
      <>
        <h1 className="montd-visually-hidden">{tx('Character not found', 'キャラクターが見つかりません')}</h1>
        <EmptyState title={tx('Character not found', 'キャラクターが見つかりません')} hint={tx(`No character with ID ${id} in the data.`, `ID ${id} のキャラクターはデータにありません。`)}
          action={<Link className="hub-btn" to="/characters">{tx('All characters', 'キャラクター一覧')}</Link>} />
      </>
    );
  }
  const poses = c.poses ?? [];
  const spine: SpineEntry[] = [
    ...(c.battle ? [{ file: c.battle, label: tx('Battle sprite', 'バトルキャラ') }] : []),
    ...poses.map((p) => ({ file: p, label: `${tx('Story art', '立ち絵')} · ${poseLabel(p)}` })),
  ];
  const cls = c.class != null ? names?.class[c.class] : undefined;
  const chain = names ? chainOf(c, names) : [];
  const job = pick && pick.id === id ? pick.job : (chain[chain.length - 1] ?? c.class ?? 0);
  const jobInfo = names?.class[job];
  const charge = jobInfo?.classAction ? talents?.classActions[jobInfo.classAction] : undefined;
  const weapon = c.weapon != null ? names?.weapon[c.weapon] : undefined;
  const element = c.element != null ? names?.element[c.element] : undefined;
  const published = new Set(data.map((x) => x.id));

  return (
    <>
      <Breadcrumbs items={[{ label: tx('Characters', 'キャラクター'), href: '/characters' }, { label: name }]} renderLink={renderLink} />
      <UnitNeighbors listKey={CHAR_LIST_KEY} id={c.id} hrefFor={(n) => `/characters/${n}`} navigate={navigate} renderLink={renderLink}
        titleFor={(n) => { const x = data.find((y) => String(y.id) === n); return x ? displayName(x) : undefined; }} labels={HUB.neighbors} />
      <PageHeader
        art={<img src={img.char(c.id, 0, true)} alt="" />}
        title={c.titleEn || c.title ? `【${c.titleEn ?? c.title}】${name}` : name}
        subtitle={JA ? c.kana : c.name ? `${c.title ? `【${c.title}】` : ''}${c.name}` : undefined}
        id={<span className="hub-id">#{c.id}</span>}
        meta={(
          <MetaChips>
            {c.rarity && <MetaChip label={tx('Rarity', 'レアリティ')} value={rarityName(c.rarity, names)} icon={<img className="montd-chip-icon" src={img.rarity(c.rarity)} alt="" />} href={`/characters?rarity=${c.rarity}`} renderLink={renderLink} />}
            {element && c.element != null && (
              <MetaChip label={tx('Element', '属性')} value={names?.elementEn[c.element] ?? element} icon={<img className="montd-chip-icon" src={img.type(c.element)} alt="" />}
                href={`/characters?element=${c.element}`} renderLink={renderLink} />
            )}
            {cls && c.class != null && (
              <MetaChip label={tx('Class', 'クラス')} value={cls.en ?? cls.name} icon={<img className="montd-chip-icon" src={jobIcon(c.class, names)} alt="" />}
                href={`/characters?sub=${Math.floor(c.class / 10)}`} renderLink={renderLink} />
            )}
            {c.outfit && <MetaChip label={tx('Outfit', '衣装')} value={c.outfit} />}
            {c.xSkin && <span className="hub-badge" title={X_COSTUME.hint}>{X_COSTUME.label}</span>}
            {!c.card && <MetaChip label={tx('Series', 'シリーズ')} value={seriesOf(c.id)} href={`/characters?series=${seriesOf(c.id)}`} renderLink={renderLink} />}
            {c.released && <MetaChip label={tx('Released', '実装')} value={c.released} />}
          </MetaChips>
        )}
      />
      {c.base && (
        <p className="montd-note">
          {tx('This is an outfit. Stats, skills and abilities belong to the character: ', 'これは衣装です。ステータス・スキル・アビリティはキャラクター本体のページへ: ')}<Link to={`/characters/${c.base}`}>{name}</Link>{tx('.', '')}
        </p>
      )}
      <UrlTabs label={tx('Character sections', 'キャラクターの項目')} idBase="montd-char" active={tab} onChange={setTab} tabs={tabs} />
      <div className="montd-detail">
        <div className="montd-detail__main">
          {tab === 'overview' && (
            <TabPanel tab="overview" idBase="montd-char">
              <div className="montd-stack">
                {names && <StatCalculator c={c} names={names} job={job} onJob={(j) => setPick({ id: id ?? '', job: j })} />}
                {talents && !!c.abilities?.length && (
                  <Panel title={tx('Abilities', 'アビリティ')} note={chain.length > 1 ? tx('The class ability follows the class picked in the stat calculator.', 'クラスアビリティはステータス計算で選んだクラスに合わせて表示します。') : undefined}>
                    <AbilityList talents={talents} items={c.abilities.map((a) => ({
                      id: a.from === 'class' ? (jobInfo?.ability ?? a.id) : a.id,
                      tag: a.from === 'tribe' ? tx('Species', '種族') : `${tx('Class', 'クラス')} · ${jobInfo?.en ?? jobInfo?.name ?? ''}`,
                      note: a.from === 'tribe' && c.awakeBonus ? `${tx('With all five awakenings: ', '覚醒5つすべてで: ')}${c.awakeBonus}` : undefined,
                    }))} />
                    {charge && jobInfo?.classAction && <SkillCard id={jobInfo.classAction} skill={charge} slot={tx('Charge skill', 'チャージスキル')} talents={talents} />}
                  </Panel>
                )}
                {!!c.versions?.length && (
                  <Panel title={tx('Other versions', '別バージョン')}>
                    <ul className="montd-versions">
                      {c.versions.map((v) => {
                        const x = data.find((y) => y.id === v);
                        return (
                          <li key={v}>
                            <Link to={`/characters/${v}`} className="montd-inline-icon">
                              <img src={img.char(v, 0, true)} alt="" loading="lazy" />{x ? `${displayName(x)}${x.titleEn || x.title ? ` (${x.titleEn ?? x.title})` : ''}` : `#${v}`}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </Panel>
                )}
              </div>
            </TabPanel>
          )}
          {tab === 'skills' && talents && (
            <TabPanel tab="skills" idBase="montd-char">
              <div className="montd-stack">
                <SkillPanel c={c} talents={talents} />
                {names && <ClassAbilities c={c} names={names} talents={talents} />}
                {!!c.awakening?.length && (
                  <Panel title={tx('Awakening abilities', '覚醒アビリティ')} note={JA ? `覚醒枠は5つで、順に解放されます。${c.awakeBonus ? '5つすべてで種族アビリティも強化されます。' : ''}` : `Five awakening slots, unlocked in order${c.awakeBonus ? '; all five also upgrade the species ability' : ''}.`}>
                    <AbilityList talents={talents} items={c.awakening.map((id) => ({ id }))} />
                  </Panel>
                )}
              </div>
            </TabPanel>
          )}
          {tab === 'growth' && names && (
            <TabPanel tab="growth" idBase="montd-char">
              <div className="montd-stack">
                {talents && <UniqueWeapon c={c} names={names} talents={talents} />}
                <ClassChain c={c} names={names} />
              </div>
            </TabPanel>
          )}
          {tab === 'art' && (
            <TabPanel tab="art" idBase="montd-char">
              <div className="montd-stack">
                {spine.length > 0 && (
                  <Panel title={tx('Animation', 'アニメーション')}>
                    <SpineView entries={spine} />
                  </Panel>
                )}
                {!!c.outfits?.length && (
                  <Panel title={tx('Outfits', '衣装')}>
                    <ul className="montd-outfits">
                      {c.outfits.map((o) => (
                        <li key={o.skin} className="montd-outfits__item">
                          {published.has(o.resource)
                            ? <Link to={`/characters/${o.resource}`} aria-label={o.name}><img src={img.char(o.resource)} alt="" loading="lazy" /></Link>
                            : <span className="montd-outfits__none" aria-hidden="true" />}
                          <div>
                            <strong>{o.name}</strong>{o.x && <span className="montd-tag" title={X_COSTUME.hint}>{X_COSTUME.label}</span>}{o.resource === c.id && <span className="montd-tag">{tx('This page', 'このページ')}</span>}
                            {o.text && <p>{o.text}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                )}
                {!!c.voices?.length && <VoicePanel voices={c.voices} />}
                {!spine.length && !c.outfits?.length && !c.voices?.length && (
                  <EmptyState title={tx('No art yet', 'アートはまだありません')} hint={tx('Battle sprites, story art and voices appear once the game has downloaded them.', 'バトルキャラ・立ち絵・ボイスはゲームがダウンロードすると表示されます。')} />
                )}
              </div>
            </TabPanel>
          )}
          {tab === 'story' && (
            <TabPanel tab="story" idBase="montd-char">
              <Panel title={tx('Stories', 'ストーリー')} note={tx('The game\'s text, in Japanese. Adult scenes are left out.', 'ゲームのテキストです。成人向けシーンは除外しています。')}>
                <ul className="montd-story-eps">
                  {stories.map((e) => (
                    <li key={e.id}>
                      <Link className="hub-btn hub-btn--sm" to={`/story/${e.id}`}>{e.side ? tx('Side story: ', 'サイドストーリー: ') : ''}{episodeTitle(e)}</Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            </TabPanel>
          )}
          {tab === 'get' && (
            <TabPanel tab="get" idBase="montd-char">
              <HowToGet c={c} />
            </TabPanel>
          )}
        </div>
        <InfoBox
          className="montd-detail__side"
          rows={[
            ...(c.name ? [{ label: tx('Name', '名前'), value: c.kana ? `${c.name} (${c.kana})` : c.name }] : []),
            ...(c.rarity ? [{ label: tx('Rarity', 'レアリティ'), value: rarityName(c.rarity, names) }] : []),
            ...(element && c.element != null ? [{ label: tx('Element', '属性'), value: both(names?.elementEn[c.element] ?? element, element) }] : []),
            ...(cls ? [{ label: tx('Class', 'クラス'), value: cls.en ? `${cls.en} · ${cls.name}` : cls.name }] : []),
            ...(weapon ? [{
              label: tx('Weapon', '武器'),
              value: <span className="montd-inline-icon">{c.weapon != null && <img src={img.weaponType(weapon.icon || c.weapon)} alt="" />}{weapon.en ?? weapon.name}</span>,
            }] : []),
            ...(c.tribe ? [{ label: tx('Species', '種族'), value: c.tribeEn ? `${c.tribeEn} · ${c.tribe}` : c.tribe }] : []),
            ...(c.traits?.length ? [{ label: tx('Traits', '特性'), value: (c.traitsEn ?? c.traits).join(', ') }] : []),
            ...(c.released ? [{ label: tx('Released', '実装'), value: c.releasedVia ? `${c.released} · ${c.releasedVia}` : c.released }] : []),
            ...(c.cost != null ? [{ label: tx('Cost', 'コスト'), value: tx(`${c.cost} (card ${c.cardCost ?? 0} + class ${(c.cost ?? 0) - (c.cardCost ?? 0)})`, `${c.cost}（カード ${c.cardCost ?? 0} + クラス ${(c.cost ?? 0) - (c.cardCost ?? 0)}）`) }] : []),
            ...(cls ? [{ label: tx('Block', 'ブロック'), value: cls.block }] : []),
            ...((c.hits?.attack ?? 0) > 1 ? [{ label: tx('Hits per attack', '攻撃回数'), value: c.hits!.attack }] : []),
            ...(c.subSkillSlots ? [{ label: tx('Sub skill slots', 'サブスキル枠'), value: c.subSkillSlots }] : []),
          ]}
        />
      </div>
    </>
  );
}

/** The character's voice lines: one plays at a time, at the Voice volume from Settings. */
function VoicePanel({ voices }: { voices: string[] }) {
  const volume = useVolume('voice');
  const player = useMemo(() => createPlayer({ volume }), [volume]);
  const playing = player.useNowPlaying();
  useEffect(() => () => player.stop(), [player]);
  return (
    <Panel title={tx('Voice', 'ボイス')} note={tx(`${voices.length} lines. The volume follows Settings → Sound.`, `${voices.length}件。音量は 設定 → 音量 に従います。`)}>
      <VoiceLineList
        items={voices.map((v) => ({ id: v, tag: `${tx('Line', 'ボイス')} ${Number(v.split('_')[1])}` }))}
        playing={playing}
        onPlay={(id) => { void player.play(id, async () => img.voice(id)); }}
        onStop={player.stop}
      />
    </Panel>
  );
}
