// A story replayed as the game shows it, on game-hub's scene player parts: this file only draws the picture
// layers (the background and the characters on stage) from the story's lines.
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  SceneControls, SceneFrame, SceneTextBox, sceneTextSetting, useSceneStepper, useSceneTheater, type SceneLine,
} from '@altterisk/game-hub';
import { img, storyBg, type StoryArt, type StoryCast, type StoryLine } from './data';
import { tx } from './i18n';

/** Saved text mode: every line in the page (true) or only the current one. */
const ALL_LINES = sceneTextSetting('montd.scene.allLines');

/** The game's screen: positions in the story files are pixels of a 1920x1080 stage from its centre, y up. */
const W = 1920;
const H = 1080;
const cqw = (px: number) => `${(px / W) * 100}cqw`;

interface Frame { bg: string; cast: StoryCast[]; line: SceneLine | null }

/** One frame per text line, each with the background and the cast standing at that point. */
function frames(lines: StoryLine[], linkName: (name: string) => ReactNode): Frame[] {
  const out: Frame[] = [];
  let bg = '';
  let cast: StoryCast[] = [];
  for (const l of lines) {
    if (l[0] === 'bg') bg = l[1];
    else if (l[0] === 'ch') cast = l[1];
    else if (l[0] === 'n') out.push({ bg, cast, line: { text: l[1] } });
    else if (l[0] === 'say') out.push({ bg, cast, line: { name: linkName(l[1]), text: l[2] } });
    else if (l[0] === 'sel') out.push({ bg, cast, line: { text: l[1].map((o) => `▸ ${o}`).join('\n') } });
  }
  return out;
}

// Pictures of the next few frames, fetched ahead so a line change paints at once.
const kept = new Map<string, HTMLImageElement>();
function warm(src: string) {
  if (kept.has(src)) return;
  const im = new Image();
  im.decoding = 'async';
  im.src = src;
  kept.set(src, im);
}

export function StoryScene({ lines, art, title, lang, linkName, onEnd }: {
  lines: StoryLine[];
  art: StoryArt[] | undefined;
  title: string;
  lang: string;
  linkName: (name: string) => ReactNode;
  onEnd?: () => void;
}) {
  const boxes = useMemo(() => new Map((art ?? []).map((a) => [a.base, a.box])), [art]);
  const list = useMemo(() => frames(lines, linkName), [lines, linkName]);
  const sceneLines = useMemo(() => list.map((f) => f.line), [list]);
  const stepper = useSceneStepper({
    count: list.length, onEnd,
    autoDelay: (at) => 1600 + 60 * String(list[at]?.line?.text ?? '').length,
  });
  const [allLines, setAllLines] = ALL_LINES.use();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [theater, toggleTheater] = useSceneTheater(wrapRef);

  useEffect(() => {
    for (const f of list.slice(stepper.at, stepper.at + 4)) {
      if (f.bg) warm(storyBg(f.bg));
      for (const c of f.cast) warm(img.pose(c[0]));
    }
  }, [list, stepper.at]);
  useEffect(() => () => kept.clear(), []);

  const cur = list[stepper.at];
  if (!cur) return null;
  return (
    <div ref={wrapRef} className={`montd-scene${theater ? ' montd-scene--theater' : ''}`}>
      <SceneFrame aspect="16 / 9" onAdvance={stepper.next} label={tx('Next line', '次へ')} className="montd-scene__frame">
        {cur.bg && <img className="montd-scene__bg" src={storyBg(cur.bg)} alt="" />}
        {cur.cast.map(([pose, x, y, scale]) => {
          const b = boxes.get(pose);
          if (!b) return null;
          return (
            <img key={pose} className="montd-scene__chara" src={img.pose(pose)} alt="" style={{
              left: cqw(W / 2 + x + b[0] * scale), top: cqw(H / 2 - y + b[1] * scale),
              width: cqw(b[2] * scale), height: cqw(b[3] * scale),
            }} />
          );
        })}
        <SceneTextBox lines={sceneLines} at={stepper.at} allLines={allLines} lang={lang} className="montd-scene__text" />
        <div className="montd-scene__title" translate="no">{title}</div>
      </SceneFrame>
      <SceneControls stepper={stepper} count={list.length} slider allLines={allLines} onAllLines={setAllLines}
        theater={theater} onTheater={toggleTheater} className="montd-scene__bar"
        labels={{
          back: tx('Back', '戻る'), next: tx('Next', '次へ'), auto: tx('Auto', 'オート'),
          textAll: tx('All lines', '全行'), textOne: tx('One line', '1行'),
          textTitle: tx('Text mode: all lines in the page (for page translators) or only the current one', 'テキスト表示：全行をページに置く（翻訳用）か、現在の行のみ'),
          theater: tx('Theater', 'シアター'), exitTheater: tx('Exit theater', 'シアター終了'),
          close: tx('Close', '閉じる'), position: tx('Line', '行'),
        }} />
    </div>
  );
}
