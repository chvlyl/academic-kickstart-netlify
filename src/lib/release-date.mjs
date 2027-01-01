import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { englishRoot, journeyRoot } from './journey-source.mjs';
import { pharmaRoot } from './pharma-source.mjs';

const sources = {
  'my-ai-journey': { published: process.env.CHASING_DREAMS_UPDATED, roots: [journeyRoot, englishRoot] },
  'ai-for-pharma': { published: process.env.AI_FOR_PHARMA_UPDATED, roots: [pharmaRoot] },
};

// Date of the latest book release, as YYYY-MM-DD.
export function releaseDate(id) {
  const { published, roots } = sources[id];
  if (published && /^\d{4}-\d{2}-\d{2}$/.test(published)) return published;
  if (published || process.env.GITHUB_ACTIONS) throw new Error('Missing or invalid release date for ' + id);

  // Local previews have no release, so use the newest manuscript file.
  const files = roots.filter(Boolean).flatMap(root => [
    join(root, 'book.json'),
    ...readdirSync(join(root, 'sections')).filter(name => name.endsWith('.md')).map(name => join(root, 'sections', name)),
  ]);
  const latest = Math.max(...files.map(file => statSync(file).mtimeMs));
  return new Date(latest).toLocaleDateString('en-CA');
}
