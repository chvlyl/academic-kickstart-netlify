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
  const book = covers.find(cover => cover.language === 'zh');
  if (!book) return undefined;
  const entry = (await getCollection('pharmaSections')).find(
    item => item.id === 'ai-for-pharma/zh/sections/preface',
  );
  if (!entry) return undefined;
  const html = entry.rendered?.html;
  if (!html?.trim()) throw new Error('Empty pharma preface');
  const excerpt = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return {
    book,
    entry,
    slug: 'preface',
    title: entry.data.title,
    short: entry.data.short ?? entry.data.title,
    excerpt,
    url: book.url + 'preface/',
  };
}
