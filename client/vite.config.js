import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The site reads results/*.json from the repository root at build time; nothing is fetched at run time.
export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: ['..'] } },
  test: {
    environment: 'jsdom', include: process.env.WORKER_TEST ? ['cloudflare/**/*.test.js'] : ['src/**/*.test.{js,jsx}'],
    reporters: ['default', 'junit'], outputFile: { junit: 'test-results/junit-unit.xml' },
    coverage: { provider: 'v8', include: ['src/**/*.{js,jsx}'], exclude: ['src/__tests__/**', 'src/main.jsx'], reporter: ['text', 'json-summary'] },
  },
});
