import { existsSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = fileURLToPath(new URL('../../', import.meta.url));
const requested = process.env.CHASING_DREAMS_ZH;
if (process.env.GITHUB_ACTIONS && !requested) {
  throw new Error('GitHub Actions requires a verified release in CHASING_DREAMS_ZH.');
}
const source = requested ?? resolve(site, '../../../MyBook/MyAIJourney-writing/manuscript/zh');
if (!source || !existsSync(source)) {
  throw new Error('Chasing Dreams manuscript unavailable. Set CHASING_DREAMS_ZH to the absolute path of manuscript/zh.');
}
export const journeyRoot = realpathSync(source);
// Historical Chinese-only releases have no sibling English manifest.
const sibling = join(dirname(journeyRoot), 'en');
export const englishRoot = existsSync(join(sibling, 'book.json')) ? sibling : undefined;
export const journeyURL = pathToFileURL(englishRoot ? dirname(journeyRoot) : journeyRoot);

for (const name of ['book.json', 'cover.png', 'sections']) {
  const path = join(journeyRoot, name);
  const info = statSync(path, { throwIfNoEntry: false });
  if (!(name === 'sections' ? info?.isDirectory() : info?.isFile())) {
    throw new Error(`Missing Chasing Dreams input: ${path}`);
  }
}
