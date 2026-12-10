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
FONT_BOLD = next((f for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf'] if os.path.exists(f)), None)
W, H, FPS = 1080, 1920, 30
GAMES = ['ink', 'math', 'gems']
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

# ---------------------------------------------------------------- scenes
def ink_scenes(rng):
    riots = [12, 13, 14, 16, 17, 18, 9, 10]
    bosses = [(3, 'THE ERASER WIPES\nTHE FLOOR AWAY'), (7, 'HIGHLIGHTER SWEEPS\nNEON LASERS'), (11, 'STAPLER PINS YOU\nTO THE PAGE'), (15, 'THE SHARPIE TWINS\nSWAP PLACES'), (19, 'THE FINAL BOSS\nREWRITES THE RULES')]
    oc = "setTimeout(()=>{const g=window.__ink.game; for(let i=0;i<5;i++) window.__ink.spawn('scribble', 200+i*140); g.rage=100; window.__ink.input.rageP=true;}, 600)"
    out = [dict(start=f"window.__ink.start('story',{rng.choice(riots)})", pre=1.5, dur=6, cap=rng.choice(['THROW THEM IN\nTHE SHREDDER', 'ONE STICKMAN.\nFIVE GANGS.', 'PARRY. DRAW.\nTHROW.']))]
    out.append(dict(start=f"window.__ink.start('story',{rng.choice(riots)})", pre=1.2, dur=5, extra=oc, cap='OVERCLOCK:\nEVERY KILL CHAINS'))
    for st, cap in rng.sample(bosses, 2):
        extra = "setTimeout(()=>{const g=window.__ink.game; g.rules={gflip:true,swap:false,mirror:false}; g.ruleName='gflip'; g.ruleT=6; g.banner={title:'RULE REWRITTEN',sub:'GRAVITY IS UPSIDE DOWN',t:2,red:true};}, 900)" if st == 19 else ''
        out.append(dict(start=f"window.__ink.start('story',{st})", pre=2.4, dur=5.5, extra=extra, cap=cap))
    out.append(dict(start='void 0', pre=0.5, dur=4, cap='FREE. NO DOWNLOAD.\nPLAY ON YOUR PHONE', bot=False))
    return out

def math_scenes(rng):
    lv = rng.sample([0, 2, 4, 7, 9, 12, 14, 17, 20, 23, 25, 27], 3)
    caps = ['PUNCH THE RIGHT\nANSWER TO PASS', 'MATH MONSTERS\nEVERYWHERE', 'SOLVE IT OR\nGET KNOCKED BACK', 'KIDS ASK TO\nPLAY THIS ONE']
    rng.shuffle(caps)
    out = [dict(start=f"window.__math.start({l})", pre=1.0, dur=6, cap=caps[k]) for k, l in enumerate(lv)]
    out.append(dict(start="window.__math.start(29)", pre=1.5, dur=6, cap='BEAT THE\nEQUATION EMPEROR'))
    out.append(dict(start='void 0', pre=0.5, dur=4, cap='FREE MATH GAME\nFOR KIDS', bot=False))
    return out

def gems_scenes(rng):
    lv = rng.sample(list(range(3, 40)), 2)
    return [dict(start=f"window.__gems.startLevel({lv[0]})", pre=2.0, dur=9, cap=rng.choice(['SATISFYING\nCOMBOS', 'MATCH 3.\nNO ADS.'])),
            dict(start=f"window.__gems.startLevel({lv[1]})", pre=2.0, dur=9, cap=rng.choice(['CHAIN REACTIONS\nFOR DAYS', 'HOW FAR CAN\nYOU GET?'])),
            dict(start="window.__gems.showMap()", pre=0.6, dur=4, cap='100% FREE\nPLAY IN YOUR BROWSER', bot=False)]

GAME = {
    'ink': dict(page='ink-riot.html', name='INK RIOT', logo=('INK ', 'RIOT'), bot=BOT_INK, scenes=ink_scenes, shape='wide',
                hide="header,.ody-tip,#touch,footer,.rot-ask,.ody-info", canvas='canvas#game',
                hook='I built this stickman fighting game with AI', modes='Story · Daily Riot · Arena · Boss Rush',
                url='game.youooo.com/ink-riot.html',
                tags='#indiegame #gamedev #stickman #browsergames #fightinggame'),
    'math': dict(page='stickman-math.html', name='STICKMAN MATH QUEST', logo=('STICKMAN ', 'MATH'), bot=BOT_MATH, scenes=math_scenes, shape='wide',
                 hide="header,.ody-tip,#touch,footer,.rot-ask,.ody-info,.mq-shop", canvas='canvas#game',
                 hook='A math game kids actually want to play', modes='30 levels · Daily Challenge · Boss fight',
                 url='game.youooo.com/stickman-math.html',
                 tags='#mathgames #kidsgames #homeschool #edtech #browsergames'),
    'gems': dict(page='gems-crush.html', name='GEMS CRUSH', logo=('GEMS ', 'CRUSH'), bot=BOT_GEMS, scenes=gems_scenes, shape='square',
                 hide="header,footer,.ag-top,.ag-foot,.seo-static", canvas='canvas#board',
                 hook='Free match-3, no ads, no download', modes='Hundreds of levels · Boosters · Daily play',
                 url='game.youooo.com/gems-crush.html',
                 tags='#match3 #puzzlegame #casualgames #browsergames #satisfying'),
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
    from playwright.async_api import async_playwright
    G = GAME[game]
    vw, vh = (1280, 720) if G['shape'] == 'wide' else (800, 800)
    css = (f"html,body{{margin:0!important;background:#000!important;overflow:hidden!important}} {G['hide']}{{display:none!important}}"
           f" {G['canvas']}{{position:fixed!important;left:0!important;top:0!important;width:{vw}px!important;height:{vh}px!important;z-index:9999!important;max-width:none!important;max-height:none!important}}")
    clips = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required'])
        for i, sc in enumerate(scenes):
            d = os.path.join(work, f'raw{i}')
            ctx = await b.new_context(viewport={'width': vw, 'height': vh}, record_video_dir=d, record_video_size={'width': vw, 'height': vh})
            pg = await ctx.new_page()
            await pg.goto(f'http://127.0.0.1:{port}/{G["page"]}')
            await pg.add_style_tag(content=css)
            await pg.evaluate("window.dispatchEvent(new Event('resize'))")
            await pg.wait_for_timeout(900)
            if sc.get('bot', True): await pg.evaluate(G['bot'])
            await pg.evaluate(sc['start'])
            if sc.get('extra'): await pg.evaluate(sc['extra'])
            await pg.wait_for_timeout(int((sc['pre'] + sc['dur']) * 1000) + 300)
            await ctx.close()
            clips.append((glob.glob(os.path.join(d, '*.webm'))[0], 0.9 + sc['pre'], sc['dur'], sc['cap']))
        await b.close()
    return clips

# ---------------------------------------------------------------- overlays
def overlay(game, cap, path):
    from PIL import Image, ImageDraw, ImageFont
    G = GAME[game]
    PM = lambda s: ImageFont.truetype(FONT_MARK, s)
    IF = lambda s: ImageFont.truetype(FONT_BOLD, s) if FONT_BOLD else ImageFont.load_default()
    wide = G['shape'] == 'wide'
    gy, gh = (650, 608) if wide else (520, 1080)
    im = Image.new('RGBA', (W, H), (21, 18, 20, 255)); d = ImageDraw.Draw(im)
    def center(y, text, font, fill, spacing=10):
        bb = d.multiline_textbbox((0, 0), text, font=font, align='center', spacing=spacing)
        d.multiline_text(((W - (bb[2] - bb[0])) / 2 - bb[0], y), text, font=font, fill=fill, align='center', spacing=spacing)
    d.rectangle((0, 0, W, 220 if wide else 190), fill=(243, 238, 225, 255))
    a, bword = G['logo']; size = 150 if len(a + bword) < 12 else 104
    f = PM(size); w1 = d.textlength(a, font=f); w2 = d.textlength(bword, font=f); x = (W - w1 - w2) / 2; y0 = 22 if wide else 12
    d.text((x, y0), a, font=f, fill=(17, 17, 17)); d.text((x + w1, y0), bword, font=f, fill=(200, 20, 28))
    if wide:
        center(250, G['hook'], IF(38), (233, 228, 218)); center(330, cap, PM(84), (255, 255, 255), 14)
    else:
        center(215, G['hook'], IF(36), (233, 228, 218)); center(285, cap, PM(74), (255, 255, 255), 10)
    d.rectangle((0, gy, W, gy + gh), fill=(0, 0, 0, 0))
    d.rectangle((0, gy - 6, W, gy - 1), fill=(200, 20, 28, 255)); d.rectangle((0, gy + gh, W, gy + gh + 5), fill=(200, 20, 28, 255))
    if wide:
        center(1330, 'PLAY FREE', PM(96), (200, 20, 28))
        d.rounded_rectangle((90, 1470, W - 90, 1610), radius=30, fill=(243, 238, 225, 255)); center(1490, 'game.youooo.com', PM(88), (17, 17, 17))
        center(1650, G['modes'], IF(40), (233, 228, 218)); center(1720, 'link in bio', IF(36), (168, 161, 154))
    else:
        d.rounded_rectangle((90, 1640, W - 90, 1770), radius=30, fill=(243, 238, 225, 255)); center(1656, 'game.youooo.com', PM(84), (17, 17, 17))
        center(1800, 'PLAY FREE · link in bio', IF(40), (233, 228, 218))
    im.save(path)
    return gy, gh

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
    ap.add_argument('--game', choices=GAMES); ap.add_argument('--day', type=int); ap.add_argument('--out', default=os.path.join(SITE, '..', 'reel-out'))
    a = ap.parse_args()
    day = a.day if a.day is not None else (dt.date.today() - EPOCH).days
    game = a.game or GAMES[day % 3]
    rng = random.Random(day * 7919 + 17)
    out = os.path.abspath(a.out); work = os.path.join(out, 'work'); shutil.rmtree(work, ignore_errors=True); os.makedirs(work)
    port = 8800 + rng.randint(0, 90); srv = serve(port)
    scenes = GAME[game]['scenes'](rng)
    clips = asyncio.run(record(game, scenes, work, port)); srv.shutdown()
    parts = []
    for i, (src, off, dur, cap) in enumerate(clips):
        ov = os.path.join(work, f'ov{i}.png'); gy, gh = overlay(game, cap, ov)
        fo = dur - .25; tmp = os.path.join(work, f'tmp{i}.mp4'); dst = os.path.join(work, f'sc{i}.mp4')
        ff('-i', src, '-i', ov, '-filter_complex',
           f"[0:v]trim=start={off}:duration={dur},setpts=PTS-STARTPTS,fps={FPS},scale={W}:{gh}[g];[1:v]loop=-1:1,trim=duration={dur},fps={FPS}[b];"
           f"[b][g]overlay=0:{gy}:shortest=1,fade=t=in:st=0:d=0.2,fade=t=out:st={fo}:d=0.25,format=yuv420p",
           '-t', str(dur), '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp)
        os.replace(tmp, dst); parts.append(dst)
    lst = os.path.join(work, 'list.txt'); open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
    silent = os.path.join(work, 'silent.mp4'); ff('-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', silent)
    total = sum(c[2] for c in clips); wav = os.path.join(work, 'music.wav'); music(wav, total + .5, day)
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
             'gems': ['Free match-3 with no ads 💎', 'That satisfying combo feeling 💎', 'How far can you get? 💎']}[game]
    caption = (f"{rng.choice(hooks)}\n\n{G['name']} is free in your browser, on phone or computer. No download, no sign-up.\n"
               f"▶️ Play: {G['url']} (link in bio)\n\n{G['tags']} #youooogames")
    open(os.path.join(out, f'{game}-caption-{dt.date.today()}.txt'), 'w').write(caption)
    print(json.dumps({'game': game, 'reel': final, 'upload': small, 'seconds': total, 'caption': caption}, ensure_ascii=False))

if __name__ == '__main__':
    main()
