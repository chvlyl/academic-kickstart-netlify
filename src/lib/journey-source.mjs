import { realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const external = process.env.CHASING_DREAMS_ZH;
const bundled = new URL('../content/books/my-ai-journey/zh/', import.meta.url);
export const journeyRoot = realpathSync(external ?? bundled);
export const journeyURL = pathToFileURL(journeyRoot);

for (const name of ['book.json', 'cover.png', 'sections']) {
  const path = join(journeyRoot, name);
  const info = statSync(path, { throwIfNoEntry: false });
  if (!(name === 'sections' ? info?.isDirectory() : info?.isFile())) {
    throw new Error(`Missing Chasing Dreams input: ${path}`);
  }
}
