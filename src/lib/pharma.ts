import { z } from 'astro/zod';
import raw from '@pharma/book.json?raw';
import artwork from '@pharma/cover.png';
import { shelf } from './books';

const text = z.string().min(1);
const label = z.object({ title: text, subtitle: text, shelfNote: text });
const jackets = import.meta.env.HAS_PHARMA
  ? label.extend({ author: text, englishCover: label }).parse(JSON.parse(raw))
  : undefined;

export const covers = jackets ? (['en', 'zh'] as const).map(language => ({
  ...label.parse(language === 'en' ? jackets.englishCover : jackets),
  author: jackets.author, language, lang: language === 'en' ? 'en' : 'zh-Hans',
  id: 'ai-for-pharma', artwork, url: shelf + 'ai-for-pharma/' + language + '/',
})) : [];
