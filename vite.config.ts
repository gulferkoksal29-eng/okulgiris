import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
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
      // Bundles built CSS & JS into a self-contained single-file dist/index.html
      // and copies it to docs/index.html for zero-config GitHub Pages / static HTML publishing.
      {
        name: 'standalone-html-export',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const indexHtmlPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(indexHtmlPath)) {
            return;
          }

          let html = fs.readFileSync(indexHtmlPath, 'utf-8');

          // Inline stylesheet tags
          html = html.replace(
            /<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
            (match, href: string) => {
              const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '');
              const cssPath = path.join(distDir, cleanHref);
              if (fs.existsSync(cssPath)) {
                const css = fs.readFileSync(cssPath, 'utf-8');
                return `<style>${css}</style>`;
              }
              return match;
            }
          );

          // Inline module script tags
          html = html.replace(
            /<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
            (match, src: string) => {
              const cleanSrc = src.replace(/^\.\//, '').replace(/^\//, '');
              const jsPath = path.join(distDir, cleanSrc);
              if (fs.existsSync(jsPath)) {
                const js = fs
                  .readFileSync(jsPath, 'utf-8')
                  .replace(/<\/script/gi, '<\\/script');
                return `<script type="module">${js}</script>`;
              }
              return match;
            }
          );

          fs.writeFileSync(indexHtmlPath, html, 'utf-8');

          const docsDir = path.resolve(__dirname, 'docs');
          if (!fs.existsSync(docsDir)) {
            fs.mkdirSync(docsDir, {recursive: true});
          }
          fs.writeFileSync(path.join(docsDir, 'index.html'), html, 'utf-8');
        },
      },
    ],
    build: {
      assetsInlineLimit: 2500000,
    },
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
