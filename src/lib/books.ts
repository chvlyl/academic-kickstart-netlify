import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import { z } from 'astro/zod';
import chineseJSON from '@journey/book.json?raw';
import englishJSON from '@english/book.json?raw';
import artwork from '@journey/cover.png';

export const home = import.meta.env.BASE_URL.replace(/\/$/, '') + '/';
export const shelf = home + 'books/';
export const videosPage = home + 'videos/';
export const owner = 'Eric Zhang Chen';

// Validate the same external manifests that Vite watches during editing.
const text = z.string().min(1);
const slug = z.string().regex(/^[a-z0-9-]+$/);
const manifest = z.object({
  author: text, title: text, subtitle: text, description: text, summary: text, action: text,
  opening: slug,
  chapters: z.array(z.object({
    number: text, name: text, sections: z.array(slug).min(1),
  })).min(1),
  closing: slug,
});
const { listing, ...chinese } = manifest.extend({
  listing: z.object({ lang: text, title: text, subtitle: text, description: text }),
}).parse(JSON.parse(chineseJSON));
export const englishListing = listing;
function edition(content: z.infer<typeof manifest>, language: 'zh' | 'en') {
  const id = 'my-ai-journey';
  const lang = language === 'zh' ? 'zh-Hans' : 'en';
  return { ...content, id, language, lang, artwork, url: `${shelf}${id}/${language}/` };
}

export const chineseEdition = edition(chinese, 'zh');
export const englishEdition = import.meta.env.HAS_ENGLISH
  ? edition(manifest.parse(JSON.parse(englishJSON)), 'en')
  : undefined;
export const editions = englishEdition ? [chineseEdition, englishEdition] : [chineseEdition];
export type Edition = ReturnType<typeof edition>;

export function otherEdition(book: Edition) {
  return book.language === 'zh' ? englishEdition : chineseEdition;
}

export async function coverImage(book: Pick<Edition, 'artwork'>) {
  return (await getImage({ src: book.artwork, width: 1200, format: 'webp', quality: 86 })).src;
}

async function assemble(book: Edition) {
  const key = `${book.id}/${book.language}/sections/`;
  const files = new Map((await getCollection('sections')).map((entry) => [entry.id, entry]));
  const used = new Set<string>();
  function section(slug: string, chapter?: { number: string; name: string }) {
    const entry = files.get(key + slug);
    if (!entry || used.has(slug) || !/^[a-z0-9-]+$/.test(slug)) {
      throw new Error(`Missing, invalid or repeated book section: ${key}${slug}`);
    }
    used.add(slug);
    const { title, short, verse } = entry.data;
    const text = entry.rendered?.html;
    if (!text?.trim()) throw new Error(`Empty section: ${entry.id}`);
    const excerpt = [...(verse ?? []), text.replace(/<[^>]*>/g, ' ')]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      slug,
      title,
      short: short ?? title,
      chapter,
      entry,
      excerpt,
      url: book.url + slug + '/',
    };
  }
  const opening = section(book.opening);
  const chapters = book.chapters.map(({ number, name, sections }) => ({
    number,
    name,
    pages: sections.map((slug) => section(slug, { number, name })),
  }));
  const closing = section(book.closing);
  const pages = [opening, ...chapters.flatMap((group) => group.pages), closing];
  return { book, opening, closing, chapters, pages };
}

export type Volume = Awaited<ReturnType<typeof assemble>>;
export type Section = Volume['pages'][number];

export async function editionPaths() {
  return Promise.all(
    editions.map(async (book) => ({
      params: { book: book.id, language: book.language },
      props: { volume: await assemble(book) },
    })),
  );
}
