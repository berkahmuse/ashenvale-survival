[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/berkahmuse/ashenvale-survival/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/berkahmuse/ashenvale-survival/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

# Ashenvale — Survive the Long Night

An original top-down survival game, built for the
[make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200).
You are Ash, a ranger waking in a valley of ash and ember after the wildfire.
Gather by day, raise a hearth before dark, and keep the ashwolves at bay
until morning — then do it all again, one night harder than the last.

## How to play

Serve `game/` with any static server (`node serve.ts` → http://localhost:8081)
and open it in a desktop browser. No network requests, no build step.

- **WASD / arrows** — move
- **Mouse click (or hold)** — swing your hatchet / spear toward the cursor:
  chop pines for wood, mine rocks for stone, pick emberberries, fight ashwolves
- **1** — build a hearth (5 wood + 3 stone). Its light keeps ashwolves back
  and slowly heals you while you are fed
- **2** — raise a stake barricade (4 wood) that blocks wolves
- **3** — craft a spear (3 wood + 2 stone): longer reach, double damage
- **F** — eat an emberberry (+30 hunger), **G** — eat meat (+35 hunger)
- **R** — stoke a nearby hearth with 1 wood (+60 s of fire)
- **P** — pause, **M** — mute

## Surviving

- **Hunger** drains steadily; at zero, you starve. Berries regrow on bushes,
  and a slain ashwolf drops meat.
- **Day and night**: one full day lasts 90 seconds. At dusk the ashwolves
  come — a bigger pack each night. They circle a lit hearth instead of
  charging through its light, so shelter by the fire and strike when they
  come close.
- **Ash storms** roll in without warning, tearing at your fire twice as fast.
  Keep wood in hand and the hearth fed.
- **Score**: nights survived, ashwolves slain, and everything you gathered.

## What is in the game

- `game/index.html` — the page; `game/src/` — one file per job:
  `config.js` (tuning), `random.js` (seeded RNG), `world.js` (the sim:
  gathering, crafting, wolves, weather, day/night), `render.js` (canvas
  drawing, firelight and night lighting, HUD), `input.js` (keyboard +
  mouse), `audio.js` (synthesized Web Audio effects, no sound files),
  `shots.js` (deterministic staged scenes for screenshots),
  `main.js` (fixed-step loop and screens).
- All art is drawn in code and all sound is synthesized at run time: the
  game ships no external assets and makes no network requests.
- `screenshots/` — 4 frames of the real game (title, day gathering, night
  by the hearth, morning of day 2), staged deterministically with
  `?shot=title|day|night|dawn&seed=7` (see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).
