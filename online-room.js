/* Online rooms for two-player games (Chess, Checkers).
   Uses the Firebase Realtime Database REST API + server-sent events, so no SDK is needed.
   Room data: rooms/<game>/<CODE> = { created, host, guest, round, moves: {0:..,1:..}, resign, rematch: {host,guest}, seen: {host,guest}, left: {host,guest} } */
(function () {
  const DB = window.OR_DB || 'https://youooo-chess-default-rtdb.firebaseio.com';
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pid = (() => { try { let id = localStorage.getItem('youooo_pid'); if (!id) { id = Math.random().toString(36).slice(2, 10); localStorage.setItem('youooo_pid', id); } return id; } catch (e) { return Math.random().toString(36).slice(2, 10); } })();
  const url = (game, code, path) => `${DB}/rooms/${game}/${code}${path ? '/' + path : ''}.json`;
  const req = (u, method, body) => fetch(u, { method: method || 'GET', body: body === undefined ? undefined : JSON.stringify(body) }).then(r => { if (!r.ok) throw new Error('net ' + r.status); return r.json(); });
  const memKey = game => 'yo_room_' + game;

  function setAt(obj, path, val) {
    const parts = path.split('/').filter(Boolean);
    if (!parts.length) return val;
    obj = obj && typeof obj === 'object' ? obj : {};
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) { if (!o[parts[i]] || typeof o[parts[i]] !== 'object') o[parts[i]] = {}; o = o[parts[i]]; }
    if (val === null) delete o[parts[parts.length - 1]]; else o[parts[parts.length - 1]] = val;
    return obj;
  }
  // moves may come back as an array or an object keyed by index
  function moveList(d) {
    const m = d && d.moves; if (!m) return [];
    const out = []; for (let i = 0; m[i] !== undefined && m[i] !== null; i++) out.push(m[i]);
    return out;
  }

  function Room(game, code, role) {
    const opp = role === 'host' ? 'guest' : 'host';
    let data = null, es = null, listeners = [], beat = null, heardOpp = 0, closed = false, rematchFor = -1;
    const room = {
      game, code, role, opp,
      get data() { return data; },
      get moves() { return moveList(data); },
      get round() { return (data && data.round) || 0; },
      get oppJoined() { return !!(data && data.guest); },
      get oppOnline() { return Date.now() - heardOpp < 50000; },
      get oppLeft() { return !!(data && data.left && data.left[opp]); },
      link() { return `${location.origin}${location.pathname}?room=${code}`; },
      onUpdate(fn) { listeners.push(fn); if (data) fn(data); },
      sendMove(i, move) { data = setAt(data, 'moves/' + i, move); return req(url(game, code, 'moves/' + i), 'PUT', move).catch(() => setTimeout(() => room.sendMove(i, move), 1500)); },
      resign(color) { return req(url(game, code, 'resign'), 'PUT', color).catch(() => {}); },
      askRematch() { return req(url(game, code, 'rematch/' + role), 'PUT', true).catch(() => {}); },
      leave() {
        closed = true; if (es) es.close(); clearInterval(beat);
        try { localStorage.removeItem(memKey(game)); } catch (e) {}
        return req(url(game, code, 'left/' + role), 'PUT', true).catch(() => {});
      }
    };
    function emit() { listeners.forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); }
    function onEvent(e) {
      let msg; try { msg = JSON.parse(e.data); } catch (_) { return; }
      if (!msg || typeof msg.path !== 'string') return;
      const before = JSON.stringify(data && data.seen && data.seen[opp]);
      if (e.type === 'put') data = setAt(data, msg.path, msg.data);
      else Object.keys(msg.data || {}).forEach(k => { data = setAt(data, (msg.path === '/' ? '' : msg.path) + '/' + k, msg.data[k]); });
      if (JSON.stringify(data && data.seen && data.seen[opp]) !== before || msg.path.startsWith('/moves') || msg.path === '/') heardOpp = Date.now();
      // host turns a double rematch request into a new round
      if (role === 'host' && data && data.rematch && data.rematch.host && data.rematch.guest && rematchFor !== room.round) {
        rematchFor = room.round;
        req(url(game, code), 'PATCH', { round: room.round + 1, moves: null, resign: null, rematch: null }).catch(() => {});
      }
      emit();
    }
    function connect() {
      if (closed) return;
      es = new EventSource(url(game, code));
      es.addEventListener('put', onEvent); es.addEventListener('patch', onEvent);
      es.addEventListener('cancel', () => { es.close(); setTimeout(connect, 3000); });
    }
    function heartbeat() { if (!closed) req(url(game, code, 'seen/' + role), 'PUT', { '.sv': 'timestamp' }).catch(() => {}); }
    room.start = () => {
      connect(); heartbeat(); beat = setInterval(heartbeat, 20000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) heartbeat(); });
      try { localStorage.setItem(memKey(game), JSON.stringify({ code, role, t: Date.now() })); } catch (e) {}
      return room;
    };
    return room;
  }

  async function create(game) {
    for (let tries = 0; tries < 6; tries++) {
      let code = ''; for (let i = 0; i < 5; i++) code += ABC[Math.floor(Math.random() * ABC.length)];
      const exists = await req(url(game, code, 'created'));
      if (exists && Date.now() - exists < 24 * 3600e3) continue;
      await req(url(game, code), 'PUT', { created: { '.sv': 'timestamp' }, host: pid, guest: null, round: 0 });
      return Room(game, code, 'host').start();
    }
    throw new Error('Could not create a room, please try again');
  }
  async function join(game, raw) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) throw new Error('Enter the 5-letter room code');
    const d = await req(url(game, code));
    if (!d || !d.host) throw new Error('Room ' + code + ' was not found. Check the code with your friend.');
    if (d.host === pid) return Room(game, code, 'host').start();
    if (d.guest && d.guest !== pid) throw new Error('Room ' + code + ' already has two players.');
    if (!d.guest) await req(url(game, code, 'guest'), 'PUT', pid);
    return Room(game, code, 'guest').start();
  }
  async function resume(game) {
    let m; try { m = JSON.parse(localStorage.getItem(memKey(game)) || 'null'); } catch (e) { m = null; }
    if (!m || Date.now() - m.t > 24 * 3600e3) return null;
    try {
      const d = await req(url(game, m.code));
      if (!d || (d.left && (d.left.host || d.left.guest)) || d[m.role] !== pid) { localStorage.removeItem(memKey(game)); return null; }
      return Room(game, m.code, m.role).start();
    } catch (e) { return null; }
  }
  function codeFromUrl() { const c = new URLSearchParams(location.search).get('room'); return c ? c.toUpperCase().replace(/[^A-Z0-9]/g, '') : null; }
  function clearUrl() { if (location.search.includes('room=')) history.replaceState(null, '', location.pathname); }

  async function share(room, gameName) {
    const link = room.link(), text = `Play ${gameName} with me on Youooo Games! Room code: ${room.code}`;
    if (navigator.share) { try { await navigator.share({ title: gameName, text, url: link }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; } }
    try { await navigator.clipboard.writeText(`${text}\n${link}`); return 'copied'; } catch (e) { return 'fail'; }
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* Shared screens: options in the "New game" panel, waiting room, joining. */
  function ui(o) {
    // o: { game, name, overlay, Arcade, onRoom(room), current() -> room|null }
    const A = o.Arcade, ov = o.overlay;
    let busy = false;
    const api = {
      optsHtml() {
        const r = o.current();
        return `<div id="onlineOpts" class="or-box">
          ${r ? `<p class="or-note">You are in room <b>${r.code}</b>.</p><div class="ag-actions"><button class="ag-btn ghost" data-act="room-leave">Leave room</button></div>` : ''}
          <p class="or-note">Play with a friend anywhere in the world. Create a room and send them the code or link.</p>
          <div class="ag-actions"><button class="ag-btn" data-act="room-create">➕ Create room</button></div>
          <div class="or-join"><input id="roomCode" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Room code" aria-label="Room code"><button class="ag-btn ghost" data-act="room-join">Join</button></div>
          <p class="or-err" id="roomErr" role="alert"></p>
        </div>`;
      },
      waiting(room) {
        A.overlay(ov, `<h2>Room created</h2><p>Send this code to your friend:</p>
          <div class="or-code">${room.code}</div>
          <div class="ag-actions"><button class="ag-btn" data-act="room-share">📤 Share link</button><button class="ag-btn ghost" data-act="room-copy">📋 Copy code</button></div>
          <p class="or-wait">Waiting for your friend to join…</p>
          <p class="or-note">They can open <b>${esc(location.host + location.pathname)}</b>, choose <b>🌍 Online</b> and type the code, or just tap your link.</p>
          <div class="ag-actions"><button class="ag-btn ghost" data-act="room-leave">Cancel</button></div>`);
      },
      async click(e) {
        const a = e.target.closest('[data-act]'); if (!a || !a.dataset.act.startsWith('room-')) return false;
        const act = a.dataset.act, err = msg => { const el = document.getElementById('roomErr'); if (el) el.textContent = msg; else A.toast(msg); };
        if (busy) return true;
        if (act === 'room-create') {
          busy = true; a.disabled = true; a.textContent = 'Creating…';
          try { const room = await create(o.game); o.onRoom(room); api.waiting(room); } catch (x) { err('Could not create a room — check your internet and try again.'); a.disabled = false; a.textContent = '➕ Create room'; }
          busy = false;
        }
        if (act === 'room-join') { const inp = document.getElementById('roomCode'); await api.joinCode(inp ? inp.value : '', a); }
        if (act === 'room-share' || act === 'room-copy') {
          const room = o.current(); if (!room) return true;
          if (act === 'room-copy') { try { await navigator.clipboard.writeText(room.code); A.toast('Code copied: ' + room.code); } catch (x) { A.toast('Code: ' + room.code); } }
          else { const r = await share(room, o.name); if (r === 'copied') A.toast('Link copied — paste it to your friend'); else if (r === 'fail') A.toast('Code: ' + room.code); }
        }
        if (act === 'room-leave') { o.onLeave(); }
        return true;
      },
      async joinCode(code, btn) {
        busy = true; if (btn) { btn.disabled = true; btn.textContent = 'Joining…'; }
        try { const room = await join(o.game, code); A.overlay(ov, null); o.onRoom(room); }
        catch (x) {
          const msg = /net|fetch|Failed/i.test(x.message) ? 'Could not connect — check your internet and try again.' : x.message;
          const el = document.getElementById('roomErr'); if (el) el.textContent = msg; else { o.showSetup(); setTimeout(() => { const e2 = document.getElementById('roomErr'); if (e2) e2.textContent = msg; }, 0); }
          if (btn) { btn.disabled = false; btn.textContent = 'Join'; }
        }
        busy = false;
      },
      async boot() {
        const code = codeFromUrl();
        if (code) { clearUrl(); A.overlay(ov, `<h2>Joining room ${esc(code)}…</h2><p class="or-wait">Connecting to your friend</p>`); await api.joinCode(code); return true; }
        const room = await resume(o.game);
        if (room) { o.onRoom(room); return true; }
        return false;
      }
    };
    ov.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'roomCode') { const b = ov.querySelector('[data-act="room-join"]'); if (b) b.click(); } });
    return api;
  }

  window.OnlineRoom = { ui,  create, join, resume, codeFromUrl, clearUrl, share, moveList, pid };
})();
