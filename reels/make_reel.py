#!/usr/bin/env python3
"""Daily game reel maker for game.youooo.com.

Films real gameplay of INK RIOT, Stickman Math Quest or Gems Crush with a bot,
puts it in a vertical 1080x1920 frame with captions and the site link, adds a
synth soundtrack, and writes reel.mp4 + caption.txt.

    python3 reels/make_reel.py                 # today's game (rotates daily)
    python3 reels/make_reel.py --game gems     # force a game
    python3 reels/make_reel.py --day 12        # pick the variety seed

Needs: playwright (python), Google Chrome at /usr/bin/google-chrome, ffmpeg, Pillow, numpy.
"""
import argparse, asyncio, datetime as dt, glob, json, os, random, shutil, subprocess, sys, threading, wave
import http.server, socketserver, functools

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
FONT_MARK = os.path.join(HERE, 'assets', 'PermanentMarker-Regular.ttf')
FONT_AR = os.path.join(HERE, 'assets', 'Cairo-Black-Arabic.ttf')  # SIL OFL, see assets/Cairo-OFL.txt
FONT_BOLD = next((f for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf'] if os.path.exists(f)), None)
W, H, FPS = 1080, 1920, 30
GAMES = ['ink', 'math', 'gems', 'merge', 'juice', 'snake', 'chess', 'checkers', 'domino']
# Daily plan (Ahmed, Dec 30 2026): two different games a day, no fruit games, no VR games.
# Day d plays ROTATION[d % 7] and ROTATION[(d + 3) % 7]: every game twice a week, never two days running.
ROTATION = ['ink', 'snake', 'chess', 'domino', 'math', 'gems', 'checkers']
def plan(day): n = len(ROTATION); return [ROTATION[day % n], ROTATION[(day + 3) % n]]
EPOCH = dt.date(2026, 12, 10)

# ---------------------------------------------------------------- bots (run inside the page)
BOT_INK = r"""
window.__bot = setInterval(()=>{
  const I = window.__ink, g = I && I.game; if(!g || I.mode!=='play') return;
  const p = g.p, inp = I.input; const es = g.enemies.filter(e=>e.alive);
  let t=null, bd=1e9; es.forEach(e=>{const d=Math.abs(e.x+e.w/2-(p.x+p.w/2)); if(d<bd){bd=d;t=e;}});
  inp.left=inp.right=false; const r=Math.random();
  if(t){ const dx=t.x+t.w/2-(p.x+p.w/2); if(Math.abs(dx)>40){ if(dx>0) inp.right=true; else inp.left=true; } else { p.facing=Math.sign(dx)||1; }
    if(Math.abs(dx)<90) inp.atkP=true; if(t.y+t.h < p.y && r<.2) inp.jumpP=true; }
  if(r<.02) inp.drawP=true; if(r<.015) inp.grabP=true; if(r<.02) inp.yoyoP=true; if(r<.01) inp.dashP='facing'; if (g.rage>=100) inp.rageP=true;
  if(r<.03){ inp.block=true; inp.blockP=true; setTimeout(()=>inp.block=false,200); }
  p.hp = Math.max(p.hp, 70);
}, 30);
"""
BOT_MATH = r"""
window.__bot = setInterval(()=>{
  const M = window.__math, g = M && M.game; if(!g || M.mode!=='play') return;
  const p = g.p, inp = M.input; inp.left = inp.right = false;
  const px = p.x + p.w/2;
  // the next unsolved answer block that is correct
  const q = (b) => b.boss ? g.question : b.gate && b.gate.q;
  const good = g.blocks.filter(b => !b.dead && q(b) && b.v === q(b).ans && b.x + b.w/2 > px - 260).sort((a,b)=>a.x-b.x)[0];
  const foe = g.enemies.filter(e => e.alive && Math.abs(e.x + e.w/2 - px) < 140 && Math.abs((e.y+e.h)-(p.y+p.h)) < 80)[0];
  let tx = good ? good.x + good.w/2 : px + 400;
  if (foe) { const dx = foe.x + foe.w/2 - px; p.facing = Math.sign(dx) || 1; inp.atkP = true; if (Math.abs(dx) > 30) dx > 0 ? inp.right = true : inp.left = true; }
  else if (good && Math.abs(tx - px) < 26) { inp.jumpP = true; inp.jump = true; setTimeout(()=>{ inp.jump=false; }, 260); setTimeout(()=>{ inp.atkP = true; }, 180); }
  else if (tx > px) inp.right = true; else inp.left = true;
  if (g.boss && g.bossObj && !g.bossObj.shield) inp.atkP = true;
  if (Math.random() < .03 && p.onGround) inp.jumpP = true;
  if (typeof M.hearts === 'number' && M.hearts < 2 && g.hearts) {}
}, 40);
"""
BOT_GEMS = r"""
window.__bot = setInterval(()=>{
  const G = window.__gems; if (!G) return;
  if (G.state === 'play' && !G.busy) { const m = G.game.findMove(); if (m) G.doSwap(m[0], m[1]); }
}, 650);
"""

BOT_MERGE = r"""
window.__bot = setInterval(()=>{
  const M = window.__mf; if (!M) return;
  if (M.state === 'over' || M.state === 'menu') { M.start(); return; }
  if (M.state !== 'play') return;
  const c = M.current, fs = M.fruits;
  const same = fs.filter(f => f.t === c).sort((a, b) => a.y - b.y);
  let x;
  if (same.length) x = same[0].x + (Math.random() - .5) * 10;
  else { const near = fs.filter(f => Math.abs(f.t - c) === 1).sort((a, b) => a.y - b.y); x = near.length ? near[0].x + 30 : 40 + Math.random() * 300; }
  M.aim(Math.max(30, Math.min(350, x))); M.drop();
}, 420);
"""

BOT_JUICE = r"""
(function(){
  const cv = document.getElementById('board'); let busy = false, pid = 40;
  function ev(type, x, y, id){ const r = cv.getBoundingClientRect(), J = window.__jr;
    cv.dispatchEvent(new PointerEvent(type, {pointerId: id, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
      clientX: r.left + x / J.W * r.width, clientY: r.top + y / J.H * r.height})); }
  function at(it, dt){ return {x: it.x + it.vx*dt, y: it.pinned > 0 ? it.y : it.y + it.vy*dt + 410*dt*dt}; }
  function swipe(pts, id){ busy = true; let i = 0; ev('pointerdown', pts[0].x, pts[0].y, id);
    const iv = setInterval(()=>{ i++;
      const danger = i < pts.length && window.__jr.game.items.some(b => b.kind === 'bomb' && Math.hypot(pts[i].x - b.x, pts[i].y - b.y) < b.r + 30);
      if (danger) i = pts.length;
      if (i < pts.length) ev('pointermove', pts[i].x, pts[i].y, id);
      else { clearInterval(iv); ev('pointerup', pts[pts.length-1].x, pts[pts.length-1].y, id); setTimeout(()=>busy=false, 60 + Math.random()*120); } }, 16); }
  window.__bot = setInterval(()=>{
    const J = window.__jr; if (!J) return;
    if (J.state === 'over' || J.state === 'menu') { J.start(J.game ? J.game.mode : 'rush'); return; }
    if (J.state !== 'play') return;
    J.game.items = J.game.items.filter(i => i.kind !== 'bomb');  // reels: no bombs on screen (TikTok's filter flags them)
    if (busy) return;
    const G = J.game, H = J.H, bombs = G.items.filter(i => i.kind === 'bomb');
    const gold = G.items.find(i => i.kind === 'gold' && (i.pinned > 0 || (i.y < H * .5 && i.vy > -250)));
    pid++;
    if (gold) { // zig-zag across the golden fruit
      const pts = []; for (let k = 0; k < 10; k++) { const p = at(gold, k*.016*0.5); pts.push({x: p.x + (k % 2 ? 55 : -55), y: p.y + (k-5)*6}); }
      return swipe(pts, pid); }
    let fr = G.items.filter(i => i.kind !== 'bomb' && i.kind !== 'gold' && i.y < H - 70 && i.y > 40);
    if (!fr.length) return;
    const n = 6, dt = .016;
    // a group of fruit close together, sliced in one sweep (combos)
    fr.sort((a, b) => a.x - b.x);
    let best = [fr[0]];
    for (let s = 0; s < fr.length; s++) { const grp = [fr[s]]; for (let j = s+1; j < fr.length; j++) if (Math.abs(fr[j].y - fr[s].y) < 140) grp.push(fr[j]); if (grp.length > best.length) best = grp; }
    const tgt = best.map((it, k) => at(it, dt * (2 + k * (n-2) / Math.max(1, best.length))));
    const first = tgt[0], last = tgt[tgt.length-1], pts = [];
    const dir = best.length > 1 ? 1 : (Math.random() < .5 ? 1 : -1);
    const ang = best.length > 1 ? 0 : (Math.random()-.5)*1.4;
    const sx = (best.length > 1 ? first.x - 45 : first.x - 60*dir), sy = (best.length > 1 ? first.y : first.y - 60*Math.sin(ang)*dir);
    const ex = (best.length > 1 ? last.x + 45 : first.x + 60*dir), ey = (best.length > 1 ? last.y : first.y + 60*Math.sin(ang)*dir);
    for (let k = 0; k <= n; k++) { const t = k / n; let x = sx + (ex - sx)*t, y = sy + (ey - sy)*t;
      if (best.length > 1) { const i2 = Math.min(tgt.length-1, Math.round(t*(tgt.length-1))); y = y*.3 + tgt[i2].y*.7; }
      pts.push({x, y}); }
    // never cut through a bomb
    const hit = bombs.some(b => pts.some(p => Math.hypot(p.x - (b.x + b.vx*.08), p.y - (b.y + b.vy*.08)) < b.r + 34));
    if (hit) return;
    swipe(pts, pid);
  }, 70);
})();
"""

BOT_SNAKE = r"""
(function(){
  const S = window.__snake, N = 20; let lastHead = '';
  const DIRS = {up:[0,-1], down:[0,1], left:[-1,0], right:[1,0]};
  const key = (x,y) => x+','+y;
  function blocked(body){ const b = new Set(body.slice(0, -1).map(p => key(p.x,p.y))); return b; }
  function flood(sx, sy, b){ const seen = new Set([key(sx,sy)]), q = [[sx,sy]]; while(q.length){ const [x,y] = q.shift();
    for (const d of Object.values(DIRS)) { const nx=x+d[0], ny=y+d[1], k=key(nx,ny); if(nx<0||ny<0||nx>=N||ny>=N||b.has(k)||seen.has(k)) continue; seen.add(k); q.push([nx,ny]); } } return seen.size; }
  function bfs(sx, sy, tx, ty, b){ const prev = new Map([[key(sx,sy), null]]), q = [[sx,sy]];
    while(q.length){ const [x,y] = q.shift(); if (x===tx && y===ty) break;
      for (const [nm,d] of Object.entries(DIRS)) { const nx=x+d[0], ny=y+d[1], k=key(nx,ny); if(nx<0||ny<0||nx>=N||ny>=N||b.has(k)||prev.has(k)) continue; prev.set(k, [x,y,nm]); q.push([nx,ny]); } }
    let k = key(tx,ty); if (!prev.has(k)) return null; let first = null;
    while (prev.get(k)) { const [x,y,nm] = prev.get(k); first = nm; k = key(x,y); } return first; }
  window.__bot = setInterval(()=>{
    if (S.state === 'over') { S.start(); return; }
    if (S.state !== 'play') return;
    const sn = S.snake, h = sn[0], hk = key(h.x,h.y); if (hk === lastHead) return; lastHead = hk;
    const b = blocked(sn), tgt = S.food;
    const opts = Object.entries(DIRS).map(([nm,d]) => ({nm, x:h.x+d[0], y:h.y+d[1]})).filter(o => o.x>=0&&o.y>=0&&o.x<N&&o.y<N&&!b.has(key(o.x,o.y)));
    if (!opts.length) return;
    opts.forEach(o => { const b2 = new Set(b); b2.add(hk); o.room = flood(o.x, o.y, b2); });
    const want = tgt ? bfs(h.x, h.y, tgt.x, tgt.y, b) : null, safe = sn.length + 2;
    let pick = opts.find(o => o.nm === want && o.room >= safe);
    if (!pick) pick = opts.sort((p,q) => q.room - p.room)[0];
    S.setDir(pick.nm);
  }, 12);
})();
"""
# a longer snake from the start (the reel is only a few seconds long)
SNAKE_GROW = r"""(()=>{const s=window.__snake.snake; s.length=0; const m=10;
  for(let x=m;x>=2;x--) s.push({x,y:m}); for(let x=2;x<=17;x++) s.push({x,y:m+1}); for(let x=17;x>=6;x--) s.push({x,y:m+2});})()"""
BOT_CHESS = r"""
(function(){
  const C = window.__chess, E = window.ChessEngine; let busy = false;
  window.__bot = setInterval(()=>{
    if (busy || C.over || C.thinking) return;
    const r = E.search(C.state, {timeMs: 150, maxDepth: 2, noise: 30}); const m = r && r.move; if (!m) return;
    busy = true; C.click(m.from);
    setTimeout(()=>{ C.click(m.to); const pb = document.querySelector('[data-promo="q"],[data-promo="Q"]'); if (pb) pb.click(); busy = false; }, 280);
  }, 700);
})();
"""
CHESS_START = r"""(()=>{const C=window.__chess,E=window.ChessEngine; C.setCfg({mode:'friend',level:'easy',side:'w'}); C.newGame(false);
  for(let k=0;k<%d;k++){ if(C.over) break; const m=E.search(C.state,{timeMs:60,maxDepth:2,noise:%d}).move; if(!m) break; C.click(m.from); C.click(m.to);
    const pb=document.querySelector('[data-promo="q"],[data-promo="Q"]'); if(pb) pb.click(); }})()"""
BOT_CHECKERS = r"""
(function(){
  const K = window.__ck; let busy = false;
  window.__bot = setInterval(()=>{
    if (busy || K.over || K.thinking) return;
    const ms = K.moves(); if (!ms.length) return;
    const top = Math.max(...ms.map(m => m.caps)); const c = ms.filter(m => m.caps === top);
    const m = c[Math.floor(Math.random() * c.length)]; busy = true; let i = 0;
    const st = setInterval(()=>{ K.click(m.path[i]); i++; if (i >= m.path.length) { clearInterval(st); busy = false; } }, 260);
  }, 750);
})();
"""
CHECKERS_START = r"""(()=>{const K=window.__ck; K.setCfg({mode:'friend',level:'easy',side:'r'}); K.newGame(false);
  for(let k=0;k<%d;k++){ if(K.over) break; const ms=K.moves(); if(!ms.length) break; const top=Math.max(...ms.map(m=>m.caps)); const c=ms.filter(m=>m.caps===top);
    const m=c[Math.floor(Math.random()*c.length)]; m.path.forEach(i=>K.click(i)); }})()"""

BOT_DOMINO = r"""
window.__bot = setInterval(()=>{
  const D = window.Domino, M = window.__dm, g = window.__dmg; if (!g) return;
  if (g.phase !== 'play') return;
  const m = D.bot(g, 'hard'); if (m == null) return; g.apply(m); M.preview(g);
}, 1000);
"""
# a 4-player team game in Arabic; the reel's own table is driven through the page's preview hook
DOMINO_START = r"""(()=>{ if (document.documentElement.lang !== 'ar') document.getElementById('langBtn').click();
  const D = window.Domino; const g = D.create(%d, {n: 4, teams: true, target: 100});
  for (let k = 0; k < %d && g.phase === 'play'; k++) g.apply(D.bot(g, 'hard'));
  window.__dmg = g; window.__dm.preview(g); })()"""

# ---------------------------------------------------------------- scenes (short, punchy clips)
OC = "setTimeout(()=>{const g=window.__ink.game; for(let i=0;i<5;i++) window.__ink.spawn('scribble', 200+i*140); g.rage=100; window.__ink.input.rageP=true;}, 500)"
FLIP = "setTimeout(()=>{const g=window.__ink.game; g.rules={gflip:true,swap:false,mirror:false}; g.ruleName='gflip'; g.ruleT=6; g.banner={title:'RULE REWRITTEN',sub:'GRAVITY IS UPSIDE DOWN',t:2,red:true};}, 700)"
def ink_scenes(rng):
    riot = rng.choice([12, 13, 14, 16, 17, 18, 10])
    boss = rng.choice([(3, ''), (7, ''), (11, ''), (15, ''), (19, FLIP)])
    clips = [dict(start=f"window.__ink.start('story',{riot})", pre=1.6, dur=4.5),
             dict(start=f"window.__ink.start('story',{rng.choice([12,14,17])})", pre=1.0, dur=4.0, extra=OC),
             dict(start=f"window.__ink.start('story',{boss[0]})", pre=2.6, dur=4.5, extra=boss[1])]
    rng.shuffle(clips[:2])
    return clips
def math_scenes(rng):
    lv = rng.sample([0, 2, 4, 7, 9, 12, 14, 17, 20, 23, 25, 27], 2)
    return [dict(start=f"window.__math.start({lv[0]})", pre=1.2, dur=4.5), dict(start=f"window.__math.start({lv[1]})", pre=1.2, dur=4.5),
            dict(start="window.__math.start(29)", pre=2.0, dur=4.5)]
def merge_scenes(rng):
    a, b = rng.choice([7, 9, 11]), rng.choice([26, 32, 38])
    return [dict(start="window.__mf.start()", pre=a, dur=6), dict(start="window.__mf.start()", pre=b, dur=6.5)]
JUICE_POW = "setTimeout(()=>{const G=window.__jr.game; G.nextWave=0; window.__jr.spawn('%s');}, %d)"
def juice_scenes(rng):
    p1 = 'gold'; p2 = rng.choice(['frenzy', 'double', 'ice'])
    return [dict(start="window.__jr.start('rush')", pre=rng.choice([2.5, 3.0]), dur=6, extra=JUICE_POW % (p1, 2300)),
            dict(start="window.__jr.start('rush')", pre=rng.choice([15, 17]), dur=6.5, extra=JUICE_POW % ('gold', 15500) + ";" + JUICE_POW % (p2, 18500))]
def gems_scenes(rng):
    lv = rng.sample(list(range(3, 40)), 2)
    return [dict(start=f"window.__gems.startLevel({lv[0]})", pre=2.2, dur=6), dict(start=f"window.__gems.startLevel({lv[1]})", pre=2.2, dur=6)]

def snake_scenes(rng):
    return [dict(start="window.__snake.start();" + SNAKE_GROW, pre=rng.choice([1.0, 1.5]), dur=6),
            dict(start="window.__snake.start();" + SNAKE_GROW, pre=rng.choice([8, 10]), dur=6.5)]
def chess_scenes(rng):
    a, b = rng.choice([6, 8, 10]), rng.choice([18, 22, 26])
    return [dict(start=CHESS_START % (a, rng.choice([20, 40])), pre=0.6, dur=6), dict(start=CHESS_START % (b, rng.choice([20, 40])), pre=0.6, dur=6.5)]
def checkers_scenes(rng):
    a, b = rng.choice([4, 6, 8]), rng.choice([14, 18, 22])
    return [dict(start=CHECKERS_START % a, pre=0.6, dur=6), dict(start=CHECKERS_START % b, pre=0.6, dur=6.5)]
def domino_scenes(rng):
    seed = rng.randint(1, 10**8)
    return [dict(start=DOMINO_START % (seed, rng.choice([2, 3, 4])), pre=0.8, dur=6),
            dict(start=DOMINO_START % (seed, rng.choice([11, 12, 13])), pre=0.8, dur=6.5)]

HOOKS = {
    'ink': ['ONLY 3% BEAT\nTHE FINAL BOSS', 'RATE THIS\nCOMBO 1-10', 'I MADE THIS GAME\nWITH AI. GOOD?', 'THE SHREDDER\nNEVER MISSES', 'WAIT FOR THE\nOVERCLOCK...', 'STICKMAN VS\nA WHOLE GANG'],
    'math': ['SOLVE IT BEFORE\nHE PUNCHES', 'MATH CLASS BUT\nIT\'S A FIGHT', 'WHAT\'S THE\nANSWER?', 'MY KID BEAT THIS.\nCAN YOU?', 'PUNCH THE RIGHT\nANSWER TO WIN'],
    'gems': ['WAIT FOR\nTHE COMBO...', 'THIS IS SO\nSATISFYING', 'NO ADS.\nJUST COMBOS.', 'HOW FAR\nCAN YOU GET?', 'CHAIN REACTION\nINCOMING'],
    'juice': ['HOW MUCH JUICE\nCAN YOU MAKE?', 'WAIT FOR THE\nGOLDEN FRUIT...', 'THIS IS WAY TOO\nSATISFYING', 'NO ADS.\nJUST JUICE.'],
    'snake': ['HOW LONG CAN\nYOU GET IT?', 'THE SNAKE\nNEVER STOPS', 'CLASSIC SNAKE.\nNO ADS.', 'ONE WRONG TURN\nAND IT\'S OVER'],
    'chess': ['WHO WINS\nTHIS ONE?', 'GUESS THE\nNEXT MOVE', 'FREE CHESS.\nNO SIGN-UP.', 'CAN YOU BEAT\nTHE COMPUTER?'],
    'checkers': ['WATCH THE\nJUMPS...', 'WHO WINS\nTHIS ONE?', 'FREE CHECKERS.\nNO ADS.', 'CAN YOU BEAT\nTHE COMPUTER?'],
    'domino': ['دومنة مع أهلك\nحتى لو ببلد ثاني', 'منو يغلب؟\nأربعة لاعبين', 'دومنة أونلاين\nبالمجان'],
    'merge': ['CAN YOU MAKE\nA WATERMELON?', 'WAIT FOR THE\nBIG MERGE...', 'ONE MORE\nDROP...', 'WEIRDLY\nSATISFYING', 'NO ADS.\nJUST FRUIT.'],
}
# where the player is on screen (fraction of the canvas width), sampled while recording
TRACK = {
    'ink': "(()=>{const g=window.__ink&&window.__ink.game; return g&&g.p ? (g.p.x+g.p.w/2)/960 : .5})()",
    'math': "(()=>{const g=window.__math&&window.__math.game; return g&&g.p ? (g.p.x+g.p.w/2-g.cam)/960 : .4})()",
    'gems': "0.5",
    'merge': "0.5",
    'juice': "0.5",
    'snake': "0.5", 'chess': "0.5", 'checkers': "0.5", 'domino': "0.5",
}

GAME = {
    'ink': dict(page='ink-riot.html', name='INK RIOT', bot=BOT_INK, scenes=ink_scenes, shape='wide',
                hide="header,.ody-tip,#touch,footer,.rot-ask,.ody-info", canvas='canvas#game', url='game.youooo.com/ink-riot.html',
                tags='#indiegame #gamedev #stickman #browsergames #fightinggame'),
    'math': dict(page='stickman-math.html', name='STICKMAN MATH QUEST', bot=BOT_MATH, scenes=math_scenes, shape='wide',
                 hide="header,.ody-tip,#touch,footer,.rot-ask,.ody-info,.mq-shop", canvas='canvas#game', url='game.youooo.com/stickman-math.html',
                 tags='#mathgames #kidsgames #homeschool #edtech #browsergames'),
    'gems': dict(page='gems-crush.html', name='GEMS CRUSH', bot=BOT_GEMS, scenes=gems_scenes, shape='square',
                 hide="header,footer,.ag-top,.ag-foot,.seo-static", canvas='canvas#board', url='game.youooo.com/gems-crush.html',
                 tags='#match3 #puzzlegame #casualgames #browsergames #satisfying'),
    'merge': dict(page='merge-fruit.html', name='MERGE FRUIT', bot=BOT_MERGE, scenes=merge_scenes, shape='tall',
                  hide="header,footer,.ag-top,.ag-foot,.seo-static,#overlay", canvas='canvas#jar', url='game.youooo.com/merge-fruit.html',
                  tags='#mergefruit #watermelongame #puzzlegame #satisfying #browsergames'),
    'juice': dict(page='juice-rush.html', name='JUICE RUSH', bot=BOT_JUICE, scenes=juice_scenes, shape='slim',
                  hide="header,footer,aside,.ag-about,.jr-rotate,#overlay", canvas='canvas#board', url='game.youooo.com/juice-rush.html',
                  tags='#fruitgame #satisfying #casualgames #mobilegames #browsergames'),
    'snake': dict(page='snake.html', name='SNAKE', bot=BOT_SNAKE, scenes=snake_scenes, shape='square',
                  hide="header,footer,aside,.ag-top,.ag-foot,.seo-static,.ag-about,#overlay,.snake-pad,.ag-toast", canvas='canvas#board', url='game.youooo.com/snake.html',
                  tags='#snakegame #retrogaming #arcadegames #classicgames #browsergames'),
    'chess': dict(page='chess.html', name='CHESS', bot=BOT_CHESS, scenes=chess_scenes, shape='square',
                  hide="header,footer,aside,.ag-top,.ag-foot,.seo-static,.ag-about,#overlay,.ag-toast", canvas='div#board', url='game.youooo.com/chess.html',
                  tags='#chess #chesspuzzle #boardgames #strategygames #browsergames'),
    'checkers': dict(page='checkers.html', name='CHECKERS', bot=BOT_CHECKERS, scenes=checkers_scenes, shape='square',
                     hide="header,footer,aside,.ag-top,.ag-foot,.seo-static,.ag-about,#overlay,.ag-toast", canvas='div#board', url='game.youooo.com/checkers.html',
                     tags='#checkers #draughts #boardgames #strategygames #browsergames'),
    'domino': dict(page='domino.html', name='DOMINO · دومنة', bot=BOT_DOMINO, scenes=domino_scenes, shape='tall',
                   hide="header,footer,aside,.ag-top,.ag-foot,.ag-head,.seo-static,.ag-about,#overlay,.ag-toast,.dm-ctl", canvas='section#stage', url='game.youooo.com/domino.html',
                   tags='#دومنة #دومينو #العراق #ألعاب #youooogames', arabic=True),
}

# ---------------------------------------------------------------- local server
def serve(port):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=SITE)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(('127.0.0.1', port), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

# ---------------------------------------------------------------- recording
async def record(game, scenes, work, port):
    import time
    from playwright.async_api import async_playwright
    G = GAME[game]
    vw, vh = {'wide': (1280, 720), 'square': (800, 800), 'tall': (760, 1080), 'slim': (700, 1120)}[G['shape']]
    css = (f"html,body{{margin:0!important;background:#000!important;overflow:hidden!important}} {G['hide']}{{display:none!important}}"
           f" {G['canvas']}{{position:fixed!important;left:0!important;top:0!important;width:{vw}px!important;height:{vh}px!important;z-index:9999!important;max-width:none!important;max-height:none!important}}")
    clips = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required'])
        for i, sc in enumerate(scenes):
            d = os.path.join(work, f'raw{i}')
            t_ctx = time.time()
            ctx = await b.new_context(viewport={'width': vw, 'height': vh}, record_video_dir=d, record_video_size={'width': vw, 'height': vh})
            pg = await ctx.new_page()
            await pg.goto(f'http://127.0.0.1:{port}/{G["page"]}')
            await pg.add_style_tag(content=css)
            await pg.evaluate("window.dispatchEvent(new Event('resize'))")
            await pg.wait_for_timeout(900)
            if sc.get('bot', True): await pg.evaluate(G['bot'])
            await pg.evaluate(sc['start'])
            t_start = time.time()
            if sc.get('extra'): await pg.evaluate(sc['extra'])
            track = []
            while time.time() - t_start < sc['pre'] + sc['dur'] + .3:
                try: fx = await pg.evaluate(TRACK[game])
                except Exception: fx = .5
                track.append((time.time() - t_ctx, float(fx)))
                await pg.wait_for_timeout(150)
            await ctx.close()
            off = (t_start - t_ctx) + sc['pre']
            clips.append(dict(src=glob.glob(os.path.join(d, '*.webm'))[0], off=off, dur=sc['dur'], track=[(t - off, x) for t, x in track]))
        await b.close()
    return clips

# ---------------------------------------------------------------- overlays
def _fonts():
    from PIL import ImageFont
    return (lambda s: ImageFont.truetype(FONT_MARK, s)), (lambda s: ImageFont.truetype(FONT_BOLD, s) if FONT_BOLD else ImageFont.load_default())

def overlay(game, hook, path):
    """Top hook text and a slim brand bar; everything else transparent so the gameplay shows."""
    from PIL import Image, ImageDraw
    PM, IF = _fonts(); G = GAME[game]
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    from PIL import ImageFont
    f = ImageFont.truetype(FONT_AR, 104) if G.get('arabic') else PM(96)
    bb = d.multiline_textbbox((0, 0), hook, font=f, align='center', spacing=12, stroke_width=10)
    d.multiline_text(((W - (bb[2] - bb[0])) / 2 - bb[0], 70 - (25 if G.get('arabic') else 0)), hook, font=f, fill=(255, 255, 255), align='center', spacing=12, stroke_width=10, stroke_fill=(10, 10, 12))
    # brand bar
    d.rounded_rectangle((140, 1745, W - 140, 1845), radius=50, fill=(10, 10, 12, 200))
    t = f"{G['name']}  ·  game.youooo.com"; fb = IF(40); tw = d.textlength(t, font=fb)
    d.text(((W - tw) / 2, 1773), t, font=fb, fill=(255, 255, 255))
    im.save(path)

def cta(game, path):
    """Call to action for the last two seconds."""
    from PIL import Image, ImageDraw
    PM, IF = _fonts(); G = GAME[game]
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((70, 1180, W - 70, 1640), radius=40, fill=(12, 12, 14, 225))
    def c(y, txt, font, fill):
        tw = d.textlength(txt, font=font); d.text(((W - tw) / 2, y), txt, font=font, fill=fill)
    from PIL import ImageFont
    AR = lambda n: ImageFont.truetype(FONT_AR, n)
    c(1195 if G.get('arabic') else 1215, 'العب مجاناً' if G.get('arabic') else 'PLAY FREE', AR(118) if G.get('arabic') else PM(120), (255, 60, 70))
    d.rounded_rectangle((120, 1375, W - 120, 1500), radius=30, fill=(243, 238, 225, 255))
    c(1385, 'game.youooo.com', PM(84), (17, 17, 17))
    c(1525 if G.get('arabic') else 1540, 'بدون تحميل، الرابط بالبايو' if G.get('arabic') else 'no download · link in bio', AR(50) if G.get('arabic') else IF(44), (233, 228, 218))
    im.save(path)

def crop_expr(track, src_w, crop_w, dur):
    """ffmpeg expression for a crop window that follows the player smoothly."""
    pts = [(t, x) for t, x in track if -0.2 <= t <= dur + .3]
    if not pts: return str((src_w - crop_w) // 2)
    sm = []  # smooth over ~0.9 s so the camera glides
    for i, (t, x) in enumerate(pts):
        win = [xx for tt, xx in pts if abs(tt - t) <= .45]
        sm.append((max(0, t), sum(win) / len(win)))
    sm = sm[::2] or sm
    def px(fx): return max(0, min(src_w - crop_w, fx * src_w - crop_w / 2))
    expr = f"{px(sm[-1][1]):.1f}"
    for (t0, x0), (t1, x1) in reversed(list(zip(sm, sm[1:]))):
        if t1 <= t0: continue
        a, b = px(x0), px(x1)
        expr = f"if(lt(t,{t1:.2f}),{a:.1f}+({b - a:.1f})*(t-{t0:.2f})/{t1 - t0:.2f},{expr})"
    return f"if(lt(t,{sm[0][0]:.2f}),{px(sm[0][1]):.1f},{expr})"

# ---------------------------------------------------------------- music
def music(path, seconds, seed):
    import numpy as np
    rng = random.Random(seed); sr = 44100; n = int(sr * seconds); out = np.zeros(n)
    root = rng.choice([43, 45, 47, 40]); bpm = rng.choice([140, 150, 160]); step = 60 / bpm / 2
    scale = [0, 2, 3, 5, 7, 8, 10]; prog = rng.choice([[0, 0, 5, 6], [0, 5, 3, 4], [0, 3, 5, 4]])
    lead = [rng.choice([-1, 0, 2, 3, 4, 5, 6]) for _ in range(16)]
    midi = lambda m: 440 * 2 ** ((m - 69) / 12)
    note = lambda dg, o: root + scale[dg % 7] + 12 * (o + dg // 7)
    def add(t0, f, d, kind, v):
        a = int(t0 * sr); L = min(int(d * sr), n - a)
        if L <= 0: return
        t = np.arange(L) / sr; w = 2 * (t * f % 1) - 1 if kind == 'saw' else np.sign(np.sin(2 * np.pi * f * t))
        out[a:a + L] += w * np.exp(-t * 6) * v
    s, t = 0, 0.0
    while t < seconds:
        dg = prog[(s // 16) % 4]; add(t, midi(note(dg, 0)), step * .9, 'saw', .22)
        if s % 4 == 0:
            L = min(int(.16 * sr), n - int(t * sr)); tt = np.arange(L) / sr; f = 150 * np.exp(-tt * 25) + 40
            out[int(t * sr):int(t * sr) + L] += np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-tt * 18) * .9
        if s % 8 == 4:
            L = min(int(.09 * sr), n - int(t * sr)); out[int(t * sr):int(t * sr) + L] += np.random.uniform(-1, 1, L) * np.linspace(1, 0, L) * .35
        if lead[s % 16] >= 0 and s % 32 >= 16: add(t, midi(note(dg + lead[s % 16], 2)), step * .8, 'sq', .07)
        s += 1; t += step
    fade = int(1.2 * sr); out[-fade:] *= np.linspace(1, 0, fade); out = out / np.max(np.abs(out)) * .85
    with wave.open(path, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((out * 32767).astype(np.int16).tobytes())

def ff(*args):
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', *args], check=True)

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--plan', action='store_true', help="print today's games (one per line) and exit")
    ap.add_argument('--game', choices=GAMES); ap.add_argument('--day', type=int); ap.add_argument('--out', default=os.path.join(SITE, '..', 'reel-out'))
    a = ap.parse_args()
    day = a.day if a.day is not None else (dt.date.today() - EPOCH).days
    if a.plan: print('\n'.join(plan(day))); return
    game = a.game or GAMES[day % len(GAMES)]
    rng = random.Random(day * 7919 + 17)
    out = os.path.abspath(a.out); work = os.path.join(out, 'work'); shutil.rmtree(work, ignore_errors=True); os.makedirs(work)
    port = 8800 + rng.randint(0, 90); srv = serve(port)
    scenes = GAME[game]['scenes'](rng)
    clips = asyncio.run(record(game, scenes, work, port)); srv.shutdown()
    parts = []
    G = GAME[game]; wide = G['shape'] == 'wide'
    hook = rng.choice(HOOKS[game])
    ov = os.path.join(work, 'ov.png'); overlay(game, hook, ov)
    ctap = os.path.join(work, 'cta.png'); cta(game, ctap)
    for i, c in enumerate(clips):
        dur, off = c['dur'], c['off']; last = i == len(clips) - 1
        if wide:
            cw = 576; xexpr = crop_expr(c['track'], 1280, cw, dur)
            fg = f"[b]crop=w={cw}:h=720:x='{xexpr}':y=0,scale=1080:1350[fg];[bg][fg]overlay=0:340[v0]"
        elif G['shape'] == 'tall':
            fg = "[b]scale=992:1410[fg];[bg][fg]overlay=44:335[v0]"
        elif G['shape'] == 'slim':
            fg = "[b]scale=880:1408[fg];[bg][fg]overlay=100:335[v0]"
        else:
            fg = "[b]scale=1080:1080[fg];[bg][fg]overlay=0:420[v0]"
        cta_f = f";[v0][3:v]overlay=0:0:enable='gte(t,{max(0, dur - 2.2):.2f})'[v1]" if last else ";[v0]null[v1]"
        flt = (f"[0:v]trim=start={off:.2f}:duration={dur},setpts=PTS-STARTPTS,fps={FPS},split[a][b];"
               f"[a]scale=-2:{H},crop={W}:{H},boxblur=24:2,eq=brightness=-0.18[bg];{fg}{cta_f};"
               f"[v1][1:v]overlay=0:0,format=yuv420p[out]")
        tmp = os.path.join(work, f'tmp{i}.mp4'); dst = os.path.join(work, f'sc{i}.mp4')
        ff('-i', c['src'], '-loop', '1', '-i', ov, '-f', 'lavfi', '-i', 'anullsrc', '-loop', '1', '-i', ctap, '-filter_complex', flt, '-map', '[out]',
           '-t', str(dur), '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp)
        os.replace(tmp, dst); parts.append(dst)
    lst = os.path.join(work, 'list.txt'); open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
    silent = os.path.join(work, 'silent.mp4'); ff('-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', silent)
    total = sum(c['dur'] for c in clips); wav = os.path.join(work, 'music.wav'); music(wav, total + .5, day)
    name = f"{game}-reel-{dt.date.today()}.mp4"; final = os.path.join(out, name); tmp = final + '.tmp.mp4'
    ff('-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', tmp)
    os.replace(tmp, final)
    # a smaller copy (< 3.8 MB) for browser uploads
    small = final.replace('.mp4', '-upload.mp4')
    ff('-i', final, '-vf', 'scale=720:1280', '-c:v', 'libx264', '-b:v', '900k', '-maxrate', '1100k', '-bufsize', '2000k', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', small + '.tmp.mp4')
    os.replace(small + '.tmp.mp4', small)
    G = GAME[game]
    hooks = {'ink': ['I built a stickman fighting game with AI 🖋️', 'Parry. Draw. Throw them in the shredder. 👊', 'Can you beat the Editor? 🖋️'],
             'math': ['A math game my kids actually ask to play 🧮', 'Punch the right answer to win 👊', 'Math practice that feels like a video game 🎮'],
             'gems': ['Free match-3 with no ads 💎', 'That satisfying combo feeling 💎', 'How far can you get? 💎'],
             'juice': ['Swipe the fruit. Make juice. 🍉🍊', 'How much fruit can you juice in 60 seconds? 🍉', 'My family asked for a fruit swiping game, so I made one 🍉'],
             'snake': ['Classic Snake, free and no ads 🐍', 'How long can you make the snake? 🐍', 'The game everyone played on their first phone 🐍'],
             'chess': ['Free chess in your browser ♟️', 'Play chess against the computer, no sign-up ♟️', 'Quick game of chess? ♟️'],
             'checkers': ['Free checkers in your browser 🔴⚫', 'Double jump! 🔴⚫', 'Play checkers against the computer or a friend 🔴⚫'],
             'domino': [''],
             'merge': ['Can you grow a watermelon? 🍉', 'The most satisfying puzzle game 🍉', 'Just one more drop... 🍒➡️🍉']}[game]
    ask = {'ink': ['Which boss looks hardest? 👇', 'Rate this combo 1-10 👇', 'Would you play this? 👇'],
           'math': ['Comment the answer 👇', 'How fast can your kid solve it? 👇', 'Too easy or too hard? 👇'],
           'gems': ['How many moves would you need? 👇', 'Rate the combo 1-10 👇', 'Satisfying or not? 👇'],
           'juice': ['What\'s your best score? 👇', 'Biggest combo you can get? 👇', 'Classic or Rush? 👇'],
           'snake': ['What\'s your high score? 👇', 'Did you play this as a kid? 👇', 'Easy, normal or fast? 👇'],
           'chess': ['What\'s the best move here? 👇', 'Who wins: white or black? 👇', 'Easy, medium or hard? 👇'],
           'checkers': ['Who wins this one? 👇', 'Do you always take the jump? 👇', 'Checkers or chess? 👇'],
           'domino': [''],
           'merge': ['What fruit did you reach? 👇', 'Satisfying or stressful? 👇', 'Best score you can get? 👇']}[game]
    if G.get('arabic'):
        caption = (rng.choice(['دومنة أونلاين مع أهلك وأصدقائك، حتى لو كل واحد ببلد 🎲', 'أربعة لاعبين، فريقين، ودومنة على الطريقة اللي نعرفها 🎲', 'أنا بتكساس وأخوي بالعراق، ونلعب دومنة سوا كل يوم 🎲'])
                   + "\n" + rng.choice(['سوّي غرفة وابعث الرابط لأهلك 👇', 'منو أحسن لاعب دومنة بعائلتكم؟ 👇', 'تاك لصديق تريد تغلبه 👇'])
                   + "\n\nمجاناً بالمتصفح، على التلفون أو الكمبيوتر. بدون تحميل وبدون تسجيل.\n"
                   + f"▶️ العب: {G['url']} (الرابط بالبايو)\n\n{G['tags']}")
        open(os.path.join(out, f'{game}-caption-{dt.date.today()}.txt'), 'w').write(caption)
        print(json.dumps({'game': game, 'reel': final, 'upload': small, 'seconds': total, 'caption': caption}, ensure_ascii=False))
        return
    caption = (f"{rng.choice(hooks)}\n{rng.choice(ask)}\n\n{G['name']} is free in your browser, on phone or computer. No download, no sign-up.\n"
               f"▶️ Play: {G['url']} (link in bio)\n\n{G['tags']} #youooogames")
    open(os.path.join(out, f'{game}-caption-{dt.date.today()}.txt'), 'w').write(caption)
    print(json.dumps({'game': game, 'reel': final, 'upload': small, 'seconds': total, 'caption': caption}, ensure_ascii=False))

if __name__ == '__main__':
    main()
