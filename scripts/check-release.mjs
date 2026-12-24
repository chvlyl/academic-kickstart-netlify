import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const source = process.env.CHASING_DREAMS_ZH;
const route = 'books/my-ai-journey/zh/';
const check = (value, reason) => { if (!value) throw new Error(reason); };
function sections(bytes) {
  const book = JSON.parse(bytes);
  const ids = [book.opening, ...book.chapters.flatMap(ch => ch.sections), book.closing];
  check(ids.length > 2 && ids.every(id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id))
    && new Set(ids).size === ids.length, 'Missing, unsafe or duplicate section ID');
  return ids;
}

// Read only regular, committed blobs. No repository metadata or workflow enters the reader.
function prepare() {
  const git = (...args) => execFileSync('git', ['-C', '.book-input', ...args], { maxBuffer: 32 * 1024 * 1024 });
  const head = git('rev-parse', 'HEAD').toString().trim();
  check(head === git('rev-parse', 'refs/remotes/origin/publish').toString().trim(), 'Wrong release branch');
  const files = new Map();
  for (const line of git('ls-tree', '-r', 'HEAD').toString().trimEnd().split('\n')) {
    const match = /^100644 blob ([a-f0-9]{40})\t(.+)$/.exec(line);
    check(match, 'Unsafe release file type');
    files.set(match[2], match[1]);
  }
  files.delete('.github/workflows/publish.yml');
  function copy(name) {
    const key = 'manuscript/zh/' + name;
    const oid = files.get(key);
    check(oid, 'Missing release file');
    files.delete(key);
    const bytes = git('cat-file', 'blob', oid);
    check(bytes.length, 'Empty release file');
    writeFileSync(join(source, name), bytes, { flag: 'wx' });
    return bytes;
  }
  mkdirSync(source);
  mkdirSync(join(source, 'sections'));
  const ids = sections(copy('book.json'));
  const png = copy('cover.png');
  check(png.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    && png.subarray(-8).toString('hex') === '49454e44ae426082', 'Invalid cover');
  for (const id of ids) {
    const md = copy('sections/' + id + '.md').toString('utf8');
    check(!/<!--|file:\/\/|\/Users\/|\.gitbook\/|\]\(\s*\.\.\//i.test(md), 'Disallowed manuscript markup');
  }
  check(!files.size, 'Unexpected release files');
  console.log('Checked release', head, 'with', ids.length, 'sections');
}

function verify() {
  const ids = sections(readFileSync(join(source, 'book.json')));
  const expected = new Set(['index.html', 'search.json', ...ids.map(id => id + '/index.html')]);
  const prefix = (process.env.PAGES_BASE || '/').replace(/\/$/, '') + '/' + route;
  const search = JSON.parse(readFileSync('dist/' + route + 'search.json'));
  check(search.length === ids.length && ids.every((id, i) => search[i].url === prefix + id + '/'
    && search[i].name && search[i].excerpt?.trim()), 'Search does not match the release');
  function scan(dir) {
    for (const entry of readdirSync(join('dist', dir), { withFileTypes: true })) {
      const file = dir + entry.name;
      const attribution = file === 'icons/README.md' && entry.isFile()
        && readFileSync('dist/' + file).equals(readFileSync('public/' + file));
      check(attribution || (!entry.isSymbolicLink() && !/(^|\/)(?:\.git[^/]*|\.env[^/]*|drafts|manuscript|translation|sections|book\.json|state\.json|glossary)(\/|$)|\.mdx?$|\.map$/i.test(file)),
        'Source file or unsafe path in site output');
      if (entry.isDirectory()) {
        scan(file + '/');
        continue;
      }
      check(entry.isFile(), 'Unexpected output type');
      if (file.startsWith('books/my-ai-journey/')) {
        check(file.startsWith(route) && expected.delete(file.slice(route.length)), 'Unexpected book route');
      }
      const bytes = readFileSync(join('dist', file));
      for (const marker of ['PRIVATE_CANARY', 'manuscript/zh/', 'manuscript/en/', 'translation/state.json',
        'translation/glossary.md', '.book-input/', '/Users/', '/books/my-ai-journey/en/', 'github_pat_']) {
        check(!bytes.includes(marker), 'Private marker or unpublished edition in output');
      }
    }
  }
  scan('');
  check(!expected.size, 'Incomplete reading edition');
  console.log('Verified all routes and search entries for', ids.length, 'sections');
}

try {
  check(source, 'External release required');
  if (process.argv[2] === 'prepare') prepare();
  else if (process.argv[2] === 'verify') verify();
  else throw new Error('Expected prepare or verify');
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Invalid release JSON' : error.message);
  process.exitCode = 1;
}
