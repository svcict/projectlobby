import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// The editing app. `npm run build` writes ./dist, which the Worker serves (wrangler.toml).
// `npm run dev` proxies /api to a local Worker: npx wrangler dev --var INSECURE_DEV_EMAIL:you@example.org ...
export default defineConfig({
  root: 'admin',
  base: './',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
  server: { port: 5173, proxy: { '/api': 'http://localhost:8787' }, fs: { allow: ['..'] } }
});
