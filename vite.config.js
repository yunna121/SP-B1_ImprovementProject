import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './', // relative paths, so dist/ also works from a sub-folder (e.g. https://nas/b1/)
  server: { port: 3000 },
});
