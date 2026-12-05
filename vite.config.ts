import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * The site uses real paths (/about, /projects, /certificates; see src/router.ts), but GitHub Pages
 * only serves files. Copying the page to those folders lets each path open directly, and 404.html
 * keeps any other path on the site instead of GitHub's error page.
 */
const ROUTES = ['about', 'projects', 'certificates'];

function staticRoutes(): Plugin {
  let outDir = 'dist';
  return {
    name: 'static-routes',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const page = path.join(outDir, 'index.html');
      if (!fs.existsSync(page)) return;
      fs.copyFileSync(page, path.join(outDir, '404.html'));
      for (const route of ROUTES) {
        fs.mkdirSync(path.join(outDir, route), { recursive: true });
        fs.copyFileSync(page, path.join(outDir, route, 'index.html'));
      }
    },
  };
}

export default defineConfig({
  // A user site (alikhan-s.github.io) is served from the domain root.
  base: '/',
  plugins: [react(), tailwindcss(), staticRoutes()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
});
