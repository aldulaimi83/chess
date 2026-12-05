// Youooo Games — platform shell (home, library, my games)
(function () {
  'use strict';

  const GAMES = [
    { id: 'stickman-odyssey', title: 'Stickman Odyssey', cat: 'Platformer', tags: ['Adventure', 'Yo-yo'], url: 'stickman-odyssey.html', desc: 'Explore five connected worlds with a yo-yo and a whistle, collect artifacts and find the treasure room.' },
    { id: 'chess', title: 'Chess', cat: 'Strategy', tags: ['vs Computer', '2 Players'], url: 'chess.html', badge: 'New', desc: 'Full-rules chess against the computer on Easy, Medium or Hard, or against a friend on the same device.' },
    { id: 'merge-fruit', title: 'Merge Fruit', cat: 'Puzzle', tags: ['Physics', 'Relaxing'], url: 'merge-fruit.html', badge: 'New', desc: 'Drop fruit into the jar, merge matching pairs, and grow all the way to a watermelon.' },
    { id: 'stickman-arena', title: 'Stickman Arena', cat: 'Platformer', tags: ['Action', 'Waves'], url: 'stickman-arena.html', desc: 'Fight waves of challengers, collect coins and unlock new weapons in the arena.' },
    { id: 'gems-crush', title: 'Gems Crush', cat: 'Puzzle', tags: ['Match-3', 'Levels'], url: 'gems-crush.html', badge: 'New', desc: 'Swap gems, build line blasts, bombs and rainbow gems, and beat each level\'s goal.' },
    { id: 'stickman-smart-escape', title: 'Stickman Smart Escape', cat: 'Platformer', tags: ['Puzzle', 'Traps'], url: 'stickman-smart-escape.html', desc: 'Twenty trap-filled chambers. Find the key, read the tricks and reach the exit.' },
    { id: 'mesopotamia-mahjong', title: 'Mesopotamia Mahjong', cat: 'Puzzle', tags: ['Mahjong', 'Campaign'], url: 'mesopotamia-mahjong.html', desc: 'Match ancient clay tablets across handcrafted layouts and a daily challenge.' },
    { id: 'snake', title: 'Snake', cat: 'Arcade', tags: ['Classic', 'Speed'], url: 'snake.html', badge: 'New', desc: 'The classic. Eat apples, grab golden bonuses and don\'t bite your tail.' },
    { id: 'stickman-maze-run', title: 'Stickman Maze Run', cat: 'Platformer', tags: ['Runner', 'Random'], url: 'stickman-maze-run.html', desc: 'Every run is a new maze of shifting gaps, fake floors and moving traps.' },
    { id: 'checkers', title: 'Checkers', cat: 'Strategy', tags: ['vs Computer', '2 Players'], url: 'checkers.html', badge: 'New', desc: 'Classic checkers with forced captures, multi-jumps and kings. Play the computer or a friend.' },
    { id: 'stickman-escape', title: 'Stickman Escape', cat: 'Platformer', tags: ['30 Levels', 'Classic'], url: 'stickman-escape.html', desc: 'Guide Tamer through thirty chambers, collect coins and reach the final portal.' }
  ];
  GAMES.forEach(g => { g.thumb = `thumbs/${g.id}.webp`; });
  const CATS = ['All', 'Arcade', 'Puzzle', 'Strategy', 'Platformer'];

  const KEY = 'youooo_platform_state_v1';
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { favorites: Array.isArray(v.favorites) ? v.favorites : [], recent: Array.isArray(v.recent) ? v.recent : [], plays: Array.isArray(v.plays) ? v.plays : [], xp: v.xp || 0 }; } catch (e) { return { favorites: [], recent: [], plays: [], xp: 0 }; } };
  let state = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ } };
  const byId = id => GAMES.find(g => g.id === id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const page = document.body.dataset.page || 'home';

  // Game of the day: rotates daily, same for everyone.
  const dayIndex = Math.floor(Date.now() / 86400000);
  const featured = GAMES[dayIndex % GAMES.length];

  // ---------- Components ----------
  const card = g => {
    const fav = state.favorites.includes(g.id);
    return `<div class="card" data-id="${g.id}" data-cat="${g.cat.toLowerCase()}" data-title="${esc((g.title + ' ' + g.tags.join(' ') + ' ' + g.cat).toLowerCase())}">
      <a class="card-link" href="${g.url}" data-play="${g.id}" aria-label="Play ${esc(g.title)}"><div class="card-art">
        <img src="${g.thumb}" alt="" loading="lazy" decoding="async" width="640" height="400">
        ${g.badge ? `<span class="badge">${g.badge}</span>` : ''}
        <span class="card-play" aria-hidden="true"><span>▶</span></span>
      </div>
      <div class="card-info"><h3>${esc(g.title)}</h3><p>${g.cat} · ${g.tags[0]}</p></div></a>
      <button class="fav" type="button" data-fav="${g.id}" aria-pressed="${fav}" aria-label="${fav ? 'Remove ' + esc(g.title) + ' from' : 'Add ' + esc(g.title) + ' to'} favorites">${fav ? '♥' : '♡'}</button>
    </div>`;
  };
  const grid = (list, extra = '') => `<div class="grid ${extra}">${list.map(card).join('')}</div>`;
  const chips = active => `<div class="chips" role="group" aria-label="Filter by category">${CATS.map(c => `<button class="chip" type="button" data-cat-filter="${c.toLowerCase()}" aria-pressed="${c.toLowerCase() === active}">${c}</button>`).join('')}</div>`;

  const shell = inner => `
    <a class="skip-link" href="#main">Skip to games</a>
    <header class="topbar">
      <a class="brand" href="index.html" aria-label="Youooo Games home"><span class="brand-mark">Y</span><span>Youooo <b>Games</b></span></a>
      <nav class="nav" aria-label="Main">
        <a href="index.html"${page === 'home' ? ' aria-current="page"' : ''}>Home</a>
        <a href="games.html"${page === 'games' ? ' aria-current="page"' : ''}>All Games</a>
        <a href="dashboard.html"${page === 'dashboard' ? ' aria-current="page"' : ''}>My Games</a>
      </nav>
      <form class="search" role="search" action="games.html"><input type="search" name="q" placeholder="Search games" aria-label="Search games" data-search autocomplete="off"></form>
      <button class="menu-button" type="button" data-menu aria-label="Open menu" aria-expanded="false">☰</button>
    </header>
    <main class="main" id="main">${inner}</main>
    <footer class="footer">
      <span>© ${new Date().getFullYear()} Youooo Games · Free browser games, no downloads.</span>
      <nav aria-label="Footer"><a href="games.html">All games</a><a href="dashboard.html">My games</a><a href="https://youooo.com">youooo.com</a><a href="https://quran.youooo.com">Quran Reader</a></nav>
    </footer>`;

  // ---------- Pages ----------
  function home() {
    const g = featured, recent = state.recent.map(byId).filter(Boolean);
    return `
      <section class="hero" aria-labelledby="featuredTitle">
        <a class="hero-art" href="${g.url}" data-play="${g.id}" tabindex="-1" aria-hidden="true"><img src="${g.thumb}" alt="" width="640" height="400" fetchpriority="high"></a>
        <div class="hero-copy">
          <span class="eyebrow">Game of the day</span>
          <h1 id="featuredTitle">${esc(g.title)}</h1>
          <p>${esc(g.desc)}</p>
          <div class="tags">${[g.cat, ...g.tags].map(t => `<span class="tag">${t}</span>`).join('')}</div>
          <div class="hero-actions"><a class="btn big" href="${g.url}" data-play="${g.id}">▶ Play now</a><a class="btn ghost" href="games.html">Browse all games</a></div>
        </div>
      </section>
      ${recent.length ? `<section class="section"><div class="section-head"><h2>Continue playing</h2><a class="text-link" href="dashboard.html">My games →</a></div>${grid(recent.slice(0, 6), 'row')}</section>` : ''}
      <section class="section" aria-labelledby="allTitle">
        <div class="section-head"><h2 id="allTitle">All games</h2><span class="count" data-count></span></div>
        ${chips('all')}
        <div style="height:14px"></div>
        <div data-library>${grid(GAMES)}</div>
        <div class="empty" data-empty hidden>No games in this category yet.</div>
      </section>`;
  }
  function library() {
    return `
      <header class="page-title"><h1>All games</h1><p>${GAMES.length} free games. No downloads, no sign-up.</p></header>
      <div class="toolbar">${chips('all')}<button class="chip" type="button" data-fav-only aria-pressed="false">♥ Favorites</button></div>
      <div data-library>${grid(GAMES)}</div>
      <div class="empty" data-empty hidden>No games match. Try a different search.</div>`;
  }
  function mine() {
    const favs = state.favorites.map(byId).filter(Boolean), recent = state.recent.map(byId).filter(Boolean);
    return `
      <header class="page-title"><h1>My games</h1><p>Your favorites and recently played games, saved on this device.</p></header>
      <section class="section"><div class="section-head"><h2>Favorites</h2></div>${favs.length ? grid(favs) : '<div class="empty">Tap the ♡ on any game to save it here.</div>'}</section>
      <section class="section"><div class="section-head"><h2>Recently played</h2></div>${recent.length ? grid(recent) : '<div class="empty">Games you play will show up here. <a class="text-link" href="games.html">Find a game →</a></div>'}</section>
      <section class="section"><div class="section-head"><h2>Try something new</h2></div>${grid(GAMES.filter(g => !state.recent.includes(g.id)).slice(0, 4))}</section>`;
  }

  document.body.innerHTML = shell(page === 'games' ? library() : page === 'dashboard' ? mine() : home()) + '<div class="toast" role="status" data-toast></div>';

  // ---------- Behaviour ----------
  let activeCat = 'all', favOnly = false, query = '';
  const searchInput = document.querySelector('[data-search]');
  const params = new URLSearchParams(location.search);
  if (params.get('q')) { query = params.get('q').toLowerCase().trim(); searchInput.value = params.get('q'); }
  const hashCat = location.hash.replace('#', '').toLowerCase();
  if (CATS.map(c => c.toLowerCase()).includes(hashCat)) activeCat = hashCat;

  function applyFilters() {
    const lib = document.querySelector('[data-library]'); if (!lib) return;
    let shown = 0;
    lib.querySelectorAll('.card').forEach(c => {
      const ok = (activeCat === 'all' || c.dataset.cat === activeCat) && (!favOnly || state.favorites.includes(c.dataset.id)) && (!query || c.dataset.title.includes(query));
      c.hidden = !ok; if (ok) shown++;
    });
    document.querySelectorAll('[data-cat-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.catFilter === activeCat)));
    const empty = document.querySelector('[data-empty]'); if (empty) empty.hidden = shown > 0;
    const count = document.querySelector('[data-count]'); if (count) count.textContent = `${shown} game${shown === 1 ? '' : 's'}`;
  }
  applyFilters();

  searchInput.addEventListener('input', () => {
    query = searchInput.value.toLowerCase().trim();
    if (document.querySelector('[data-library]')) { applyFilters(); const s = document.querySelector('[data-library]').closest('.section') || document.querySelector('[data-library]'); if (page === 'home' && query) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  });
  document.querySelector('.search').addEventListener('submit', e => { if (document.querySelector('[data-library]')) { e.preventDefault(); applyFilters(); } });

  let toastTimer = 0;
  const toast = msg => { const t = document.querySelector('[data-toast]'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1500); };

  document.addEventListener('click', e => {
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.preventDefault(); e.stopPropagation();
      const id = fav.dataset.fav, on = !state.favorites.includes(id);
      state.favorites = on ? [id, ...state.favorites] : state.favorites.filter(x => x !== id); save();
      document.querySelectorAll(`[data-fav="${id}"]`).forEach(b => { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '♥' : '♡'; b.setAttribute('aria-label', `${on ? 'Remove from' : 'Add to'} favorites`); });
      toast(on ? 'Added to favorites' : 'Removed from favorites'); if (favOnly) applyFilters();
      return;
    }
    const chip = e.target.closest('[data-cat-filter]');
    if (chip) { activeCat = chip.dataset.catFilter; history.replaceState(null, '', activeCat === 'all' ? location.pathname + location.search : '#' + activeCat); applyFilters(); return; }
    const fo = e.target.closest('[data-fav-only]');
    if (fo) { favOnly = !favOnly; fo.setAttribute('aria-pressed', String(favOnly)); applyFilters(); return; }
    const play = e.target.closest('[data-play]');
    if (play) { const id = play.dataset.play; state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, 8); save(); }
    const menu = e.target.closest('[data-menu]');
    if (menu) { const open = !document.body.classList.contains('nav-open'); document.body.classList.toggle('nav-open', open); menu.setAttribute('aria-expanded', String(open)); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== searchInput && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); searchInput.focus(); }
    if (e.key === 'Escape') document.body.classList.remove('nav-open');
  });
})();
