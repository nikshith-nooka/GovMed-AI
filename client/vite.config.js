import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Preloads the body font (IBM Plex Sans, latin) from the page itself, so it arrives with the CSS instead of after
// the app has drawn the page in the fallback font. Without it the swap re-wraps the text above the medicine form and
// moves it (CLS 0.186 in 3 of 5 live runs, issue #27). The file name is hashed, so it is read from the bundle.
const preloadBodyFont = {
  name: 'preload-body-font',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      const file = Object.keys(ctx.bundle || {}).find((k) => /ibm-plex-sans-latin-wght-normal-[^/]*\.woff2$/.test(k));
      if (!file) throw new Error('IBM Plex Sans (latin) is not in the bundle: the font preload would point nowhere.');
      return [{ tag: 'link', attrs: { rel: 'preload', href: `/${file}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head-prepend' }];
    },
  },
};

// The site reads results/*.json from the repository root at build time; nothing is fetched at run time.
export default defineConfig({
  plugins: [react(), preloadBodyFont],
  server: { fs: { allow: ['..'] } },
  test: {
    environment: 'jsdom', include: process.env.WORKER_TEST ? ['cloudflare/**/*.test.js'] : ['src/**/*.test.{js,jsx}'],
    reporters: ['default', 'junit'], outputFile: { junit: 'test-results/junit-unit.xml' },
    coverage: { provider: 'v8', include: ['src/**/*.{js,jsx}'], exclude: ['src/__tests__/**', 'src/main.jsx'], reporter: ['text', 'json-summary'] },
  },
});
