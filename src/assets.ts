// Where art is served from. In dev the files come from the local art/ folder (vite.config.ts serves it at /img,
// /spine and /voice). The published site loads them from public GitHub repos through jsDelivr:
//   VITE_IMG_CDN            per-character art (character images, battle sprites, story poses, voices), split over
//                           several bucket repos by character id; "{b}" is replaced with the bucket number
//                           (counted from 1), e.g. https://raw.githubusercontent.com/<owner>/MonTD-assets-{b}/{ref}
//   VITE_IMG_BUCKET_BOUNDS  each bucket's highest id, ascending; ids past the last go to the last+1 bucket
//   VITE_IMG_REFS           the commit each bucket repo is served at, in bucket order ("{ref}" in VITE_IMG_CDN), so
//                           every URL stays fixed (jsDelivr is not used: it refuses repos over 50 MB).
//   VITE_ASSETS_CDN         everything else (icons, banners, gallery, map grounds), one repo,
//                           e.g. https://raw.githubusercontent.com/<owner>/MonTD-assets/<commit>
import { bucketFor, parseBounds, trimSlash } from '@altterisk/game-hub/data';

const IMG_CDN = trimSlash(import.meta.env.VITE_IMG_CDN as string | undefined);
const ASSETS_CDN = trimSlash(import.meta.env.VITE_ASSETS_CDN as string | undefined);
const BOUNDS = parseBounds(import.meta.env.VITE_IMG_BUCKET_BOUNDS as string | undefined);
const REFS = ((import.meta.env.VITE_IMG_REFS as string | undefined) ?? '').split(',').map((x) => x.trim());

/** The character id a file is filed under, for files kept in the per-character buckets. */
export function artId(path: string): number | null {
  const m = /^\/?(?:img\/char\/|spine\/(?:ch|pose)_|voice\/)(\d+)/.exec(path);
  return m ? Number(m[1]) : null;
}

/** "/img/char/10001_0.webp" -> the URL it is served at. */
export function artUrl(path: string): string {
  const rel = path.replace(/^\//, '');
  if (import.meta.env.DEV) return `/${rel}`;
  const id = artId(rel);
  if (id !== null && IMG_CDN) {
    const b = bucketFor(id, BOUNDS);
    return `${IMG_CDN.replace('{b}', String(b + 1)).replace('{ref}', REFS[b] || 'main')}/${rel}`;
  }
  if (ASSETS_CDN) return `${ASSETS_CDN}/${rel}`;
  return `/${rel}`;
}
