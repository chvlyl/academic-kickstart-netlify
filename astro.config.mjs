import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { englishRoot, journeyRoot } from './src/lib/journey-source.mjs';

import { pharmaRoot } from './src/lib/pharma-source.mjs';

export default defineConfig({
  site: process.env.PAGES_SITE || 'https://www.ericzchen.me',
  base: process.env.PAGES_BASE || '/',
  output: 'static',
  trailingSlash: 'always',
  vite: {
    resolve: { alias: { '@pharma': pharmaRoot ?? journeyRoot, '@journey': journeyRoot, '@english': englishRoot ?? journeyRoot } },
    define: { 'import.meta.env.HAS_PHARMA': JSON.stringify(Boolean(pharmaRoot)), 'import.meta.env.HAS_ENGLISH': JSON.stringify(Boolean(englishRoot)) },
  },
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
  devToolbar: { enabled: false },
});
