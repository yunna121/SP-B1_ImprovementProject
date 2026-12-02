import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// npm run build            → dist/ for a web server (NAS / IIS / Azure), Microsoft sign-in
// npm run build:demo-file  → dist-demo/index.html: ONE file, demo mode, opens by double-click on any PC
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  base: './', // relative paths, so dist/ also works from a sub-folder (e.g. https://nas/b1/)
  build: mode === 'single' ? { outDir: 'dist-demo' } : {},
  server: { port: 3000 },
  preview: { port: 3000 }, // npm run preview serves dist/ on the same address, so the same redirect URI works
}));
