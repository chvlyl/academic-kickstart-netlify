import { defineCollection } from 'astro:content';
import { glob, type LoaderContext } from 'astro/loaders';
import { z } from 'astro/zod';
import { englishRoot, journeyURL } from './lib/journey-source.mjs';

const markdown = glob({
  base: journeyURL,
  pattern: englishRoot ? ['zh/sections/*.md', 'en/sections/*.md'] : 'sections/*.md',
  generateId: ({ entry }) => 'my-ai-journey/' + (englishRoot ? '' : 'zh/') + entry.replace(/\.md$/, ''),
});

const sections = defineCollection({
  loader: {
    ...markdown,
    async load(context: LoaderContext) {
      // Identical drafts in two checkouts share IDs and digests, but not file paths.
      if (context.meta.get('source') !== journeyURL.href) {
        context.store.clear();
        context.meta.set('source', journeyURL.href);
      }
      await markdown.load(context);
    },
  },
  schema: z.object({
    title: z.string().min(1),
    short: z.string().optional(),
    verse: z.array(z.string()).optional(),
  }),
});

export const collections = { sections };
