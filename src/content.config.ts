import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const sections = defineCollection({
  loader: glob({
    base: './src/content/books',
    pattern: '*/*/sections/*.md',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    title: z.string().min(1),
    short: z.string().optional(),
    verse: z.array(z.string()).optional(),
  }),
});

export const collections = { sections };
