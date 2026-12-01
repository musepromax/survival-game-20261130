# survival-game-20261130

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/musepromax/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/musepromax/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall Vale** — a tiny original 2D survival game. You are a lone wanderer in a pine vale: gather wood, stone and berries by day, raise a campfire and a shelter, and hold the firelight through the night while wolves circle beyond it. Hunger falls as you work; at zero hunger your health falls with it. Each dawn survived is another day — and another score.

## How to play

- **WASD / Arrow keys** — wander the vale
- **Click a tree, rock or berry bush** — gather wood, stone or berries (walk close first)
- **Click a wolf** — swing your axe (wolves drop meat when you drive them off)
- **[1] Campfire** (5 wood · 3 stone) — click to place; wolves will not step into its light
- **[2] Shelter** (8 wood · 4 stone) — click to place; resting beside it mends your wounds
- **E** — eat a berry · **R** — eat meat · **Esc** — cancel placing · **M** — mute
- **Enter** — begin · **R** on the game-over screen — wander again

Days last 60 seconds, nights 35. Wolves hunt at night and grow bolder each day. Rain comes and goes. Everything — art, sound, music — is hand-made in the game itself: canvas drawing and WebAudio synthesis, no files downloaded, no network requests.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

## Layout

- `game/index.html` + `game/src/*.js` — the whole game, plain ES modules, no build step
  - `config.js` — tuning numbers and colours
  - `random.js` — seeded random generator (deterministic screenshots)
  - `input.js` — keyboard and mouse state
  - `audio.js` — synthesised WebAudio sound effects
  - `world.js` — the rules: gathering, crafting, hunger, day/night, wolves, score
  - `render.js` — canvas drawing, night and firelight, HUD, title and game-over screens
  - `shots.js` — the deterministic `?shot=start|day|night|end` scenes
  - `main.js` — game loop, screens and clicks
- `main.ts` — the make.fun hand-in program (Node 22, standard library only)
- `screenshots/` — four real renders of the game, taken in a browser
- `shots.json` — the `?shot=` query behind each screenshot

<sub>Entered on [make.fun](https://make.fun/?ref=jw2g56ft&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
