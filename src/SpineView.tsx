// The animation player of the Viewer, character and beast pages, built from the hub's canvas viewer parts (DESIGN.md "Canvas viewers").
// The build converts the game's Spine 3.8 skeletons to 4.2 JSON with premultiplied atlases, so the hub's
// spine-pixi-v8 path reads them directly.
import { artUrl } from './assets';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Center, Spinner, Text, Wrap, WrapItem } from '@altterisk/game-hub/ui';
import {
  ANIM_EXT, ANIM_FPS, ANIM_MAX_DIM, RECORD_MAX_DIM, STILL_FORMATS, VIDEO_FORMATS, encodeAnimation, stillBlob, useCanvasCapture,
  type AnimFormat, type StillCrop, type StillFormat, type VideoFormat, type VideoLength,
} from '@altterisk/game-hub/capture';
import { saveBlob } from '@altterisk/game-hub/persist';
import {
  attachPanZoom, attachmentScales, createPixiApp, guardClippingSlot, loadSkeletonData, percentileScale, renderRegion, tightCrop,
  type PixiAppHandle,
} from '@altterisk/game-hub/spine';
import type { ArchiveFiles } from '@altterisk/game-hub/archive';
import {
  ActionButton, ControlRow, ControlSection, LayerPanel, OverlaySelect, ToggleRow, ViewerShell, type LayerItem, type SelectOption,
} from '@altterisk/game-hub/viewer';
import { JA, tx } from './i18n';

export interface SpineEntry {
  /** "ch_10006.json": served at /spine/ch_10006/ch_10006.json with ch_10006.atlas and its pages. */
  file: string;
  label: string;
}

const MAX_EXPORT_DIM = 16384;
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
const SPEED_OPTIONS: SelectOption[] = SPEEDS.map((s) => ({ value: String(s), label: `${s}x` }));
const BACKDROPS: SelectOption[] = [
  { value: 'stage', label: tx('Stage', 'ステージ') }, { value: 'checker', label: tx('Checker', '市松模様') }, { value: 'none', label: tx('None', 'なし') },
];
const BACKDROP_CLASS: Record<string, string> = { stage: 'montd-stage', checker: 'montd-checker', none: '' };
const CAPTURE_LABELS = {
  unsupported: tx('Recording is not supported in this browser', 'このブラウザは録画に対応していません'), withAudio: tx('with audio', '音声あり'), visualOnly: tx('visual only', '映像のみ'),
};
/** The layer panel in Japanese (the hub's English otherwise). */
const LAYER_LABELS = JA ? {
  title: 'レイヤー', hidden: (n: number) => `${n}件非表示`, reset: 'リセット', showAll: 'すべて表示', close: '閉じる', filter: 'レイヤーを絞り込み',
  noMatch: '該当なし', count: (n: number) => `${n}件`, showGroup: 'グループを表示', hideGroup: 'グループを隠す',
  showGroupAria: (g: string) => `${g}を表示`, hideGroupAria: (g: string) => `${g}を隠す`,
  showSlot: (s: string) => `${s}を表示`, hideSlot: (s: string) => `${s}を隠す`,
} : undefined;

type Controls = {
  nativeScale: () => number;
  fit: () => void;
  exportStill: (format: StillFormat, crop: StillCrop) => Promise<void>;
  exportAnim: (format: AnimFormat, progress: (done: number, total: number) => void) => Promise<void>;
};

const fileCache = new Map<string, Promise<ArchiveFiles>>();

async function fetchBlob(url: string): Promise<Blob> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.blob();
}

/** The skeleton, its atlas and the atlas's pages, as the hub's loaders want them. */
function loadFiles(file: string): Promise<ArchiveFiles> {
  let pending = fileCache.get(file);
  if (!pending) {
    const base = file.replace(/\.\w+$/, '');
    const dir = artUrl(`/spine/${base}/`);
    pending = (async () => {
      const atlas = await fetchBlob(`${dir}${base}.atlas`);
      const pages = (await atlas.text()).split(/\r?\n/).map((l) => l.trim()).filter((l) => /\.(png|webp)$/i.test(l));
      const entries = await Promise.all([file, ...pages].map(async (name) => [name, await fetchBlob(dir + name)] as const));
      return new Map<string, Blob>([[`${base}.atlas`, atlas], ...entries]);
    })();
    pending.catch(() => fileCache.delete(file));
    fileCache.set(file, pending);
  }
  return pending;
}

/** Battle sprites idle on "wait"; story poses start on their first expression. */
export function defaultAnimation(names: string[]): string {
  return names.find((n) => /^wait$/i.test(n)) ?? names.find((n) => /^idle/i.test(n)) ?? names[0] ?? '';
}

export function SpineView({ entries, height = '64vh', start, onPick }: {
  entries: readonly SpineEntry[]; height?: string;
  /** the model and animation to open with (a shared link); ones that do not exist fall back to the defaults */
  start?: { file?: string; animation?: string };
  /** called when the reader picks a model or an animation */
  onPick?: (file: string, animation: string) => void;
}) {
  const options: SelectOption[] = useMemo(() => entries.map((e) => ({ value: e.file, label: e.label })), [entries]);
  const [file, setFile] = useState(start?.file ?? entries[0]?.file ?? '');
  const current = entries.some((e) => e.file === file) ? file : entries[0]?.file ?? '';
  const stemBase = current.replace(/\.\w+$/, '');

  const hostRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<any>(null);
  const spineRef = useRef<any>(null);
  const ctrlRef = useRef<Controls | null>(null);
  const [animations, setAnimations] = useState<string[]>([]);
  const [skins, setSkins] = useState<string[]>([]);
  const [skin, setSkin] = useState('');
  const [animation, setAnimation] = useState(start?.animation ?? '');
  const [loop, setLoop] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [theater, setTheater] = useState(false);
  const [backdrop, setBackdrop] = useState('stage');
  const [layersOpen, setLayersOpen] = useState(false);
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;
  const play = useRef({ playing, speed });
  play.current = { playing, speed };
  const stemRef = useRef('');
  stemRef.current = `${stemBase}_${animation || 'clip'}`;

  const capture = useCanvasCapture({
    app: () => appRef.current,
    resolution: () => {
      const app = appRef.current;
      const host = hostRef.current;
      if (!app || !host) return 1;
      const cap = RECORD_MAX_DIM / Math.max(host.clientWidth, host.clientHeight, 1);
      return Math.max(app.renderer.resolution, Math.min(Math.max(2, ctrlRef.current?.nativeScale() ?? 2), cap));
    },
    fileStem: () => stemRef.current,
    videoName: () => stemRef.current,
    opaque: backdrop !== 'none',
    loop: async (format, progress) => { await ctrlRef.current?.exportAnim(format, progress); },
    labels: CAPTURE_LABELS,
  });
  const captureRef = useRef(capture);
  captureRef.current = capture;

  useEffect(() => {
    if (!current) return undefined;
    let destroyed = false;
    let pixi: PixiAppHandle | null = null;
    let detach: (() => void) | null = null;
    const surface = hostRef.current;
    setReady(false);
    setError(null);
    setHidden(new Set());
    spineRef.current = null;

    (async () => {
      const [PIXI, runtime] = await Promise.all([import('pixi.js'), import('@esotericsoftware/spine-pixi-v8') as Promise<any>]);
      const files = await loadFiles(current);
      const base = current.replace(/\.\w+$/, '');
      const data = await loadSkeletonData({ PIXI, spine: runtime, name: `montd:${base}`, files, atlas: `${base}.atlas`, skeleton: current });
      if (destroyed) return;
      pixi = await createPixiApp({ PIXI, host: surface!, cancelled: () => destroyed, fixBlend: true });
      if (!pixi) return;
      const app = pixi.app;
      appRef.current = app;
      const root = new PIXI.Container();
      root.visible = false;
      app.stage.addChild(root);
      const sp = new runtime.Spine({ skeletonData: data, autoUpdate: false, darkTint: false });
      guardClippingSlot(sp);
      sp.afterUpdateWorldTransforms = () => {
        for (const name of hiddenRef.current) {
          const slot = sp.skeleton.findSlot(name);
          if (slot) slot.color.a = 0;
        }
      };
      root.addChild(sp);
      spineRef.current = sp;
      app.ticker.add((ticker: any) => {
        const { playing: on, speed: rate } = play.current;
        sp.update(on ? (ticker.deltaMS / 1000) * rate : 0);
      });
      const fit = () => {
        root.visible = true;
        root.scale.set(1);
        root.position.set(0, 0);
        const b = root.getBounds();
        if (!(b.width > 0 && b.height > 0)) return;
        const k = Math.min(app.screen.width / b.width, app.screen.height / b.height) * 0.9;
        root.scale.set(k);
        root.position.set(app.screen.width / 2 - (b.x + b.width / 2) * k, app.screen.height / 2 - (b.y + b.height / 2) * k);
      };
      detach = attachPanZoom(app.canvas, root);
      const nativeScale = () => {
        const p = percentileScale(attachmentScales(sp, runtime), 0.1);
        const scale = p && p > 0 ? 1 / (p * root.scale.x) : 1;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
      };
      const render = (region: { x: number; y: number; width: number; height: number }, scale: number, width: number, height: number) =>
        renderRegion({ PIXI, app, region, scale, width, height });
      const exportStill = async (format: StillFormat, crop: StillCrop) => {
        if (crop === 'view') {
          const { width, height: h } = app.screen;
          const scale = Math.min(nativeScale(), RECORD_MAX_DIM / Math.max(width, h, 1));
          saveBlob(await stillBlob(render({ x: 0, y: 0, width, height: h }, scale, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(h * scale))), format), `${stemRef.current}_view.${format}`);
          return;
        }
        const b = app.stage.getBounds();
        if (!(b.width > 0 && b.height > 0)) return;
        const scale = Math.min(nativeScale(), MAX_EXPORT_DIM / Math.max(b.width, b.height));
        const canvas = tightCrop(render(b, scale, Math.max(1, Math.ceil(b.width * scale)), Math.max(1, Math.ceil(b.height * scale))));
        if (canvas) saveBlob(await stillBlob(canvas, format), `${stemRef.current}.${format}`);
      };
      const exportAnim = async (format: AnimFormat, progress: (done: number, total: number) => void) => {
        const entry = sp.state.getCurrent(0);
        if (!entry?.animation) return;
        // setAnimation recycles the old track entry (its animation becomes null), so keep the name and length
        const { name, duration } = entry.animation;
        const fps = ANIM_FPS[format];
        const step = (i: number) => {
          if (i === 0) {
            sp.skeleton.setToSetupPose();
            sp.state.setAnimation(0, name, true);
            sp.update(0);
          } else sp.update(1 / fps);
        };
        app.ticker.stop();
        try {
          const count = Math.max(1, Math.round(duration * fps));
          let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
          let native = 1;
          for (let i = 0; i < count; i += 1) {
            step(i);
            if (i === 0) native = nativeScale();
            const b = app.stage.getBounds();
            if (!(b.width > 0 && b.height > 0)) continue;
            minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
            maxX = Math.max(maxX, b.x + b.width); maxY = Math.max(maxY, b.y + b.height);
          }
          if (!(maxX > minX && maxY > minY)) return;
          const region = { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
          const scale = Math.min(native, ANIM_MAX_DIM[format] / Math.max(region.width, region.height));
          const width = Math.max(1, Math.round(region.width * scale));
          const h = Math.max(1, Math.round(region.height * scale));
          const blob = await encodeAnimation({
            format, count, width, height: h, progress, cancelled: () => destroyed,
            frame: (i) => { step(i); return render(region, scale, width, h); },
          });
          if (blob) saveBlob(blob, `${stemRef.current}.${ANIM_EXT[format]}`);
        } finally {
          if (!destroyed) app.ticker.start();
        }
      };
      ctrlRef.current = { nativeScale, fit, exportStill, exportAnim };
      const names: string[] = sp.skeleton.data.animations.map((a: any) => a.name);
      const skinNames: string[] = sp.skeleton.data.skins.map((s: any) => s.name);
      setLayers(sp.skeleton.slots.map((slot: any) => ({
        slot: slot.data.name, attachment: slot.getAttachment()?.name ?? slot.data.name, group: slot.bone?.data?.name ?? 'root',
      })));
      setAnimations(names);
      setSkins(skinNames);
      setSkin((cur) => (skinNames.includes(cur) ? cur : skinNames[0] ?? ''));
      setAnimation((cur) => (names.includes(cur) ? cur : defaultAnimation(names)));
      setReady(true);
    })().catch((reason) => {
      if (!destroyed) setError(String(reason?.message ?? reason));
    });

    return () => {
      destroyed = true;
      ctrlRef.current = null;
      captureRef.current.cancel();
      detach?.();
      appRef.current = null;
      spineRef.current = null;
      pixi?.dispose();
      surface?.replaceChildren();
    };
  }, [current]);

  useEffect(() => {
    const sp = spineRef.current;
    if (!ready || !sp) return;
    sp.state.clearTracks();
    if (skin && sp.skeleton.data.findSkin(skin)) sp.skeleton.setSkinByName(skin);
    sp.skeleton.setSlotsToSetupPose();
    sp.skeleton.setToSetupPose();
    const names: string[] = sp.skeleton.data.animations.map((a: any) => a.name);
    const name = names.includes(animation) ? animation : defaultAnimation(names);
    if (name) sp.state.setAnimation(0, name, loop);
    sp.update(0);
    ctrlRef.current?.fit();
  }, [ready, animation, loop, run, skin]);

  const setLayer = (slots: string[], hide: boolean) => {
    const next = new Set(hidden);
    const sp = spineRef.current;
    for (const name of slots) {
      if (hide) next.add(name);
      else {
        next.delete(name);
        const slot = sp?.skeleton.findSlot(name);
        if (slot) slot.color.setFromColor(slot.data.color);
      }
    }
    setHidden(next);
  };

  const { recording, exporting } = capture;

  return (
    <ViewerShell height={height} theater={theater} onTheaterChange={setTheater} labels={{ exitTheater: tx('Exit theatre', 'シアターを終了') }}
      stage={<>
        <Box position="absolute" inset={0} className={BACKDROP_CLASS[backdrop]} />
        <Box ref={hostRef} position="absolute" inset={0} className="hub-canvas-host" opacity={ready ? 1 : 0} />
        {!ready && !error && (
          <Center position="absolute" inset={0} color="gray.500" pointerEvents="none" flexDirection="column" gap={2}>
            <Spinner /><Text fontSize="sm">{tx('Loading', '読み込み中')}</Text>
          </Center>
        )}
        {error && <Center position="absolute" inset={0} px={4}><Text fontSize="sm" color="red.300">{error}</Text></Center>}
      </>}
      panel={<>
        <ControlSection title={tx('Model', 'モデル')}>
          {options.length > 1 && (
            <ControlRow label={tx('Model', 'モデル')}>
              <OverlaySelect icon="body" value={current} options={options} minW="0" label={tx('Model', 'モデル')} onChange={(v) => { setFile(v); onPick?.(v, animation); }} />
            </ControlRow>
          )}
          {skins.length > 1 && (
            <ControlRow label={tx('Skin', 'スキン')}>
              <OverlaySelect icon="layers" value={skin} options={skins.map((s) => ({ value: s, label: s }))} minW="0" label={tx('Skin', 'スキン')} onChange={setSkin} />
            </ControlRow>
          )}
          <Text fontSize="xs" color="gray.500" fontFamily="mono">{tx(`${animations.length} anims · ${layers.length} slots · Spine 3.8`, `アニメ${animations.length} · スロット${layers.length} · Spine 3.8`)}</Text>
        </ControlSection>
        <ControlSection title={tx('Playback', '再生')}>
          <ControlRow label={tx('Animation', 'アニメーション')}>
            <OverlaySelect icon="body" value={animation} minW="0" label={tx('Animation', 'アニメーション')}
              options={animations.map((a) => ({ value: a, label: a }))} onChange={(v) => { setAnimation(v); onPick?.(current, v); }} />
          </ControlRow>
          <ControlRow label={tx('Speed', '速度')}>
            <OverlaySelect icon="speed" value={String(speed)} options={SPEED_OPTIONS} minW="0" label={tx('Playback speed', '再生速度')}
              onChange={(v) => setSpeed(Number(v))} />
          </ControlRow>
          <ToggleRow label={tx('Loop', 'ループ')} value={loop} onChange={setLoop} />
          <Wrap spacing={1} pt={1}>
            <WrapItem><ActionButton icon={playing ? 'pause' : 'play'} label={playing ? tx('Pause', '一時停止') : tx('Play', '再生')} onClick={() => setPlaying(!playing)} /></WrapItem>
            <WrapItem><ActionButton icon="reload" label={tx('Restart', '最初から')} onClick={() => setRun((v) => v + 1)} /></WrapItem>
          </Wrap>
        </ControlSection>
        <ControlSection title={tx('Export', '書き出し')}>
          <Wrap spacing={1}>
            <WrapItem>
              <OverlaySelect icon="record" value={capture.videoFormat} options={VIDEO_FORMATS} minW="0" label={tx('Video format', '動画形式')}
                onChange={(v) => { if (!recording && !exporting) capture.setVideoFormat(v as VideoFormat); }} />
            </WrapItem>
            {capture.videoFormat !== 'webm' && (
              <WrapItem>
                <OverlaySelect icon="reload" value={capture.videoLength} minW="0" label={tx('Video length', '長さ')}
                  options={[{ value: 'record', label: tx('Manual', '手動') }, { value: 'loop', label: tx('One loop', '1ループ') }]}
                  onChange={(v) => { if (!recording && !exporting) capture.setVideoLength(v as VideoLength); }} />
              </WrapItem>
            )}
            <WrapItem>
              <ActionButton icon="record" label={recording ? tx('Stop', '停止') : tx('Record', '録画')} onClick={capture.record}
                disabled={!ready || exporting} busy={exporting && !recording} active={recording} />
            </WrapItem>
          </Wrap>
          <Wrap spacing={1} pt={1}>
            <WrapItem>
              <OverlaySelect icon="save" value={capture.stillFormat} options={STILL_FORMATS} minW="0" label={tx('Image format', '画像形式')}
                onChange={(v) => capture.setStillFormat(v as StillFormat)} />
            </WrapItem>
            <WrapItem>
              <OverlaySelect icon="aspect" value={capture.stillCrop} minW="0" label={tx('Image crop', '切り抜き')}
                options={[{ value: 'bounds', label: tx('Figure', 'キャラのみ') }, { value: 'view', label: tx('View', '表示範囲') }]}
                onChange={(v) => capture.setStillCrop(v as StillCrop)} />
            </WrapItem>
            <WrapItem>
              <ActionButton icon="save" label={tx('Save', '保存')} disabled={!ready || recording || exporting}
                onClick={() => { void capture.run(async () => { await ctrlRef.current?.exportStill(capture.stillFormat, capture.stillCrop); }); }} />
            </WrapItem>
          </Wrap>
          {capture.status && <Text fontSize="xs" color="gray.500">{capture.status}</Text>}
          <Text fontSize="xs" color="gray.500">{tx('Stills save at the art\'s native resolution.', '静止画は元の解像度で保存します。')}</Text>
        </ControlSection>
        <ControlSection title={tx('View', '表示')}>
          <ControlRow label={tx('Backdrop', '背景')}>
            <OverlaySelect icon="bg" value={backdrop} options={BACKDROPS} minW="0" label={tx('Backdrop', '背景')} onChange={setBackdrop} />
          </ControlRow>
          <Wrap spacing={1}>
            <WrapItem><ActionButton icon="aspect" label={tx('Fit', '全体表示')} disabled={!ready} onClick={() => ctrlRef.current?.fit()} /></WrapItem>
          </Wrap>
          <ToggleRow label={tx('Theatre', 'シアター')} value={theater} onChange={setTheater} />
          <ToggleRow label={tx('Layers', 'レイヤー')} value={layersOpen} onChange={setLayersOpen} />
          {layersOpen && (
            <LayerPanel items={layers} hidden={hidden} onSet={setLayer} onReset={() => setLayer([...hidden], false)} onClose={() => setLayersOpen(false)} labels={LAYER_LABELS} />
          )}
        </ControlSection>
      </>} />
  );
}
