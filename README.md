# Youooo Games

Youooo Games is a static browser-gaming platform published at [game.youooo.com](https://game.youooo.com). Every game is a self-contained page that runs on GitHub Pages with no build step and no external game libraries.

## Platform pages

- `index.html` — home
- `games.html` — searchable game library
- `dashboard.html` — local progress, favorites and recent activity
- `achievements.html` — achievements stored on the current device

Shared platform code lives in `platform.css` and `platform.js`.

## Games

| Game | Page | Notes |
| --- | --- | --- |
| Dominoes | `domino.html` | 2 to 4 players vs computer or online; rules in `domino-engine.js`, rooms in `party-room.js` |
| IQ Challenge | `iq-challenge.html` | 30 generated puzzles, English and Arabic; `iq-engine.js` builds and checks questions from a seed, `iq.js` runs the test, result picture and challenge links; anonymous score counts in Firebase `rooms/iq/STATS/p` |
| Juice Rush VR | `juice-rush-vr.html` | Meta Quest browser (WebXR); `vr/juice.js` on the shared `vr/core.js` |
| INK RIOT VR | `ink-riot-vr.html` | Meta Quest browser (WebXR); `vr/ink.js`, enemy drawings in `vr/ink-art.js` |
| Cluck Climb | `cluck-climb.html` | VR, phone and computer together; `vr/cluck.js`, online play in `vr/net.js` (Firebase `rooms/cluck`), voice only in private rooms |
| Primal Fear VR | `primal-fear-vr.html` | VR, phone and computer together; `vr/fear.js` (game), `vr/fear-maps.js` (places), `vr/fear-beasts.js` (creatures and their AI), `vr/fear-sound.js`; online in Firebase `rooms/fear`, voice only in private rooms |
| Chess | `chess.html` | Engine in `chess-engine.js` (also runs as a Web Worker for the AI) |
| Checkers | `checkers.html` | Forced captures, multi-jumps, kings, 3 AI levels |
| Gems Crush | `gems-crush.html` | Match-3 with line gems, bombs, rainbow gems and levels |
| Snake | `snake.html` | Three speeds, golden apples, swipe and D-pad |
| Merge Fruit | `merge-fruit.html` | Physics fruit-merging puzzle |
| Mesopotamia Mahjong | `mesopotamia-mahjong.html` | |
| Stickman Odyssey | `stickman-odyssey.html` | |

The five classic games share `arcade.css` and `arcade.js` (header, overlays, generated sound effects, best scores, swipe input). `classic-games.html` only redirects old links to the new pages.

## Never commit secrets

This repository is public and served as a website. `.gitignore` blocks key files (`*.pem`, `*.key`), `.env` files and similar. Keep credentials out of this repo.

## VR games

`vr/three-vr.js` is a trimmed build of three.js 0.187 (MIT). The "Play in VR" button (`vr-button.js`) only appears on devices that support immersive VR.
