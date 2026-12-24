import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';

export default defineConfig({
  site: process.env.PAGES_SITE || 'https://www.ericzchen.me',
  base: process.env.PAGES_BASE || '/',
  output: 'static',
  trailingSlash: 'always',
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
  devToolbar: { enabled: false },
});
