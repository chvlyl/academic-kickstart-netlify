import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const source = process.env.CHASING_DREAMS_ZH;
const pharma = process.env.AI_FOR_PHARMA_ZH;
const base = 'books/my-ai-journey/';
const root = lang => lang === 'zh' ? source : join(source, '..', 'en');
const checkDate = (html, date) => check((!date && !process.env.GITHUB_ACTIONS)
  || html.includes('<time datetime="' + date + '">'), 'Incorrect book release date');
const check = (value, reason) => { if (!value) throw new Error(reason); };
// Chinese chapters approved for public reading. Releases may predate a chapter.
const pharmaChapterIds = [
  '01-how-a-drug-is-born',
  '02-why-a-billion-dollars',
  '03-why-ten-years',
  '04-time-over-money',
  '05-the-business-of-pharma',
  '06-how-pharma-chooses',
  '07-drug-regulation-and-gxp',
];
const unsafeMarkdown = /<!--|file:\/\/|\/Users\/|github_pat_|PRIVATE_CANARY|\.gitbook\/|javascript:|<script\b|\]\(\s*(?!https:\/\/)/i;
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
    mkdirSync(join(pharma, 'sections'), { recursive: true });
    checkJackets(JSON.parse(copy('zh', 'book.json')));
    const png = copy('zh', 'cover.png');
    check(png.subarray(0,8).toString('hex') === '89504e470d0a1a0a'
      && png.subarray(-8).toString('hex') === '49454e44ae426082', 'Invalid cover');
    const preface = copy('zh', 'sections/preface.md').toString('utf8');
    check(!unsafeMarkdown.test(preface), 'Disallowed pharma preface markup');
    let count = 0;
    for (const id of pharmaChapterIds) {
      if (!files.has('manuscript/zh/sections/' + id + '.md')) break;
      const md = copy('zh', 'sections/' + id + '.md').toString('utf8');
      const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
      check(md.startsWith('---\ntitle: ') && /\nnumber: "\d{2}"\n/.test(md.slice(0, 300))
        && !unsafeMarkdown.test(md)
        && !/<(?!\/?(?:sup|svg|g|desc|title|rect|path|text|polygon|polyline)\b)[a-z]/i.test(body)
        && !/\bon\w+\s*=|href\s*=|url\(/i.test(body.replace(/\]\(https:\/\/[^)\s]+\)/g, '')),
        'Disallowed pharma chapter markup: ' + id);
      count++;
    }
    check(!files.size, 'Unexpected release files');
    console.log('Verified artwork, bilingual cover text, Chinese preface and', count, 'chapters', head);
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
      if (!slug) checkDate(html, process.env.CHASING_DREAMS_UPDATED);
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
  const bookRoot = 'books/ai-for-pharma/';
  const prefix = (process.env.PAGES_BASE || '/').replace(/\/$/, '') + '/' + bookRoot;
  const catalogues = [
    { route: 'en/', lang: 'en', file: 'ai-for-pharma.en.json', action: 'Read in English', jacket: data.englishCover },
    { route: 'zh/', lang: 'zh-Hans', file: 'ai-for-pharma.json', action: '阅读中文版', jacket: data },
  ];
  const sizes = [7, 4, 12, 4, 6, 2, 4, 6];
  const prefaceMd = readFileSync(join(pharma, 'sections/preface.md'), 'utf8');
  const prefaceTitle = JSON.parse(prefaceMd.match(/^title:\s*(.+)$/m)?.[1] ?? '""');
  const prefaceShort = JSON.parse(prefaceMd.match(/^short:\s*(.+)$/m)?.[1] ?? '""');
  check(prefaceTitle && prefaceShort, 'Missing pharma preface title');
  const chapterIds = pharmaChapterIds.filter(id => existsSync(join(pharma, 'sections/' + id + '.md')));
  const chapterRoutes = chapterIds.map(id => 'zh/' + id + '/');
  for (const { route, lang, file, jacket } of catalogues) {
    const en = lang === 'en';
    const text = value => typeof value === 'string' && value.trim() && value.length <= (en ? 110 : 60)
      && !/[<>\r\n]/.test(value) && /\p{Script=Han}/u.test(value) !== en;
    const parts = JSON.parse(readFileSync('src/data/' + file));
    check(Array.isArray(parts) && parts.length === sizes.length && parts.every((part, i) =>
      Object.keys(part).sort().join() === 'chapters,name,number'
      && part.number === (en ? 'Part ' + (i + 1) : '第' + '一二三四五六七八'[i] + '部')
      && text(part.name) && Array.isArray(part.chapters) && part.chapters.length === sizes[i]
      && part.chapters.every(text)), 'Invalid contents list for ' + lang);
    const page = readFileSync('dist/' + bookRoot + route + 'index.html', 'utf8');
    checkDate(page, process.env.AI_FOR_PHARMA_UPDATED);
    const title = jacket.title + ' ' + jacket.subtitle + ' | ' + data.author;
    check(page.includes('<title>' + title + '</title>')
      && page.includes('property="og:title" content="' + title + '"')
      && page.includes('name="description" content="' + jacket.shelfNote + '"')
      && page.includes('property="og:description" content="' + jacket.shelfNote + '"'),
      'Expected the book title, subtitle, author and shelf description for ' + lang);
    const list = page.match(/<nav class="chapters"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    const other = catalogues.find(item => item.lang !== lang);
    const startHref = en ? '#contents' : prefix + 'zh/preface/';
    check(list && page.includes('<html lang="' + lang + '"') && page.includes('<h1>' + jacket.title + '</h1>')
      && page.includes('href="' + startHref + '"') && page.includes('<span>' + (en ? 'Start reading' : '开始阅读') + '</span>')
      && page.includes('hreflang="' + other.lang + '" href="' + prefix + other.route + '"')
      && !/data-action="search"|<article\b/.test(page)
      && (en ? !/data-section=|data-start/.test(page) : page.includes('data-section="preface"') && page.includes('data-start')),
      'Expected a bilingual catalogue with Chinese preface only for ' + lang);
    let index = 0;
    const titles = (en ? '' : prefaceShort) + parts.map(part => part.number + part.name + part.chapters.length + (en ? ' chapters' : ' 章') +
      part.chapters.map(title => String(++index).padStart(2, '0') + title).join('')).join('');
    const allowedTags = en ? /<(?!\/?(?:details|summary|span|small|svg|path|div)\b)/i : /<(?!\/?(?:a|details|summary|span|small|svg|path|div)\b)/i;
    check(!allowedTags.test(list)
      && (en || (list.match(/<a\b/g)?.length === 1 + chapterRoutes.length && list.includes('href="' + prefix + 'zh/preface/"')
        && chapterRoutes.every(route => list.includes('href="' + prefix + route + '"'))))
      && list.split('<details').length === parts.length + 1 && list.split('class="entry child"').length === index + 1
      && list.replace(/<[^>]+>|\s/g, '') === titles.replace(/\s/g, ''), 'Unexpected catalogue content for ' + lang);
    console.log('Verified contents for', lang, parts.length, 'parts and', index, 'chapters');
  }
  const prefacePage = readFileSync('dist/' + bookRoot + 'zh/preface/index.html', 'utf8');
  check(prefacePage.includes('<html lang="zh-Hans"')
    && prefacePage.includes('<title>' + prefaceTitle + ' | ' + data.title + ' | ' + data.author + '</title>')
    && prefacePage.includes('<h1>' + prefaceTitle + '</h1>')
    && prefacePage.includes('<article>')
    && prefacePage.includes('href="' + prefix + 'zh/"')
    && !/data-action="search"/.test(prefacePage)
    && (chapterRoutes.length ? prefacePage.includes('rel="next" href="' + prefix + chapterRoutes[0] + '"')
      : !prefacePage.includes('01-how-a-drug-is-born')),
    'Invalid Chinese preface page');
  console.log('Verified Chinese preface page for AI for Pharma');
  for (const [index, id] of chapterIds.entries()) {
    const prev = chapterRoutes[index - 1] ?? 'zh/preface/';
    const next = chapterRoutes[index + 1] ?? 'zh/#contents';
    const md = readFileSync(join(pharma, 'sections/' + id + '.md'), 'utf8');
    const title = JSON.parse(md.match(/^title:\s*(.+)$/m)?.[1] ?? '""');
    const html = readFileSync('dist/' + bookRoot + 'zh/' + id + '/index.html', 'utf8');
    const article = html.match(/<article>([\s\S]*?)<\/article>/)?.[1] ?? '';
    check(title && html.includes('<html lang="zh-Hans"')
      && html.includes('<title>' + title + ' | ' + data.title + ' | ' + data.author + '</title>')
      && html.includes('<h1>' + title + '</h1>')
      && html.includes('rel="prev" href="' + prefix + prev + '"')
      && html.includes('rel="next" href="' + prefix + next + '"')
      && (article.match(/<svg\b/g)?.length ?? 0) === (md.match(/<svg\b/g)?.length ?? 0)
      && !/data-action="search"|OUTLINE|<script\b/.test(article),
      'Invalid Chinese chapter page: ' + id);
    console.log('Verified Chinese chapter page', id);
  }
  for (const file of ['dist/index.html','dist/books/index.html']) {
    const html = readFileSync(file, 'utf8');
    const pair = html.match(/<section\b[^>]*id="ai-for-pharma"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    check(pair && !/<button\b|\bonclick=/i.test(pair), 'Missing static book listings');
    const cards = pair.split('<div class="edition" lang="').slice(1);
    check(cards.length === catalogues.length, 'Missing edition');
    for (const { route, lang, jacket, action } of catalogues) {
      const card = cards.find(item => item.startsWith(lang + '"'));
      const links = [...(card || '').matchAll(/href="([^"]+)"/g)];
      check(links.length === 3 && links.every(link => link[1] === prefix + route)
        && card.match(/<a class="see-book"[^>]*>([^<]+)/)?.[1].trim() === action
        && [jacket.title, jacket.subtitle, jacket.shelfNote].every(value => card.includes(value)),
        'Expected the cover, title and action to point to the contents for ' + lang);
    }
    check(!html.replaceAll(prefix + 'en/', '').replaceAll(prefix + 'zh/', '').includes('/' + bookRoot),
      'Unexpected draft link');
    check(!html.includes('A FIELD GUIDE TO PHARMA'), 'Unexpected jacket heading');
  }
  function scan(dir) {
    for (const entry of readdirSync(join('dist', dir), { withFileTypes: true })) {
      const file = dir + entry.name;
      if (file.startsWith(bookRoot)) {
        const allowedDirs = new Set([bookRoot + 'en/', bookRoot + 'zh/', bookRoot + 'zh/preface/',
          ...chapterRoutes.map(route => bookRoot + route)]);
        const allowedFiles = new Set([
          bookRoot + 'en/index.html',
          bookRoot + 'zh/index.html',
          bookRoot + 'zh/preface/index.html',
          ...chapterRoutes.map(route => bookRoot + route + 'index.html'),
        ]);
        check(entry.isDirectory() ? allowedDirs.has(file + '/') : allowedFiles.has(file),
          'Unexpected draft book route: ' + file);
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
