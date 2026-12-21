// The clinician workspace, restored from 90f6446^ as a LOCAL-ONLY app: case entry -> pipeline -> differential, the
// experiment runner and the other researcher pages. It talks to the local FastAPI server (src/api/server.py), which
// calls a paid model provider with the key in .env. It is never built into or deployed with the public site:
// `npm run build` builds only client/index.html, and scripts/check-public-build.mjs fails CI if any of these routes
// or components reach dist/. Run: npm run workspace (see README, "Local clinician workspace").
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../public',
  plugins: [react()],
  server: {
    host: '127.0.0.1', // this machine only
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: process.env.GOVBENCH_API_URL || 'http://127.0.0.1:8000', changeOrigin: true } },
  },
  build: { outDir: 'dist-workspace', emptyOutDir: true },
});
