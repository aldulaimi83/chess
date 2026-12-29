// Youooo Games — platform shell (home, library, my games)
(function () {
  'use strict';

  const GAMES = [
    { id: 'dumtek-vr', title: 'DUM TEK', cat: 'Arcade', tags: ['VR', 'Hand tracking', 'Rhythm', 'Music'], url: 'dumtek-vr.html', badge: 'New', desc: 'Ride a flying carpet and drum with your bare hands. Hit, slash and clap to five original Arabic electronic tracks on four levels. No controllers: Meta Quest, phone or computer.' },
    { id: 'starcradle-vr', title: 'Starcradle', cat: 'Arcade', tags: ['VR', 'Hand tracking', 'Music', 'All ages'], url: 'starcradle-vr.html', badge: 'New', desc: 'Five strings of light between your ten fingers. Bounce sleepy stars home, wake five giants made of night sky, and hear the song you played. New: a music room with a piano, drum set and xylophone you play with your bare hands. Bare hands on Meta Quest, or try it on a phone or computer.' },
    { id: 'iq-challenge', title: 'IQ Challenge', cat: 'Puzzle', tags: ['Brain test', 'Arabic & English', 'Challenge friends'], url: 'iq-challenge.html', badge: 'New', desc: '30 puzzles in 20 minutes, like a real IQ test: patterns, numbers, shapes, logic and memory. Free results right away, a picture to share, and a link to challenge a friend. English and Arabic.' },
    { id: 'primal-fear-vr', title: 'Primal Fear VR', cat: 'Adventure', tags: ['Multiplayer', 'VR', 'Horror', 'Online'], url: 'primal-fear-vr.html', badge: 'New', desc: 'Run and climb with your hands while five creatures hunt you by sight and sound. Story, escape, survival, infection and hide and seek, alone or with up to 8 players. Play on Meta Quest, phone or computer.' },
    { id: 'cluck-climb', title: 'Cluck Climb', cat: 'Platformer', tags: ['Multiplayer', 'VR', 'Online'], url: 'cluck-climb.html', badge: 'New', desc: 'Run with your arms, climb the farm, shape-shift into 5 animals and egg-fight with up to 8 players in 3 worlds. Play on Meta Quest, phone or computer.' },
    { id: 'ink-riot', title: 'INK RIOT', cat: 'Arcade', tags: ['Fighting', 'Daily'], url: 'ink-riot.html', badge: 'New', desc: 'Fast stickman fighting in a torn-up notebook city. Parry, draw ink blades and walls, throw enemies into the shredder, beat 5 bosses and the Daily Riot.' },
    { id: 'domino', title: 'Dominoes', cat: 'Strategy', tags: ['Up to 4 Players', 'Online', 'vs Computer'], url: 'domino.html', badge: 'New', desc: 'Dominoes for up to 4 players. Create a room, invite friends with a link, or play the computer. Teams or solo.' },
    { id: 'stickman-odyssey', title: 'Stickman Odyssey', cat: 'Platformer', tags: ['Adventure', 'Yo-yo'], url: 'stickman-odyssey.html', badge: 'New', desc: '20 levels, 5 bosses and sneaky trap floors. Swing with the yo-yo, whistle to reveal secret paths.' },
    { id: 'stickman-math', title: 'Stickman Math Quest', cat: 'Platformer', tags: ['Action', 'Math'], url: 'stickman-math.html', badge: 'New', desc: 'Run, punch and dash through a world made of numbers. Fight Pi, Plus, Infinity and other math symbols, grab them and throw them at the right answer.' },
    { id: 'chess', title: 'Chess', cat: 'Strategy', tags: ['vs Computer', '2 Players', 'Online'], url: 'chess.html', badge: 'Online', desc: 'Full-rules chess against the computer, a friend on the same device, or a friend anywhere in the world with an online room code.' },
    { id: 'juice-rush', title: 'Juice Rush', cat: 'Arcade', tags: ['Slice', 'Phone'], url: 'juice-rush.html', badge: 'New', desc: 'Swipe to slice flying fruit, chain combos, dodge bombs. Daily challenges and unlockable blades.' },
    { id: 'merge-fruit', title: 'Merge Fruit', cat: 'Puzzle', tags: ['Physics', 'Relaxing'], url: 'merge-fruit.html', badge: 'New', desc: 'Drop fruit into the jar, merge matching pairs, and grow all the way to a watermelon.' },
    { id: 'gems-crush', title: 'Gems Crush', cat: 'Puzzle', tags: ['Match-3', 'Levels'], url: 'gems-crush.html', badge: 'New', desc: 'Hundreds of match-3 levels with jelly, crates, ice and acorns, giant special combos, daily gifts and star chests.' },
    { id: 'mesopotamia-mahjong', title: 'Mesopotamia Mahjong', cat: 'Puzzle', tags: ['Mahjong', 'Campaign'], url: 'mesopotamia-mahjong.html', desc: 'Match ancient clay tablets across 300 levels and 15 layouts, plus a daily challenge.' },
    { id: 'snake', title: 'Snake', cat: 'Arcade', tags: ['Classic', 'Speed'], url: 'snake.html', badge: 'New', desc: 'The classic. Eat apples, grab golden bonuses and don\'t bite your tail.' },
    { id: 'checkers', title: 'Checkers', cat: 'Strategy', tags: ['vs Computer', '2 Players', 'Online'], url: 'checkers.html', badge: 'Online', desc: 'Classic checkers with forced captures, multi-jumps and kings. Play the computer, or create an online room and play a friend anywhere.' },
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

  const SHOP = 'https://stickman-math-quest-shop.printify.me/products';
  const shell = inner => `
    <a class="skip-link" href="#main">Skip to games</a>
    <header class="topbar">
      <a class="brand" href="index.html" aria-label="Youooo Games home"><span class="brand-mark">Y</span><span>Youooo <b>Games</b></span></a>
      <nav class="nav" aria-label="Main">
        <a href="index.html"${page === 'home' ? ' aria-current="page"' : ''}>Home</a>
        <a href="games.html"${page === 'games' ? ' aria-current="page"' : ''}>All Games</a>
        <a href="dashboard.html"${page === 'dashboard' ? ' aria-current="page"' : ''}>My Games</a>
        <a class="nav-shop" href="${SHOP}" target="_blank" rel="noopener">🛒 Shop</a>
      </nav>
      <form class="search" role="search" action="games.html"><input type="search" name="q" placeholder="Search games" aria-label="Search games" data-search autocomplete="off"></form>
      <button class="menu-button" type="button" data-menu aria-label="Open menu" aria-expanded="false">☰</button>
    </header>
    <main class="main" id="main">${inner}</main>
    <footer class="footer">
      <span>© ${new Date().getFullYear()} Youooo Games · Free browser games, no downloads.</span>
      <nav aria-label="Footer"><a href="games.html">All games</a><a href="dashboard.html">My games</a><a href="${SHOP}" target="_blank" rel="noopener">Merch shop</a><a href="https://youooo.com">youooo.com</a><a href="https://quran.youooo.com">Quran Reader</a></nav>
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
      <a class="shop-banner" href="${SHOP}" target="_blank" rel="noopener">
        <img src="thumbs/shop-merch.webp" alt="Youooo Games t-shirts and hat" width="1200" height="720" loading="lazy">
        <div class="shop-copy">
          <span class="eyebrow">New · Official merch</span>
          <h2>Wear your favorite games</h2>
          <p>Stickman t-shirts, embroidered caps, mugs and hoodies, printed on demand and shipped to your door.</p>
          <span class="btn big">🛒 Visit the shop</span>
        </div>
      </a>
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
