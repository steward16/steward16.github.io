import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const DEFAULT_PUBLIC_SITE_URL =
  'https://ais-pre-vbtpgovsalux4pr6ysr6ye-230301970860.asia-northeast1.run.app';

function resolvePublicSiteUrl(): string {
  const candidates = [process.env.VITE_PUBLIC_SITE_URL, process.env.APP_URL];
  for (const candidate of candidates) {
    const clean = (candidate || '').trim().replace(/\/+$/, '');
    if (clean && (clean.startsWith('https://') || clean.startsWith('http://'))) {
      return clean;
    }
  }
  return DEFAULT_PUBLIC_SITE_URL;
}

export default defineConfig(() => {
  const basePath = (process.env.VITE_BASE_PATH || '/').trim() || '/';
  const publicSiteUrl = resolvePublicSiteUrl();

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'steward-public-metadata-url',
        transformIndexHtml(html: string): string {
          return html.replace(/__PUBLIC_SITE_URL__/g, publicSiteUrl);
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
