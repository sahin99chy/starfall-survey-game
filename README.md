# Starfall Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sahin99chy/starfall-survey-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sahin99chy/starfall-survey-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starfall Survey** is a 2D space exploration game built for the
[make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Fly the survey ship **Kestrel** through the **Veridian Reach** and scan **8 worlds**
before a **300-second survey window** closes. Fuel is a decision: thrust burns it,
HELIOS GATE refuels it, and ice asteroids carry fuel cells. Hull is a decision too:
big asteroids and the star's corona both hurt. Three hidden sites — a derelict
station, an ancient beacon, a crashed probe — each hold an artifact that changes
how the rest of the survey plays: cheaper thrust, longer scan range, a stronger hull.

## How to play

- **W / ↑** thrust · **A D / ← →** steer · **S / ↓** brake
- **Click** to set a navigation target (gold nav line + distance)
- **P** pause · **M** mute · **Space** launch / restart
- Hold inside a planet's scan ring for **4 seconds** to survey it.
- Scan a named planet to reveal its hidden site, then fly in close to claim the artifact.

## Run it

```sh
node serve.ts --port 8080
# open http://localhost:8080
```

No build step, no network, no libraries: plain static files under `game/`
(vanilla JS modules, canvas rendering, procedural WebAudio).

## Layout

- `game/index.html` — canvas, status line, inline SVG favicon
- `game/src/config.js` — constants, planets, sites, belts, palette
- `game/src/random.js` — mulberry32 seeded RNG
- `game/src/world.js` — rules and state (physics, scanning, fuel, hull, score)
- `game/src/input.js` — keyboard + mouse
- `game/src/particles.js` — pooled thrust / burst / pulse / sparkle particles
- `game/src/sound.js` — procedural WebAudio beeps and chimes
- `game/src/render.js` — canvas renderer: starfield, planets, HUD, log, minimap
- `game/src/shots.js` — autopilot + staged scenes (start / play / discovery / end)
- `game/src/main.js` — boot, fixed 1/60s loop, `?shot=...&seed=N` mode
- `main.ts` — hand-in program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `serve.ts` — tiny static server for local testing
- `shots.json` — the 4 staged screenshots, seed 7

## Verification (seed 7, headless sim + desktop Chrome)

- `node --check` passes on all 9 JS modules.
- Headless autopilot sim: **END** wins 8/8 with 3 artifacts in 71.8s
  (score 3521, fuel 125.8, hull 100); **PLAY** 4/8 in 34.0s (score 1807);
  **DISCOVERY** first artifact at 14.6s (score 945); **START** title, score 0, 6.0s.
- Browser playthrough: boots to title, Space launches, W/D fly the ship,
  0 console errors, 0 page errors, 0 failed requests.
- `main.ts` run twice writes byte-identical `dossier.json`.

## License

MIT — see [LICENSE](LICENSE).
