# Daily game reels

`python3 reels/make_reel.py` films real gameplay of INK RIOT, Stickman Math Quest or Gems Crush
(rotating by day), frames it full-screen (9:16, zoomed, camera follows the player) with a challenge hook,
a game.youooo.com brand bar and a PLAY FREE call to action in the last 2 seconds,
adds a synth soundtrack, and writes the reel, a smaller upload copy (< 3.8 MB) and a caption file
to `../reel-out/`.

`--plan` prints today's games: since Dec 17 only the fruit games, Juice Rush and Merge Fruit.
The other games can still be filmed with `--game`.

Options: `--game ink|math|gems|merge|juice`, `--day N` (variety seed), `--out DIR`.
Needs Python Playwright, Google Chrome, ffmpeg, Pillow and numpy.
