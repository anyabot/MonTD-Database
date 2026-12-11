import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { languageInitScript, settingsInitScript } from '@altterisk/game-hub';
import { LANG_CONFIG } from './src/i18n';

// before the first paint: motion, internal ids and high contrast from Settings
const settingsInit = () => ({
  name: 'settings-init',
  transformIndexHtml: () => [
    { tag: 'script', children: languageInitScript(LANG_CONFIG), injectTo: 'head' as const },
    { tag: 'script', children: settingsInitScript, injectTo: 'head' as const },
  ],
});

// Art (several GB) stays out of public/ so builds never ship it: in dev, art/ is served at /img, /spine and /voice;
// the published site loads it from the asset repos (src/assets.ts).
const ART = path.resolve(__dirname, 'art');
const TYPES: Record<string, string> = {
  '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.atlas': 'text/plain', '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};
const serveArt = () => ({
  name: 'serve-art',
  configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: string) => void; end: (b: Buffer) => void }, next: () => void) => void) => void } }) {
    server.middlewares.use((req, res, next) => {
      const url = decodeURIComponent((req.url ?? '').split('?')[0]);
      if (!/^\/(img|spine|voice)\//.test(url)) return next();
      const file = path.join(ART, url);
      if (!file.startsWith(ART)) return next();
      fs.readFile(file, (err, buf) => {
        if (err) return next();
        res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream');
        res.end(buf);
      });
    });
  },
});

export default defineConfig({
  plugins: [react(), settingsInit(), serveArt()],
  base: '/',
  define: { __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
});
