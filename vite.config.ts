import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

/** Tout tient dans une seule page (police comprise) : GitHub Pages la sert telle quelle depuis la racine. */
export default defineConfig({
  root: 'src',
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
  plugins: [viteSingleFile()],
  server: { fs: { allow: ['..'] } },
  test: { root: '.', include: ['tests/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);
