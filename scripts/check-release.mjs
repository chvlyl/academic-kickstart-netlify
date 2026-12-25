import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const source = process.env.CHASING_DREAMS_ZH;
const pharma = process.env.AI_FOR_PHARMA_ZH;
const base = 'books/my-ai-journey/';
const root = lang => lang === 'zh' ? source : join(source, '..', 'en');
const check = (value, reason) => { if (!value) throw new Error(reason); };
function sections(bytes) {
  const book = JSON.parse(bytes);
  const ids = [book.opening, ...book.chapters.flatMap(ch => ch.sections), book.closing];
  check(ids.length > 2 && ids.every(id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id))
    && new Set(ids).size === ids.length, 'Missing, unsafe or duplicate section ID');
  return { ids, order: JSON.stringify([book.author, book.opening, book.chapters.map(ch => ch.sections), book.closing]) };
}

// Read only regular, committed blobs. No repository metadata or workflow enters the reader.
function checkJackets(data) {
  const exact = (obj, keys) => Object.keys(obj).sort().join() === keys.sort().join();
  const fields = ['title', 'subtitle', 'shelfNote'];
  check(data.coverOnly === true && exact(data, ['coverOnly', ...fields, 'author', 'englishCover'])
    && exact(data.englishCover, [...fields]), 'Only cover data and shelf notes are allowed');
  for (const value of [data.author, ...fields.flatMap(key => [data[key], data.englishCover[key]])]) {
    check(typeof value === 'string' && value.trim() && value.length <= 120 && !/[<>\r\n]/.test(value), 'Invalid jacket text');
  }
}

function prepare(jackets = false) {
  const directory = jackets ? '.pharma-input' : '.book-input';
  const git = (...args) => execFileSync('git', ['-C', directory, ...args], { maxBuffer: 32 * 1024 * 1024 });
  const head = git('rev-parse', 'HEAD').toString().trim();
  check(head === git('rev-parse', 'refs/remotes/origin/publish').toString().trim(), 'Wrong release branch');
  const files = new Map();
  for (const line of git('ls-tree', '-r', 'HEAD').toString().trimEnd().split('\n')) {
    const match = /^100644 blob ([a-f0-9]{40})\t(.+)$/.exec(line);
    check(match, 'Unsafe release file type');
    files.set(match[2], match[1]);
  }
  if (!jackets) files.delete('.github/workflows/publish.yml');
  function copy(lang, name) {
    const key = 'manuscript/' + lang + '/' + name;
    const oid = files.get(key);
    check(oid, 'Missing release file');
    files.delete(key);
    const bytes = git('cat-file', 'blob', oid);
    check(bytes.length, 'Empty release file');
    writeFileSync(join(jackets ? pharma : root(lang), name), bytes, { flag: 'wx' });
    return bytes;
  }
  if (jackets) {
    mkdirSync(pharma, { recursive: true });
    checkJackets(JSON.parse(copy('zh', 'book.json')));
    const png = copy('zh', 'cover.png');
    check(png.subarray(0,8).toString('hex') === '89504e470d0a1a0a'
      && png.subarray(-8).toString('hex') === '49454e44ae426082', 'Invalid cover');
    check(!files.size, 'Unexpected release files');
    console.log('Verified artwork and bilingual cover text', head);
    return;
  }
  mkdirSync(join(source, '..'), { recursive: true });
  const languages = files.has('manuscript/en/book.json') ? ['zh', 'en'] : ['zh'];
  let order;
  for (const lang of languages) {
    mkdirSync(root(lang));
    mkdirSync(join(root(lang), 'sections'));
    const edition = sections(copy(lang, 'book.json'));
    if (lang === 'zh') {
      order = edition.order;
      const png = copy(lang, 'cover.png');
      check(png.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
        && png.subarray(-8).toString('hex') === '49454e44ae426082', 'Invalid cover');
    }
    check(order === edition.order, 'Mismatched edition order or author');
    for (const id of edition.ids) {
      const md = copy(lang, 'sections/' + id + '.md').toString('utf8');
      check(!/<!--|file:\/\/|\/Users\/|\.gitbook\/|\]\(\s*\.\.\//i.test(md), 'Disallowed manuscript markup');
    }
    console.log('Checked release', head, lang, 'with', edition.ids.length, 'sections');
  }
  check(!files.size, 'Unexpected release files');
}

function verify() {
  const expected = new Set();
  const languages = existsSync(join(root('en'), 'book.json')) ? ['zh', 'en'] : ['zh'];
  for (const lang of languages) {
    const route = base + lang + '/';
    const { ids } = sections(readFileSync(join(root(lang), 'book.json')));
    const prefix = (process.env.PAGES_BASE || '/').replace(/\/$/, '') + '/' + route;
    const search = JSON.parse(readFileSync('dist/' + route + 'search.json'));
    check(search.length === ids.length && ids.every((id, i) => search[i].url === prefix + id + '/'
      && search[i].name && search[i].excerpt?.trim()), 'Search does not match the release');
    expected.add(route + 'search.json');
    for (const slug of ['', ...ids.map(id => id + '/')]) {
      const file = route + slug + 'index.html';
      expected.add(file);
      const html = readFileSync('dist/' + file, 'utf8');
      check(html.includes('<html lang="' + (lang === 'zh' ? 'zh-Hans' : 'en') + '"'), 'Incorrect page language');
      if (languages.length === 2) {
        const alternate = prefix.slice(0, -3) + (lang === 'zh' ? 'en/' : 'zh/') + slug;
        check(html.includes('href="' + alternate + '"'), 'Missing matching language link');
      }
    }
    for (const file of ['dist/index.html', 'dist/books/index.html']) {
      check(readFileSync(file, 'utf8').includes('href="' + prefix + '"'), 'Missing edition link');
    }
    console.log('Verified all routes and search entries for', lang, ids.length, 'sections');
  }
  const data = JSON.parse(readFileSync(join(pharma,'book.json')));
  if (process.env.GITHUB_ACTIONS || data.coverOnly) checkJackets(data);
  const catalogue = 'books/ai-for-pharma/zh/';
  const url = (process.env.PAGES_BASE || '/').replace(/\/$/, '') + '/' + catalogue;
  const parts = JSON.parse(readFileSync('src/data/ai-for-pharma.json'));
  const text = value => typeof value === 'string' && value.trim() && value.length <= 60 && !/[<>\r\n]/.test(value);
  const sizes = [3, 4, 12, 4, 6, 2, 4, 5];
  check(parts.length === sizes.length && parts.every((part, i) =>
    Object.keys(part).sort().join() === 'chapters,name,number' && part.number === '第' + '一二三四五六七八'[i] + '部'
    && text(part.name) && part.chapters.length === sizes[i] && part.chapters.every(text)), 'Invalid contents list');
  const page = readFileSync('dist/' + catalogue + 'index.html', 'utf8');
  const list = page.match(/<div class="parts"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  check(list && page.includes('<html lang="zh-Hans"') && !/data-action="search"|data-section=|data-start|<article\b/.test(page),
    'Expected a Chinese catalogue without a reader');
  let index = 0;
  const titles = parts.map(part => part.number + part.name +
    part.chapters.map(title => String(++index).padStart(2, '0') + title).join('')).join('');
  check(!/<(?!\/?(?:section|h2|span|ol|li)\b)/i.test(list)
    && list.replace(/<[^>]+>|\s/g, '') === titles.replace(/\s/g, ''), 'Expected only part and chapter titles');
  console.log('Verified Chinese contents:', parts.length, 'parts and', index, 'chapters');
  for (const file of ['dist/index.html','dist/books/index.html']) {
    const html = readFileSync(file, 'utf8');
    const pair = html.match(/<section\b[^>]*id="ai-for-pharma"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    const links = [...(pair || '').matchAll(/href="([^"]+)"/g)];
    check(links.length === 3 && links.every(link => link[1] === url) && pair.includes('查看目录')
      && !/<button\b|\bonclick=/i.test(pair), 'Expected links only to the Chinese contents');
    check([data.title, data.subtitle, data.shelfNote, data.englishCover.title, data.englishCover.subtitle, data.englishCover.shelfNote]
      .every(value => pair.includes(value)), 'Missing cover text or shelf note');
    check(!html.replaceAll(url, '').includes('/books/ai-for-pharma/'), 'Unexpected draft link');
    check(!html.includes('A FIELD GUIDE TO PHARMA'), 'Unexpected jacket heading');
  }
  function scan(dir) {
    for (const entry of readdirSync(join('dist', dir), { withFileTypes: true })) {
      const file = dir + entry.name;
      if (file.startsWith('books/ai-for-pharma/')) {
        check(entry.isDirectory() ? file + '/' === catalogue : file === catalogue + 'index.html',
          'Unexpected draft book route');
      }
      const attribution = file === 'icons/README.md' && entry.isFile()
        && readFileSync('dist/' + file).equals(readFileSync('public/' + file));
      check(attribution || (!entry.isSymbolicLink() && !/(^|\/)(?:\.git[^/]*|\.env[^/]*|drafts|manuscript|translation|sections|book\.json|state\.json|glossary)(\/|$)|\.mdx?$|\.map$/i.test(file)),
        'Source file or unsafe path in site output');
      if (entry.isDirectory()) {
        scan(file + '/');
        continue;
      }
      check(entry.isFile(), 'Unexpected output type');
      if (file.startsWith(base)) {
        check(expected.delete(file), 'Unexpected book route');
      }
      const bytes = readFileSync(join('dist', file));
      for (const marker of ['PRIVATE_CANARY', 'manuscript/zh/', 'manuscript/en/', 'translation/state.json',
        'translation/glossary.md', '.book-input/', '.pharma-input/', '/Users/', 'github_pat_']) {
        check(!bytes.includes(marker), 'Private marker or unpublished edition in output');
      }
    }
  }
  scan('');
  check(!expected.size, 'Incomplete reading edition');
}

try {
  check(source && pharma, 'Both external releases required');
  if (process.argv[2] === 'prepare') { prepare(); prepare(true); }
  else if (process.argv[2] === 'verify') verify();
  else throw new Error('Expected prepare or verify');
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Invalid release JSON' : error.message);
  process.exitCode = 1;
}
