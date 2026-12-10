# Daily game reels

`python3 reels/make_reel.py` films real gameplay of INK RIOT, Stickman Math Quest or Gems Crush
(rotating by day), frames it full-screen (9:16, zoomed, camera follows the player) with a challenge hook,
a game.youooo.com brand bar and a PLAY FREE call to action in the last 2 seconds,
adds a synth soundtrack, and writes the reel, a smaller upload copy (< 3.8 MB) and a caption file
to `../reel-out/`.

Options: `--game ink|math|gems`, `--day N` (variety seed), `--out DIR`.
Needs Python Playwright, Google Chrome, ffmpeg, Pillow and numpy.
