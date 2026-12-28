import { getCollection } from 'astro:content';
import { z } from 'astro/zod';
import raw from '@pharma/book.json?raw';
import artwork from '@pharma/cover.png';
import zhCatalogue from '../data/ai-for-pharma.json';
import enCatalogue from '../data/ai-for-pharma.en.json';
import { chineseEdition, englishEdition, shelf } from './books';

const text = z.string().min(1);
const label = z.object({ title: text, subtitle: text, shelfNote: text });
const jackets = import.meta.env.HAS_PHARMA
  ? label.extend({ author: text, englishCover: label }).parse(JSON.parse(raw))
  : undefined;

export const covers = jackets ? (['en', 'zh'] as const).map(language => ({
  ...label.parse(language === 'en' ? jackets.englishCover : jackets),
  action: language === 'en' ? (englishEdition?.action ?? 'Read in English') : chineseEdition.action,
  author: jackets.author, language, lang: language === 'en' ? 'en' : 'zh-Hans',
  id: 'ai-for-pharma', artwork, url: shelf + 'ai-for-pharma/' + language + '/',
})) : [];

async function rendered(slug: string) {
  const book = covers.find(cover => cover.language === 'zh');
  if (!book) return undefined;
  const entry = (await getCollection('pharmaSections')).find(
    item => item.id === 'ai-for-pharma/zh/sections/' + slug,
  );
  if (!entry) return undefined;
  const html = entry.rendered?.html;
  if (!html?.trim()) throw new Error('Empty pharma section ' + slug);
  const excerpt = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return { book, entry, slug, title: entry.data.title, excerpt, url: book.url + slug + '/' };
}

// Published Chinese chapters, in catalogue order. English has no chapter text yet.
export async function pharmaPublished() {
  const ids = (await getCollection('pharmaSections'))
    .filter(item => item.data.number)
    .map(item => item.id.replace('ai-for-pharma/zh/sections/', ''));
  const items = await Promise.all(ids.map(rendered));
  const parts = pharmaChapters('zh');
  return items.flatMap(item => {
    if (!item) return [];
    const number = item.entry.data.number!;
    const part = parts.find(group => group.pages.some(page => page.number === number));
    const listed = part?.pages.find(page => page.number === number);
    if (!part || listed?.short !== item.title) throw new Error('Chapter ' + number + ' differs from the contents.');
    return [{ ...item, number, part }];
  }).sort((a, b) => a.number.localeCompare(b.number));
}

export async function pharmaContents(language: 'en' | 'zh') {
  const published = language === 'zh' ? await pharmaPublished() : [];
  return pharmaChapters(language).map(group => ({
    ...group,
    pages: group.pages.map(page => {
      const item = published.find(chapter => chapter.number === page.number);
      return item ? { ...page, slug: item.slug, url: item.url } : page;
    }),
  }));
}

export function pharmaChapters(language: 'en' | 'zh') {
  const parts = language === 'en' ? enCatalogue : zhCatalogue;
  let count = 0;
  return parts.map(({ number, name, chapters }) => ({
    number,
    name,
    pages: chapters.map(short => ({ number: String(++count).padStart(2, '0'), short })),
  }));
}

export async function pharmaPreface() {
  const item = await rendered('preface');
  return item && { ...item, short: item.entry.data.short ?? item.title };
}
