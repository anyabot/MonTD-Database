// A stage's map drawn over its ground image: enemy routes, deploy points and the core.
import { useJson } from '@altterisk/game-hub/data';
import { img, loader, type StageMap } from './data';
import { artUrl } from './assets';
import { tx } from './i18n';

/** Deploy-point kinds: 1 melee, 2 ranged, 3 any unit; 4 is a warp node on a route, with no tile. */
const TILE_KIND: Record<number, string> = { 1: 'near', 2: 'far', 3: 'all' };
const TILE_LABEL: Record<string, string> = { near: tx('Melee tile', '近接マス'), far: tx('Ranged tile', '遠距離マス'), all: tx('Any-unit tile', '全ユニットマス') };
/** The game's tile sprite for a kind and element (0 = no element), and the sealed tile. */
const tileUrl = (key: string) => artUrl(`/img/map/${key}.webp`);

const ROUTE_COLOURS = 8;

/** Bounds of everything drawn: routes often start off the ground image. */
function bounds(map: StageMap): [number, number, number, number] {
  let [x0, y0, x1, y1] = [0, 0, map.w, map.h];
  const add = ([x, y]: [number, number]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  Object.values(map.routes).forEach((r) => r.forEach(add));
  map.points.forEach((p) => add([p[2], p[3]]));
  map.core.forEach(add);
  const pad = map.w * 0.03;
  return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2];
}

export function routeColour(route: number) {
  return `var(--montd-route-${(route - 1) % ROUTE_COLOURS})`;
}

export function StageMapView({ map, route, onRoute, elementName }: {
  map: StageMap;
  /** highlighted route, 0 for none */
  route: number;
  onRoute: (route: number) => void;
  elementName: (id: number) => string;
}) {
  const { data: tiles } = useJson<Record<string, [number, number]>>(loader, 'maptiles');
  const [vx, vy, vw, vh] = bounds(map);
  const u = map.w / 1280; // drawing unit: sizes follow the map's scale
  const k = map.scale ?? 1; // battle size rate: small maps draw tiles larger
  const ids = Object.keys(map.routes).map(Number).sort((a, b) => a - b);
  return (
    <figure className="montd-map">
      <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} role="img" aria-label={tx('Stage map: enemy routes, deploy points and the core', 'ステージマップ: 敵のルート、配置マス、拠点')}>
        <defs>
          <marker id="montd-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
          </marker>
        </defs>
        <rect x={vx} y={vy} width={vw} height={vh} className="montd-map__void" />
        {map.ground !== undefined
          ? <image href={img.ground(map.ground)} x={0} y={0} width={map.w} height={map.h} preserveAspectRatio="none" />
          : <rect x={0} y={0} width={map.w} height={map.h} className="montd-map__noground" />}
        {ids.map((id) => {
          const pts = map.routes[id];
          const dim = route !== 0 && route !== id;
          return (
            <g key={id} className={`montd-map__route${dim ? ' is-dim' : ''}${route === id ? ' is-on' : ''}`} style={{ color: routeColour(id) }}
              onClick={() => onRoute(route === id ? 0 : id)}>
              <polyline points={pts.map((p) => p.join(',')).join(' ')} strokeWidth={(route === id ? 14 : 8) * u} markerEnd="url(#montd-arrow)" />
              {pts.length > 0 && (
                <g transform={`translate(${pts[0][0]},${pts[0][1]})`}>
                  <circle r={26 * u} />
                  <text fontSize={28 * u} dy="0.35em">{id}</text>
                </g>
              )}
            </g>
          );
        })}
        {map.points.map(([id, type, x, y, attrs, flags]) => {
          const kind = TILE_KIND[type];
          if (!kind) return null;
          const el = attrs.find((a) => a > 0) ?? 0;
          const key = `${kind}_${el}`;
          const [tw, th] = (tiles?.[key] ?? [80, 46]).map((v) => v * k);
          const title = [`${TILE_LABEL[kind]} ${id}`, ...attrs.filter((a) => a > 0).map((a) => `${elementName(a)} tile`),
            flags & 1 ? 'sealed' : '', flags & 2 ? 'hidden' : '', flags & 4 ? 'treasure' : ''].filter(Boolean).join(' · ');
          const [sw, sh] = (tiles?.sealed ?? [100, 100]).map((v) => v * k);
          return (
            <g key={id} transform={`translate(${x},${y})`} className={`montd-map__point${flags & 2 ? ' is-hidden' : ''}`}>
              <title>{title}</title>
              <image href={tileUrl(key)} x={-tw / 2} y={-th / 2} width={tw} height={th} />
              {flags & 1 ? <image href={tileUrl('sealed')} x={-sw / 4} y={-sh / 2} width={sw / 2} height={sh / 2} /> : null}
              {flags & 4 ? <text className="montd-map__treasure" fontSize={36 * u} y={-th / 2} dy="0.35em">★</text> : null}
            </g>
          );
        })}
        {map.core.map(([x, y], i) => (
          <g key={i} transform={`translate(${x},${y})`} className="montd-map__core">
            <title>{tx('Core: protect it from enemies that reach it', '拠点: 敵の到達から守る')}</title>
            <path d={`M0,${-40 * u} L${40 * u},0 L0,${40 * u} L${-40 * u},0 z`} strokeWidth={5 * u} />
          </g>
        ))}
      </svg>
      <figcaption className="montd-map__legend">
        {Object.entries(TILE_LABEL).map(([k, label]) => (
          <span key={k}><img src={tileUrl(`${k}_0`)} alt="" className="montd-map__key" />{label}</span>
        ))}
        <span><img src={tileUrl('near_2')} alt="" className="montd-map__key" />{tx('Element tile (its colour)', '属性マス（色で表示）')}</span>
        <span><img src={tileUrl('sealed')} alt="" className="montd-map__key montd-map__key--seal" />{tx('Sealed', '封印')}</span>
        <span><span className="montd-map__core-key" aria-hidden="true" /> Core · ★ treasure</span>
        <span>{tx('Numbered lines: enemy routes (tap to highlight)', '番号付きの線: 敵のルート（タップで強調）')}</span>
      </figcaption>
    </figure>
  );
}
