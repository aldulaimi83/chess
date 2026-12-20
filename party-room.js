/* Online rooms for 2 to 4 players. Firebase Realtime Database REST + server-sent events, no SDK.
   rooms/<game>/<CODE> = { created, players: {<pid>: {name, at, seen, left}}, start: {seed, cfg, seats: {0: pid|'bot', ...}}, moves: {0: ..} }
   Every client rebuilds the game from start + moves, so all screens always agree. */
(function () {
  const DB = window.OR_DB || 'https://youooo-chess-default-rtdb.firebaseio.com';
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', NOW = { '.sv': 'timestamp' }, AWAY = 65000;
  const pid = (() => { const mk = () => 'p' + Math.random().toString(36).slice(2, 12); try { let id = sessionStorage.getItem('youooo_party_pid') || localStorage.getItem('youooo_party_pid'); if (!id) { id = mk(); localStorage.setItem('youooo_party_pid', id); } return id; } catch (e) { return mk(); } })();
  const url = (g, c, p) => `${DB}/rooms/${g}/${c}${p ? '/' + p : ''}.json`;
  const req = (u, method, body) => fetch(u, { method: method || 'GET', body: body === undefined ? undefined : JSON.stringify(body) }).then((r) => { if (!r.ok) throw new Error('net'); return r.json(); });
  const clean = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const memKey = (g) => 'yo_party_' + g;
  const fail = (code) => Object.assign(new Error(code), { code });
  function setAt(obj, path, val) {
    const ps = path.split('/').filter(Boolean); if (!ps.length) return val;
    obj = obj && typeof obj === 'object' ? obj : {}; let o = obj;
    for (const p of ps.slice(0, -1)) { if (!o[p] || typeof o[p] !== 'object') o[p] = {}; o = o[p]; }
    const k = ps[ps.length - 1]; if (val === null) delete o[k]; else o[k] = val; return obj;
  }
  const list = (m) => { const out = []; if (m) for (let i = 0; m[i] !== undefined && m[i] !== null; i++) out.push(m[i]); return out; };

  function Room(game, code) {
    let data = null, es = null, beat = 0, closed = false, fn = null; const heard = {};
    const heartbeat = () => { if (!closed) req(url(game, code, `players/${pid}`), 'PATCH', { seen: NOW }).catch(() => {}); };
    const wake = () => { if (!document.hidden) { heartbeat(); if (es && es.readyState === 2) connect(); } };
    function onEvent(e) {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m || typeof m.path !== 'string') return;
      const old = {}; Object.entries((data && data.players) || {}).forEach(([k, p]) => { old[k] = p.seen; });
      if (e.type === 'put') data = setAt(data, m.path, m.data); else Object.keys(m.data || {}).forEach((k) => { data = setAt(data, m.path + '/' + k, m.data[k]); });
      Object.entries((data && data.players) || {}).forEach(([k, p]) => { if (!(k in heard) || p.seen !== old[k]) heard[k] = Date.now(); });
      if (data && fn) fn();
    }
    function connect() { if (closed) return; if (es) es.close(); es = new EventSource(url(game, code)); es.addEventListener('put', onEvent); es.addEventListener('patch', onEvent); es.addEventListener('cancel', () => { es.close(); setTimeout(connect, 3000); }); }
    const room = {
      code, pid,
      get data() { return data; }, get start() { return data && data.start; }, get moves() { return list(data && data.moves); },
      get seats() { return list(data && data.start && data.start.seats); },
      get players() { return Object.entries((data && data.players) || {}).filter(([, p]) => p.name && !p.left).sort((a, b) => (a[1].at || 0) - (b[1].at || 0) || (a[0] < b[0] ? -1 : 1)).map(([id, p]) => ({ id, name: p.name })); },
      nameOf: (id) => (data && data.players && data.players[id] && data.players[id].name) || '',
      online: (id) => id === pid || !!(data && data.players && data.players[id] && !data.players[id].left && Date.now() - (heard[id] || 0) < AWAY),
      // the first player who is still here starts the game and moves for the computer seats
      get leader() { const s = room.start ? room.seats.filter((x) => x !== 'bot') : room.players.map((p) => p.id); return s.find((id) => room.online(id)) === pid; },
      link: () => `${location.origin}${location.pathname}?room=${code}`,
      onUpdate(f) { fn = f; if (data) f(); },
      begin: (cfg, seats, seed) => req(url(game, code), 'PATCH', { start: { cfg, seed, seats: Object.assign({}, seats) }, moves: null }),
      send(i, m, tries = 0) { data = setAt(data, 'moves/' + i, m); if (fn) fn(); return req(url(game, code, 'moves/' + i), 'PUT', m).catch(() => { if (!closed && tries < 20) setTimeout(() => { if (room.moves.length === i + 1) room.send(i, m, tries + 1); }, 1500); }); },
      leave() { closed = true; if (es) es.close(); clearInterval(beat); document.removeEventListener('visibilitychange', wake); try { localStorage.removeItem(memKey(game)); } catch (e) { /* no storage */ } return req(url(game, code, `players/${pid}`), 'PATCH', { left: true }).catch(() => {}); },
      open() { connect(); beat = setInterval(heartbeat, 20000); document.addEventListener('visibilitychange', wake); try { localStorage.setItem(memKey(game), JSON.stringify({ code, t: Date.now() })); } catch (e) { /* no storage */ } return room; }
    };
    return room;
  }
  const enter = (g, c, name, first) => req(url(g, c, `players/${pid}`), 'PATCH', Object.assign({ name, seen: NOW, left: null }, first ? { at: NOW } : {}));
  async function create(game, name) {
    for (let k = 0; k < 6; k++) {
      let code = ''; for (let i = 0; i < 5; i++) code += ABC[Math.floor(Math.random() * ABC.length)];
      const was = await req(url(game, code, 'created')); if (was && Date.now() - was < 864e5) continue;
      await req(url(game, code), 'PUT', { created: NOW }); await enter(game, code, name, true); return Room(game, code).open();
    }
    throw fail('net');
  }
  async function join(game, raw, name, max = 4) {
    const code = clean(raw); if (code.length < 5) throw fail('code');
    const d = await req(url(game, code)); if (!d || !d.created) throw fail('missing');
    const ps = d.players || {}, mine = ps[pid], seats = list(d.start && d.start.seats);
    if (d.start) {
      if (!seats.includes(pid)) { // game already running: take over a computer seat
        const k = seats.indexOf('bot'); if (k < 0) throw fail('full');
        await enter(game, code, name, !mine); await req(url(game, code, 'start/seats/' + k), 'PUT', pid);
      } else await enter(game, code, name, false);
    } else {
      if ((!mine || mine.left) && Object.values(ps).filter((p) => p.name && !p.left).length >= max) throw fail('full');
      await enter(game, code, name, !mine || mine.left);
    }
    return Room(game, code).open();
  }
  async function resume(game) {
    let m = null; try { m = JSON.parse(localStorage.getItem(memKey(game)) || 'null'); } catch (e) { /* no storage */ }
    if (!m || Date.now() - m.t > 864e5) return null;
    const d = await req(url(game, m.code)).catch(() => null), me = d && d.players && d.players[pid];
    if (!me || me.left || (d.start && !list(d.start.seats).includes(pid))) { try { localStorage.removeItem(memKey(game)); } catch (e) { /* no storage */ } return null; }
    return join(game, m.code, me.name).catch(() => null);
  }
  const codeFromUrl = () => clean(new URLSearchParams(location.search).get('room'));
  window.PartyRoom = { create, join, resume, codeFromUrl };
})();
