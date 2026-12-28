const find = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const button = (name) => find('[data-action="' + name + '"]');
const edition = document.body.dataset.edition;
const en = document.documentElement.lang === 'en';
const place = 'place.' + edition;
const get = (key) => {
  try {
    return JSON.parse(localStorage.getItem('journey.' + key));
  } catch {
    return null;
  }
};
function set(key, value) {
  try {
    localStorage.setItem('journey.' + key, JSON.stringify(value));
  } catch {}
}
const settings = get('preferences') || { dark: false, size: 19 };
const reader = find('.reading');
let index;
const search = find('#search');
const input = search?.querySelector('input');
const results = search?.querySelector('.results');
const small = matchMedia('(max-width:960px)');
const start = find('[data-start]');
if (start) {
  const updateStart = () => {
    const saved = get(place);
    const note = find('.resume-note');
    const entry = saved && all('a.entry').find((link) => link.dataset.section === saved.slug);
    note.hidden = !entry;
    if (entry) {
      start.href = entry.href + '#resume';
      find('span', start).textContent = en ? 'Continue reading' : '继续阅读';
      note.href = entry.href + '#resume';
      note.textContent = (en ? 'Last read · ' : '上次读到　') + saved.title;
    } else {
      start.href = find('.entry').href;
      find('span', start).textContent = en ? 'Start reading' : '开始阅读';
    }
  };
  window.addEventListener('pageshow', updateStart);
  window.addEventListener('storage', updateStart);
}
const expand = button('expand');
if (expand) {
  const details = all('.chapters details');
  const sync = () => {
    find('span', expand).textContent = details.every((d) => d.open) ? (en ? 'Collapse all' : '全部收起') : (en ? 'Expand all' : '全部展开');
  };
  details.forEach((d) => d.addEventListener('toggle', sync));
  expand.onclick = () => {
    const open = !details.every((d) => d.open);
    details.forEach((d) => {
      d.open = open;
    });
    sync();
  };
}
function theme() {
  document.documentElement.dataset.theme = settings.dark ? 'dark' : 'light';
  const label = en
    ? settings.dark
      ? 'Switch to light mode'
      : 'Switch to dark mode'
    : settings.dark
      ? '切换日间模式'
      : '切换夜间模式';
  button('theme').title = label;
  button('theme').setAttribute('aria-label', label);
}
theme();
button('theme').onclick = () => {
  settings.dark = !settings.dark;
  theme();
  set('preferences', settings);
};

function highlight(text, query) {
  const fragment = document.createDocumentFragment();
  const i = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (i === -1) {
    fragment.append(text);
    return fragment;
  }
  const mark = document.createElement('mark');
  mark.textContent = text.slice(i, i + query.length);
  fragment.append(text.slice(0, i), mark, text.slice(i + query.length));
  return fragment;
}
function updateSearch() {
  const keyword = input.value.trim();
  const q = keyword.toLowerCase();
  const matches = index.filter((p) =>
    [p.group, p.name, p.short, p.excerpt].some((t) => t.toLowerCase().includes(q)),
  );
  const status = find('[role=status]', search);
  status.textContent = q
    ? matches.length
      ? en ? matches.length + (matches.length === 1 ? ' section' : ' sections') : '找到 ' + matches.length + ' 节'
      : en ? 'No results. Try a different search.' : '没有找到相关内容，换个关键词试试。'
    : en ? 'Browse all sections' : '浏览全书目录';
  results.replaceChildren();
  results.scrollTop = 0;
  for (const p of matches) {
    const link = document.createElement('a');
    const chapter = document.createElement('small');
    chapter.append(highlight(p.group, keyword));
    const title = document.createElement('strong');
    title.append(highlight(p.name, keyword));
    link.append(chapter, title);
    const offset = p.excerpt.toLowerCase().indexOf(q);
    if (q && offset >= 0) {
      const snippet = document.createElement('p');
      const begin = Math.max(offset - 18, 0),
        end = offset + q.length + 40;
      snippet.append(
        highlight(
          (begin ? '…' : '') + p.excerpt.slice(begin, end) + (end < p.excerpt.length ? '…' : ''),
          keyword,
        ),
      );
      link.append(snippet);
    }
    link.href = p.url + (q ? '?find=' + encodeURIComponent(keyword) : '');
    link.onclick = () => search.close();
    results.append(link);
  }
}
if (search) {
  button('search').onclick = async () => {
    input.value = '';
    search.showModal();
    input.focus();
    if (index) return updateSearch();
    const status = find('[role=status]', search);
    status.textContent = en ? 'Loading search index…' : '正在加载全书索引…';
    try {
      const response = await fetch(edition + 'search.json');
      if (!response.ok) throw new Error('Search index unavailable');
      index = await response.json();
      updateSearch();
    } catch {
      status.textContent = en ? 'Search failed to load. Close it and try again.' : '加载失败，请关闭搜索后重试。';
    }
  };
  input.oninput = () => {
    if (index) updateSearch();
  };
  find('form', search).onsubmit = (e) => {
    e.preventDefault();
    if (e.submitter && !input.matches(':focus')) search.close();
    else find('a', results)?.click();
  };
  find('form button', search).onclick = (e) => {
    e.preventDefault();
    search.close();
  };
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      search.close();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      find('a', results)?.click();
    }
  });
  search.onclick = (e) => {
    if (e.target === search) search.close();
  };
  document.addEventListener('keydown', (e) => {
    if (search.open || e.altKey || e.isComposing) return;
    if (e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) {
      e.preventDefault();
      button('search').click();
    }
  });
}
if (reader) {
  const side = find('aside');
  const opener = button('menu');
  const popover = find('.popover');
  const article = find('article');
  function sidebar(visible) {
    const drawer = small.matches && visible;
    reader.classList.toggle('drawer', drawer);
    reader.classList.toggle('minimized', !small.matches && !visible);
    find('.scrim').hidden = !drawer;
    opener.setAttribute('aria-expanded', String(visible));
    for (const el of [find('.reader-bar'), find('.leaf'), find('.skip')]) el.inert = drawer;
    if (drawer) button('close').focus();
    else if (small.matches && side.contains(document.activeElement)) opener.focus();
    if (visible) {
      const active = find('[aria-current]', side);
      if (active && active.offsetTop + active.offsetHeight > side.clientHeight)
        side.scrollTop = active.offsetTop - side.clientHeight / 2;
    }
  }
  sidebar(!small.matches);
  small.addEventListener('change', () => sidebar(!small.matches));
  opener.onclick = () => sidebar(opener.getAttribute('aria-expanded') !== 'true');
  button('close').onclick = find('.scrim').onclick = () => sidebar(false);
  function font() {
    document.documentElement.style.setProperty('--read-size', settings.size + 'px');
    find('output').value = settings.size + ' px';
    button('decrease').disabled = settings.size <= 16;
    button('increase').disabled = settings.size >= 25;
  }
  font();
  button('text').onclick = () => {
    popover.hidden = !popover.hidden;
  };
  for (const [name, step] of [
    ['increase', 1],
    ['decrease', -1],
  ])
    button(name).onclick = () => {
      const position = ratio();
      settings.size += step;
      font();
      set('preferences', settings);
      scrollTo(0, maxScroll() * position);
    };
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.popover,[data-action=text]')) popover.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (search?.open || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    if (e.key === 'Escape') {
      if (reader.classList.contains('drawer')) sidebar(false);
      popover.hidden = true;
    }
    if (!popover.hidden || reader.classList.contains('drawer')) return;
    if (e.key === 'ArrowLeft') find('[rel=prev]')?.click();
    if (e.key === 'ArrowRight') find('[rel=next]')?.click();
  });
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const ratio = () => Math.min(1, Math.max(0, scrollY / maxScroll()));
  const progress = find('.progress');
  const pageTitle = find('h1', article).textContent;
  const remember = () => set(place, { slug: reader.dataset.slug, title: pageTitle, ratio: ratio() });
  function initialPosition() {
    const saved = get(place);
    const query = new URLSearchParams(location.search).get('find');
    if (query) {
      const it = document.createTreeWalker(find('.prose'), NodeFilter.SHOW_TEXT);
      let node;
      while ((node = it.nextNode())) {
        if (!node.nodeValue.toLowerCase().includes(query.toLowerCase())) continue;
        node.replaceWith(highlight(node.nodeValue, query));
        find('mark', article).scrollIntoView({ block: 'center' });
        break;
      }
    } else if (location.hash === '#resume' && saved?.slug === reader.dataset.slug)
      scrollTo(0, saved.ratio * maxScroll());
    progress.style.transform = 'scaleX(' + ratio() + ')';
    remember();
  }
  let timer;
  window.addEventListener(
    'scroll',
    () => {
      progress.style.transform = 'scaleX(' + ratio() + ')';
      clearTimeout(timer);
      timer = setTimeout(remember, 140);
    },
    { passive: true },
  );
  window.addEventListener('pagehide', remember);
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) initialPosition();
  });
}
