# Daily game reels

`python3 reels/make_reel.py` films real gameplay of INK RIOT, Stickman Math Quest or Gems Crush
(rotating by day), frames it as a vertical 1080x1920 reel with captions and the game.youooo.com link,
adds a synth soundtrack, and writes the reel, a smaller upload copy (< 3.8 MB) and a caption file
to `../reel-out/`.

Options: `--game ink|math|gems`, `--day N` (variety seed), `--out DIR`.
Needs Python Playwright, Google Chrome, ffmpeg, Pillow and numpy.
