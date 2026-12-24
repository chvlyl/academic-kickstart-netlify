import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import journey from '../content/books/my-ai-journey/zh/book.json';
import artwork from '../content/books/my-ai-journey/zh/cover.png';

export const home = import.meta.env.BASE_URL.replace(/\/$/, '') + '/';
export const shelf = home + 'books/';
export const owner = 'Eric Zhang Chen';

// Only registered editions and sections in their manifests have public routes.
export const editions = [
  {
    ...journey,
    id: 'my-ai-journey',
    language: 'zh',
    lang: 'zh-Hans',
    artwork,
  },
].map((book) => ({ ...book, url: `${shelf}${book.id}/${book.language}/` }));

export type Edition = (typeof editions)[number];

export async function coverImage(book: Edition) {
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
  const characters = pages.reduce(
    (count, page) => count + (page.excerpt.match(/\p{Script=Han}/gu)?.length ?? 0),
    0,
  );
  return { book, opening, closing, chapters, pages, characters };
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
