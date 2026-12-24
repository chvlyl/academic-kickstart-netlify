import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { englishRoot, journeyRoot } from './src/lib/journey-source.mjs';

export default defineConfig({
  site: process.env.PAGES_SITE || 'https://www.ericzchen.me',
  base: process.env.PAGES_BASE || '/',
  output: 'static',
  trailingSlash: 'always',
  vite: {
    resolve: { alias: { '@journey': journeyRoot, '@english': englishRoot ?? journeyRoot } },
    define: { 'import.meta.env.HAS_ENGLISH': JSON.stringify(Boolean(englishRoot)) },
  },
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
  devToolbar: { enabled: false },
});
