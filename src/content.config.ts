import { defineCollection } from 'astro:content';
import { glob, type LoaderContext } from 'astro/loaders';
import { z } from 'astro/zod';
import { englishRoot, journeyURL } from './lib/journey-source.mjs';
import { pharmaURL } from './lib/pharma-source.mjs';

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

const pharmaMarkdown = pharmaURL
  ? glob({
      base: pharmaURL,
      // Exact public files only: the preface and approved chapters.
      pattern: [
        'sections/preface.md',
        'sections/01-how-a-drug-is-born.md',
        'sections/02-why-a-billion-dollars.md',
        'sections/03-why-ten-years.md',
        'sections/04-time-over-money.md',
        'sections/05-the-business-of-pharma.md',
        'sections/06-how-pharma-chooses.md',
        'sections/07-drug-regulation-and-gxp.md',
      ],
      generateId: ({ entry }) => 'ai-for-pharma/zh/' + entry.replace(/\.md$/, ''),
    })
  : undefined;

const pharmaSections = defineCollection({
  loader: pharmaMarkdown
    ? {
        ...pharmaMarkdown,
        async load(context: LoaderContext) {
          if (context.meta.get('source') !== pharmaURL!.href) {
            context.store.clear();
            context.meta.set('source', pharmaURL!.href);
          }
          await pharmaMarkdown.load(context);
        },
      }
    : () => [],
  schema: z.object({
    title: z.string().min(1),
    short: z.string().optional(),
    number: z.string().regex(/^\d{2}$/).optional(),
  }),
});

export const collections = { sections, pharmaSections };
