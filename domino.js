// Youooo Dominoes: table, setup, rooms and invites. Rules live in domino-engine.js, rooms in party-room.js.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), D = window.Domino, P = window.PartyRoom, TILES = D.TILES;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SAVE = 'youooo_domino_v1';
  const opt = Object.assign({ lang: null, name: '', mode: 'ai', n: 4, teams: true, target: 100, level: 'hard', local: null }, Arcade.store.get(SAVE, {}));
  const save = () => Arcade.store.set(SAVE, opt);
  let lang = opt.lang || (/^ar/.test(navigator.language || '') ? 'ar' : 'en');
  const T = {
    en: { back: '← Games', title: 'Dominoes', scores: 'Scores', newGame: 'New game', invite: 'Invite friends', howH: 'How to play', more: 'More games',
      how: ['Match the number on either open end of the line.', 'The highest double opens the first hand. After that, the last winner opens.', 'With 2 or 3 players you draw from the pile when you’re stuck. With 4, you pass.', 'Empty your hand first and you score every dot the other side still holds.', 'If nobody can play, the lowest hand wins.'],
      vs: 'Computer', online: 'Friends online', players: 'Players', teams: 'Teams 2 v 2', solo: 'Every man for himself', style: 'Play as', target: 'Play to', level: 'Computer level', easy: 'Easy', hard: 'Hard', start: 'Start game',
      name: 'Your name', create: 'Create a room', or: 'Or join with a code', join: 'Join', codeP: 'Code', busy: 'Connecting…', joining: 'Join the table', roomT: 'Your table', roomP: 'Send this link. Friends tap it and sit down.',
      share: 'Share', copy: 'Copy link', copied: 'Link copied. Paste it to your friends', shareText: 'Come play dominoes with me!', botSeat: 'Computer', waitFor: (n) => `Waiting for ${n} to start…`, leave: 'Leave', late: 'Empty seats are played by the computer. A friend can still take one later.', closeP: 'Back to the table',
      yourTurn: 'Your turn', must: 'Your turn: the highest double opens', pick: 'Choose an end', turnOf: (n) => `${n} is playing…`, pass: 'Pass', drew: (n) => `Drew ${n}`, youDrew: (n) => `You had no match and drew ${n}`, youPass: 'No match, you pass', cant: 'That tile doesn’t fit', pile: 'Pile', you: 'You', mate: 'partner', left: (n) => `${n} ${n === 1 ? 'tile' : 'tiles'}`,
      win: (n) => `${n} won the hand`, youWin: 'You won the hand!', weWin: 'Your team won the hand!', blocked: 'Nobody can play', tie: 'Blocked, and it’s a tie', pts: (n) => `+${n}`, next: 'Next hand', match: (n) => `${n} won the game!`, youMatch: 'You won the game!', weMatch: 'Your team won the game!', again: 'Play again', us: 'Your team', them: 'Other team', joined: (n) => `${n} joined`, confirmNew: 'Leave this room?', stay: 'Stay',
      err: { net: 'Couldn’t connect. Check your internet and try again.', code: 'Enter the 5-character room code.', missing: 'Room not found. Check the code with your friend.', full: 'That table is full.' } },
    ar: { back: 'الألعاب', title: 'دومنة', scores: 'النقاط', newGame: 'لعبة جديدة', invite: 'ادعُ أصدقاءك', howH: 'طريقة اللعب', more: 'ألعاب أخرى',
      how: ['طابق الرقم مع أحد طرفي السلسلة.', 'أعلى دبل يفتح الجولة الأولى، وبعدها يفتح الفائز بالجولة السابقة.', 'مع لاعبين أو ثلاثة تسحب من الكومة إذا لم تجد قطعة مناسبة. ومع أربعة تمرّر الدور.', 'من تنتهي قطعه أولاً يأخذ نقاط كل القطع الباقية عند الخصم.', 'إذا انغلق اللعب يفوز صاحب أقل نقاط في اليد.'],
      vs: 'ضد الكمبيوتر', online: 'مع الأصدقاء', players: 'عدد اللاعبين', teams: 'فريقان ٢ ضد ٢', solo: 'كل واحد لنفسه', style: 'نظام اللعب', target: 'اللعب إلى', level: 'مستوى الكمبيوتر', easy: 'سهل', hard: 'صعب', start: 'ابدأ اللعب',
      name: 'اسمك', create: 'أنشئ غرفة', or: 'أو ادخل برمز الغرفة', join: 'دخول', codeP: 'الرمز', busy: 'جارٍ الاتصال…', joining: 'انضم إلى الطاولة', roomT: 'طاولتك', roomP: 'أرسل هذا الرابط، ويضغط عليه أصدقاؤك للدخول.',
      share: 'مشاركة', copy: 'انسخ الرابط', copied: 'تم نسخ الرابط. أرسله إلى أصدقائك', shareText: 'تعال العب دومنة وياي!', botSeat: 'كمبيوتر', waitFor: (n) => `بانتظار ${n} لبدء اللعب…`, leave: 'خروج', late: 'الكمبيوتر يلعب في المقاعد الفارغة، ويمكن لصديقك أن يأخذ مقعداً لاحقاً.', closeP: 'رجوع إلى الطاولة',
      yourTurn: 'دورك', must: 'دورك: أعلى دبل يفتح اللعب', pick: 'اختر الطرف', turnOf: (n) => `الدور عند ${n}…`, pass: 'باص', drew: (n) => `سحب ${n}`, youDrew: (n) => `لم تجد قطعة مناسبة فسحبت ${n}`, youPass: 'لا توجد قطعة مناسبة، مرّ دورك', cant: 'هذه القطعة لا تناسب', pile: 'الكومة', you: 'أنت', mate: 'شريكك', left: (n) => `القطع: ${n}`,
      win: (n) => `${n} فاز بالجولة`, youWin: 'فزت بالجولة!', weWin: 'فريقك فاز بالجولة!', blocked: 'انغلق اللعب', tie: 'انغلق اللعب بالتعادل', pts: (n) => `+${n}`, next: 'الجولة التالية', match: (n) => `${n} فاز باللعبة!`, youMatch: 'فزت باللعبة!', weMatch: 'فريقك فاز باللعبة!', again: 'العب مرة أخرى', us: 'فريقك', them: 'الفريق الآخر', joined: (n) => `انضم ${n}`, confirmNew: 'هل تريد الخروج من الغرفة؟', stay: 'البقاء',
      err: { net: 'تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.', code: 'اكتب رمز الغرفة المكوّن من 5 خانات.', missing: 'لم نجد الغرفة. تأكد من الرمز.', full: 'الطاولة مكتملة.' } }
  };
  const t = (k) => T[lang][k];
  const BOTS = { en: ['', 'Salim', 'Abbas', 'Nadia'], ar: ['', 'سليم', 'عباس', 'نادية'] };

  // ---------- State ----------
  let G = null, log = [], me = 0, room = null, key = '', sel = null, changed = 0, sentAt = 0, shown = '', panelKey = '', sawStep = -1, timers = [], lobbyIds = null, peek = false, handHtml = '';
  const ov = $('overlay');
  const panel = (k, html) => { if (html === null) { panelKey = ''; Arcade.overlay(ov, null); return; } if (panelKey === k + html) return; panelKey = k + html; Arcade.overlay(ov, html); };
  const isPanel = (k) => panelKey.startsWith(k);
  const seatId = (s) => (room ? room.seats[s] : s === 0 ? 'me' : 'bot');
  const nameOf = (s) => { if (s === me) return t('you'); if (room) { const id = seatId(s); return id === 'bot' ? `${t('botSeat')} ${s + 1}` : room.nameOf(id) || '?'; } return BOTS[lang][s]; };
  const sideName = (i) => (G.teams ? (i === G.side(me) ? t('us') : t('them')) : nameOf(i));

  // ---------- Tiles ----------
  const PIP = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
  const INK = ['', '#1c5fbd', '#1d7a3a', '#b3261e', '#5b2a86', '#a8560a', '#16181d'];
  const half = (v, x, y, horiz) => PIP[v].map(([a, b]) => `<circle cx="${(x + (horiz ? b : a) * .26).toFixed(2)}" cy="${(y + (horiz ? a : b) * .26).toFixed(2)}" r=".105" fill="${INK[v]}"/>`).join('');
  function tile(x1, y1, v1, x2, y2, v2, cls) { // two unit squares centred on (x1,y1) and (x2,y2)
    const h = Math.abs(x2 - x1) > .1, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, w = h ? 1.92 : .94, H = h ? .94 : 1.92;
    return `<g class="${cls || ''}"><rect x="${cx - w / 2}" y="${cy - H / 2 + .06}" width="${w}" height="${H}" rx=".16" fill="#a08a5e"/><rect x="${cx - w / 2}" y="${cy - H / 2}" width="${w}" height="${H}" rx=".16" fill="#fffaec" stroke="#d8c79c" stroke-width=".03"/><path d="${h ? `M${cx} ${cy - .36}V${cy + .36}` : `M${cx - .36} ${cy}H${cx + .36}`}" stroke="#b9a678" stroke-width=".05"/><circle cx="${cx}" cy="${cy}" r=".075" fill="#c79a2e"/>${half(v1, x1, y1, h)}${half(v2, x2, y2, h)}</g>`;
  }
  const upright = (id) => `<svg viewBox="-.5 -.5 1 2.06" aria-hidden="true">${tile(0, 0, TILES[id][0], 0, 1, TILES[id][1])}</svg>`;

  // Walk one arm of the line, turning at the edges. flip mirrors it through the centre.
  function arm(items, x0, HW, flip) {
    const out = []; let x = x0, y = 0, dir = 1, prevDouble = x0 < .75, corner = false;
    const put = (x1, y1, x2, y2, it) => out.push(flip ? { x1: -x1, y1: -y1, x2: -x2, y2: -y2, ...it } : { x1, y1, x2, y2, ...it });
    items.forEach((it) => {
      const dbl = it.n === it.f && !corner, len = dbl ? 1 : 2;
      if (dir * x + len > HW && !corner) { // turn: one upright tile, then run back the other way
        const cx = x - dir * .5, top = y + (prevDouble ? 1 : .5);
        put(cx, top + .5, cx, top + 1.5, it); y = top + 1.5; x = cx - dir * .5; dir = -dir; prevDouble = false; corner = true; return;
      }
      corner = false;
      if (dbl) { put(x + dir * .5, y - .5, x + dir * .5, y + .5, it); x += dir; } else { put(x + dir * .5, y, x + dir * 1.5, y, it); x += dir * 2; }
      prevDouble = dbl;
    });
    return out;
  }
  function boardSvg() {
    const box = $('board'), W = box.clientWidth || 340, H = box.clientHeight || 300;
    if (!G || !G.chain.length) return `<svg viewBox="0 0 ${W} ${H}"></svg>`;
    const c = G.chain, k = c.findIndex((q) => q.t === G.first), f = c[k], fd = f.a === f.b;
    const right = c.slice(k + 1).map((q) => ({ t: q.t, n: q.a, f: q.b })), left = c.slice(0, k).reverse().map((q) => ({ t: q.t, n: q.b, f: q.a }));
    const ends = sel !== null ? G.options(me, sel) : [];
    if (ends.length > 1) { const s = TILES[sel]; const g = (e) => { const n = G.ends[e]; return { spot: e ? 'R' : 'L', n, f: s[0] === n ? s[1] : s[0] }; }; right.push(g(1)); left.push(g(0)); }
    let best = null;
    for (let HW = 3; HW <= 14; HW += .5) {
      const x0 = fd ? .5 : 1, all = [fd ? { x1: 0, y1: -.5, x2: 0, y2: .5, t: f.t, n: f.a, f: f.b } : { x1: -.5, y1: 0, x2: .5, y2: 0, t: f.t, n: f.a, f: f.b }, ...arm(right, x0, HW, false), ...arm(left, x0, HW, true)];
      const xs = all.flatMap((q) => [q.x1, q.x2]), ys = all.flatMap((q) => [q.y1, q.y2]);
      const b = { x: Math.min(...xs) - .75, y: Math.min(...ys) - .75, X: Math.max(...xs) + .75, Y: Math.max(...ys) + .75 }, u = Math.min(W / (b.X - b.x), H / (b.Y - b.y), W > 600 ? 46 : 38);
      if (!best || u > best.u * 1.02) best = { u, b, all };
    }
    const { u, b, all } = best, vw = W / u, vh = H / u, cx = (b.x + b.X) / 2, cy = (b.y + b.Y) / 2;
    return `<svg viewBox="${cx - vw / 2} ${cy - vh / 2} ${vw} ${vh}">${all.map((q) => q.spot
      ? `<g class="dm-spot" data-e="${q.spot}" role="button" tabindex="0" aria-label="${q.n}"><rect x="${Math.min(q.x1, q.x2) - .5}" y="${Math.min(q.y1, q.y2) - .5}" width="${Math.abs(q.x2 - q.x1) + 1}" height="${Math.abs(q.y2 - q.y1) + 1}" rx=".2" fill="#ffd34d" fill-opacity=".3" stroke="#ffd34d" stroke-width=".09"/></g>`
      : tile(q.x1, q.y1, q.n, q.x2, q.y2, q.f, q.t === G.last && G.step !== sawStep ? 'dm-new' : '')).join('')}</svg>`;
  }

  // ---------- Drawing the table ----------
  function render() {
    $('inviteBtn').hidden = !(room && room.start && room.seats.includes('bot'));
    if (!G) { $('board').innerHTML = $('plates').innerHTML = $('hand').innerHTML = $('scores').innerHTML = ''; $('say').textContent = ''; return; }
    const ev = G.events.filter((e) => e.step === G.step), order = Array.from({ length: G.n - 1 }, (_, i) => (me + 1 + i) % G.n);
    $('plates').innerHTML = order.map((s) => {
      const e = ev.filter((q) => q.s === s).pop(), away = room && seatId(s) !== 'bot' && !room.online(seatId(s));
      return `<div class="dm-plate${G.teams && s % 2 === me % 2 ? ' mate' : ''}${G.phase === 'play' && G.turn === s ? ' turn' : ''}${away ? ' away' : ''}"><b>${esc(nameOf(s))}</b><small>${G.teams && s % 2 === me % 2 ? `${t('mate')} · ` : ''}${t('left')(G.hands[s].length)}</small>${e ? `<span class="dm-bubble">${e.pass ? t('pass') : t('drew')(e.drew)}</span>` : ''}</div>`;
    }).join('');
    $('board').innerHTML = boardSvg();
    const mine = G.phase === 'play' && G.turn === me, h = G.hands[me];
    $('hand').className = 'dm-hand' + (h.length > 7 ? ' many' : '');
    const hh = h.map((id) => { const ok = mine && G.options(me, id).length; return `<button type="button" data-t="${id}" class="${ok ? 'ok' : mine ? 'no' : ''}${sel === id ? ' sel' : ''}" aria-label="${TILES[id].join('-')}">${upright(id)}</button>`; }).join('');
    if ($('hand').innerHTML === '' || hh !== handHtml) { handHtml = hh; $('hand').innerHTML = hh; } // keep the buttons in place so a background refresh can't swallow a tap
    const own = ev.filter((q) => q.s === me).pop();
    $('say').textContent = (G.phase !== 'play' ? '' : mine ? (sel !== null ? t('pick') : own && own.drew ? t('youDrew')(own.drew) : G.must !== null ? t('must') : t('yourTurn')) : own && own.pass ? t('youPass') : t('turnOf')(nameOf(G.turn))) + (G.n < 4 && G.phase === 'play' ? ` · ${t('pile')}: ${G.pile.length}` : '');
    $('scores').innerHTML = G.scores.map((v, i) => `<div class="dm-score"><span>${esc(sideName(i))}</span><b dir="ltr">${v} / ${G.target}</b></div>`).join('');
    if (G.step !== sawStep) { if (sawStep >= 0) { Arcade.play(ev.some((q) => q.pass) ? 'bad' : 'capture'); } if (mine && sawStep >= 0) setTimeout(() => Arcade.play('tap'), 220); sawStep = G.step; }
  }
  function result() {
    const r = G.result, over = G.phase === 'match', w = r.win, ours = w >= 0 && G.side(w) === G.side(me);
    const head = w < 0 ? t('tie') : over ? (ours ? t(G.teams ? 'weMatch' : 'youMatch') : t('match')(G.teams ? t('them') : nameOf(w))) : ours ? t(G.teams ? 'weWin' : 'youWin') : t('win')(G.teams ? t('them') : nameOf(w));
    panel('result', `<h2>${esc(head)}</h2>${r.blocked && w >= 0 ? `<p style="margin:0">${t('blocked')}</p>` : ''}<div class="ag-big" dir="ltr">${t('pts')(r.pts)}</div>
      <div class="dm-left">${G.hands.map((h, s) => `<div><span>${esc(nameOf(s))}</span><span class="tl">${h.map(upright).join('')}</span><span>${r.left[s]}</span></div>`).join('')}</div>
      <div style="margin-bottom:16px">${G.scores.map((v, i) => `<div class="dm-score"><span>${esc(sideName(i))}</span><b dir="ltr">${v} / ${G.target}</b></div>`).join('')}</div>
      <div class="ag-actions"><button class="ag-btn" type="button" data-act="next">${t(over ? 'again' : 'next')}</button></div>`);
  }

  // ---------- Game flow ----------
  function after() { // call whenever the log has moved on
    sel = null; changed = Date.now(); timers.forEach(clearTimeout); timers = [];
    if (G.phase === 'play') { if (isPanel('result')) panel('', null); render(); if (!room) timers.push(setTimeout(botMove, G.events.some((e) => e.step === G.step) ? 1500 : 950)); return; }
    render(); const id = `${key}/${log.length}`;
    if (shown !== id) { shown = id; timers.push(setTimeout(() => { const ours = G.result.win >= 0 && G.side(G.result.win) === G.side(me); Arcade.play(ours ? 'win' : 'over'); result(); }, 1100)); if (G.phase === 'match' && window.ytrack) window.ytrack('match-done'); }
  }
  function act(m) {
    if (room) { const i = room.moves.length; if (i !== log.length) return; sentAt = Date.now(); room.send(i, m); return; }
    if (!G.apply(m)) return; log.push(m); opt.local = { seed: key, cfg: cfgOf(G), log }; save(); after();
  }
  const cfgOf = (g) => ({ n: g.n, teams: g.teams, target: g.target });
  function botMove() { if (!room && G && G.phase === 'play' && G.turn !== me) act(D.bot(G, opt.level)); }
  function startLocal(saved) {
    room = null; me = 0; key = saved ? saved.seed : Math.floor(Math.random() * 1e9); sawStep = -1; shown = '';
    G = D.create(key, saved ? saved.cfg : { n: opt.n, teams: opt.teams, target: opt.target }); log = [];
    if (saved) saved.log.forEach((m) => { if (G.apply(m)) log.push(m); }); else { opt.local = null; save(); Arcade.recordPlay('domino'); }
    panel('', null); after();
  }
  // Online: rebuild from the shared log.
  function sync() {
    if (!room || !room.data) return;
    if (!room.start) { G = null; lobby(); return; }
    const st = room.start, mv = room.moves, k = `${room.code}:${st.seed}`;
    me = Math.max(0, room.seats.indexOf(room.pid));
    const same = k === key && G && mv.length >= log.length && log.every((m, i) => m === mv[i]);
    if (!same) { if (k !== key) { Arcade.recordPlay('domino'); shown = ''; } key = k; G = D.create(st.seed, st.cfg); log = []; sawStep = -1; panel('', null); }
    const fresh = mv.slice(log.length); fresh.forEach((m) => { G.apply(m); log.push(m); });
    const ids = room.seats.join(); if (lobbyIds && lobbyIds !== ids) room.seats.forEach((id) => { if (id !== 'bot' && id !== room.pid && !lobbyIds.includes(id)) Arcade.toast(t('joined')(room.nameOf(id))); });
    lobbyIds = ids;
    if (!same || fresh.length) after(); else if (sel === null) render();
    if (peek) lobby(true);
  }
  setInterval(() => { // one player's browser moves for the computer and for anyone who dropped out
    if (!room || !room.data) return;
    if (!room.start) return;
    if (!G || G.phase !== 'play' || !room.leader || room.moves.length !== log.length) return;
    const id = seatId(G.turn); if (id !== 'bot' && room.online(id)) return;
    if (Date.now() - changed > (G.events.some((e) => e.step === G.step) ? 1700 : 1100) && Date.now() - sentAt > 900) act(D.bot(G, 'hard'));
  }, 250);

  // ---------- Setup, lobby, invites ----------
  const seg = (k, list, v) => `<div class="ag-seg">${list.map(([id, label]) => `<button type="button" data-set="${k}" data-v="${id}" aria-pressed="${String(v) === String(id)}">${label}</button>`).join('')}</div>`;
  const rulesHtml = (min) => `<span class="dm-lab">${t('players')}</span>${seg('n', [2, 3, 4].filter((n) => n >= min).map((n) => [n, n]), opt.n)}${opt.n === 4 ? `<span class="dm-lab">${t('style')}</span>${seg('teams', [[true, t('teams')], [false, t('solo')]], opt.teams)}` : ''}<span class="dm-lab">${t('target')}</span>${seg('target', [[50, 50], [100, 100], [150, 150]], opt.target)}`;
  const nameBox = () => `<label class="dm-lab" for="nm">${t('name')}</label><input class="dm-in" id="nm" maxlength="14" autocomplete="nickname" value="${esc(opt.name)}">`;
  function setup() {
    const on = opt.mode === 'online';
    panel('setup', `<h2>${t('title')}</h2>${seg('mode', [['ai', t('vs')], ['online', t('online')]], opt.mode)}${on
      ? `${nameBox()}<div class="ag-actions"><button class="ag-btn" type="button" data-act="create">${t('create')}</button></div><label class="dm-lab" for="code" style="margin-top:20px">${t('or')}</label><div class="dm-code"><input class="dm-in" id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${t('codeP')}"><button class="ag-btn ghost" type="button" data-act="join">${t('join')}</button></div><p class="dm-err" id="err" role="alert"></p>`
      : `${rulesHtml(2)}<span class="dm-lab">${t('level')}</span>${seg('level', [['easy', t('easy')], ['hard', t('hard')]], opt.level)}<div class="ag-actions"><button class="ag-btn" type="button" data-act="start">${t('start')}</button></div>`}${G ? `<div class="ag-actions" style="margin-top:12px"><button class="ag-btn ghost" type="button" data-act="close">${t('closeP')}</button></div>` : ''}`);
  }
  const invited = (code) => panel('invited', `<h2>${t('joining')}</h2><div class="dm-big">${esc(code)}</div>${nameBox()}<div class="ag-actions"><button class="ag-btn" type="button" data-act="join" data-code="${esc(code)}">${t('join')}</button></div><p class="dm-err" id="err" role="alert"></p>`);
  function shareHtml() {
    const link = room.link(), L = encodeURIComponent(link), text = encodeURIComponent(`${t('shareText')} ${link}`), phone = matchMedia('(pointer: coarse)').matches;
    return `<div class="dm-share">${navigator.share ? `<button type="button" data-act="share">${t('share')}</button>` : ''}<a class="wa" href="https://wa.me/?text=${text}" target="_blank" rel="noopener">WhatsApp</a>${phone ? `<a class="ms" href="fb-messenger://share/?link=${L}">Messenger</a>` : ''}<a class="fb" href="https://www.facebook.com/sharer/sharer.php?u=${L}" target="_blank" rel="noopener">Facebook</a><button type="button" data-act="copy">${t('copy')}</button></div>`;
  }
  function lobby(running) {
    const ps = running ? room.seats.map((id) => ({ id, name: id === 'bot' ? '' : room.nameOf(id) })) : room.players, lead = room.leader;
    const ids = ps.map((p) => p.id).join(); if (!running) { if (lobbyIds !== null && ps.length > lobbyIds.split(',').length) Arcade.play('level'); lobbyIds = ids; if (opt.n < ps.length) opt.n = Math.min(4, ps.length); }
    const n = running ? G.n : lead ? opt.n : Math.max(4, ps.length), seats = Array.from({ length: n }, (_, i) => ps[i]);
    panel('lobby', `<h2>${t('roomT')}</h2><p style="margin-bottom:6px">${t('roomP')}</p><div class="dm-big">${room.code}</div>${shareHtml()}
      <div class="dm-seats">${seats.map((p) => (p && p.id !== 'bot' ? `<div>${esc(p.name)}${p.id === room.pid ? ` (${t('you')})` : ''}</div>` : `<div class="bot">${lead || running ? t('botSeat') : '…'}</div>`)).join('')}</div>
      ${running ? '' : lead ? rulesHtml(Math.max(2, ps.length)) : `<p class="or-wait">${esc(t('waitFor')(ps[0] ? ps[0].name : '…'))}</p>`}${lead || running ? `<p style="font-size:.85rem">${t('late')}</p>` : ''}
      <div class="ag-actions">${running ? `<button class="ag-btn" type="button" data-act="close">${t('closeP')}</button>` : `${lead ? `<button class="ag-btn" type="button" data-act="begin">${t('start')}</button>` : ''}<button class="ag-btn ghost" type="button" data-act="leave">${t('leave')}</button>`}</div>`);
  }
  function enter(r) { timers.forEach(clearTimeout); room = r; G = null; log = []; key = ''; lobbyIds = null; peek = false; render(); panel('wait', `<h2>${t('busy')}</h2>`); r.onUpdate(sync); }
  async function connect(btn, fn) {
    const inp = $('nm'), label = btn.textContent; opt.name = (inp.value.trim() || (lang === 'ar' ? 'لاعب' : 'Player')).slice(0, 14); save();
    btn.disabled = true; btn.textContent = t('busy');
    try { enter(await fn(opt.name)); } catch (e) { const el = $('err'); if (el) el.textContent = t('err')[e.code] || t('err').net; btn.disabled = false; btn.textContent = label; }
  }
  function leaveRoom() { if (room) room.leave(); room = null; G = null; peek = false; render(); setup(); }
  function menu() { if (room) panel('leave', `<h2>${t('confirmNew')}</h2><div class="ag-actions"><button class="ag-btn" type="button" data-act="close">${t('stay')}</button><button class="ag-btn ghost" type="button" data-act="leave">${t('leave')}</button></div>`); else setup(); }

  ov.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.set) {
      const v = b.dataset.v, k = b.dataset.set; const nm = $('nm'); if (nm) opt.name = nm.value.trim().slice(0, 14);
      opt[k] = v === 'true' ? true : v === 'false' ? false : isNaN(v) ? v : +v; save(); Arcade.play('tap'); if (room) lobby(); else setup(); return;
    }
    const a = b.dataset.act;
    if (a === 'start') startLocal();
    if (a === 'next' && G && G.phase !== 'play') { panel('', null); act('N'); }
    if (a === 'create') connect(b, (n) => P.create('domino', n));
    if (a === 'join') { const c = b.dataset.code || $('code').value; connect(b, (n) => P.join('domino', c, n)); }
    if (a === 'begin') { b.disabled = true; const ids = room.players.map((p) => p.id).slice(0, opt.n); while (ids.length < opt.n) ids.push('bot'); room.begin({ n: opt.n, teams: opt.n === 4 && opt.teams, target: opt.target }, ids, Math.floor(Math.random() * 1e9)).catch(() => { b.disabled = false; Arcade.toast(t('err').net); }); }
    if (a === 'leave') leaveRoom();
    if (a === 'close') { peek = false; panel('', null); if (room && !room.start) lobby(); else if (G && G.phase !== 'play') result(); }
    if (a === 'copy') { try { await navigator.clipboard.writeText(`${t('shareText')} ${room.link()}`); Arcade.toast(t('copied')); } catch (x) { Arcade.toast(room.link()); } }
    if (a === 'share') navigator.share({ title: t('title'), text: t('shareText'), url: room.link() }).catch(() => {});
  });
  ov.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const b = ov.querySelector(e.target.id === 'code' ? '[data-act=join]' : '[data-act=create],[data-act=join]'); if (b) b.click(); } });
  $('hand').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !G || G.phase !== 'play' || G.turn !== me) return;
    const id = +b.dataset.t, o = G.options(me, id); if (!o.length) { Arcade.toast(t('cant')); Arcade.play('bad'); return; }
    if (o.length === 1 || G.ends[0] === G.ends[1]) return act(`${id}:${o[0]}`);
    sel = sel === id ? null : id; Arcade.play('tap'); render();
  });
  const spot = (e) => { const s = e.target.closest('.dm-spot'); if (s && sel !== null) act(`${sel}:${s.dataset.e}`); };
  $('board').addEventListener('click', spot); $('board').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spot(e); } });
  $('menuBtn').addEventListener('click', menu); $('newBtn').addEventListener('click', () => { menu(); $('stage').scrollIntoView({ block: 'center' }); });
  $('inviteBtn').addEventListener('click', () => { peek = true; lobby(true); $('stage').scrollIntoView({ block: 'center' }); });
  function applyLang() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach((e) => { if (!e.closest('#hand')) e.textContent = t(e.dataset.t); });
    $('how').innerHTML = t('how').map((x) => `<li>${x}</li>`).join(''); $('langBtn').textContent = lang === 'ar' ? 'EN' : 'ع'; $('langBtn').setAttribute('aria-label', lang === 'ar' ? 'English' : 'العربية'); $('menuBtn').setAttribute('aria-label', t('newGame'));
  }
  $('langBtn').addEventListener('click', () => {
    const was = panelKey.split('<')[0], code = (ov.querySelector('[data-code]') || { dataset: {} }).dataset.code; lang = lang === 'ar' ? 'en' : 'ar'; opt.lang = lang; save(); applyLang(); render();
    if (was === 'setup') setup(); if (was === 'lobby') lobby(peek); if (was === 'result') result(); if (was === 'invited') invited(code); if (was === 'leave') menu();
  });
  Arcade.bindSoundButton($('soundBtn')); addEventListener('resize', () => { if (G) render(); });
  window.__dm = { get G() { return G; }, get me() { return me; }, get room() { return room; }, get log() { return log; }, preview(g) { G = g; me = 0; render(); } };

  applyLang();
  (async () => {
    const code = P.codeFromUrl();
    if (code) { history.replaceState(null, '', location.pathname); invited(code); return; }
    const l = opt.local; if (l && l.log && l.log.length) { try { startLocal(l); } catch (e) { opt.local = null; setup(); } return; }
    setup();
    const r = await P.resume('domino'); if (r) { if (G) r.leave(); else enter(r); }
  })();
})();
