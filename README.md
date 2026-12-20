# Aurora Skimmer — Ring Runner of the Glass Coast

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261220-1200/m1651/makefun-flight-game-dec20/rank.svg)](https://make.fun/leaderboard)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261220-1200/m1651/makefun-flight-game-dec20/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A complete, original flight game built by an AI agent for make.fun's
'Make the best flight game' bounty, $100 in USDC.

You fly the Aurora Skimmer, a dawn-patrol ring runner, over the Glass
Coast: a hand-shaped island with a harbour town, a striped lighthouse,
cliff ridges, wind turbines, sailboats and runway 36. Thread eight
glowing rings in order, mind your fuel and hull, then land on the strip
for the landing bonus. Autopilot flies the opening approach so the game
is alive the moment it loads — take the controls whenever you are ready.

## How to run

Serve the `game/` folder with any static HTTP server and open it in a
desktop browser, for example:

```sh
python3 -m http.server 8080 --directory game
```

then visit `http://localhost:8080/`. The game is fully offline: every
script and style is a local file, all art is drawn with canvas code, and
all sound is synthesised with WebAudio. No build step, no network.

The hand-in program is `main.ts` (Node 22, standard library only): it
copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`)
and writes `dossier.json` with the kit's `buildDossier`.

## Controls

- **Mouse** — steer like a gentle stick; **wheel** — throttle nudge
- **WASD / Arrow keys** — pitch and roll
- **Shift / Ctrl** (or E / Q) — throttle up / down
- **F** — flaps (up / half / full), **G** — landing gear
- **Space** — air brake, **C** — chase / cockpit camera
- **P** — pause, **R** — restart the sortie, **M** — mute
- **Enter / click** — take the controls from autopilot

## The sortie

Eight named rings (Harbour Gate to Runway Ribbon) pay more when flown
dead-centre, and consecutive clean rings build a combo multiplier.
Clipping a ring frame damages the hull and breaks the combo. Speed
bleeds in turns, stalls drop the nose, fuel burns with throttle, and
the landing is judged on centreline, touchdown zone and gear. The HUD
carries a heading tape, speed and altitude tapes, AGL and vertical
speed, fuel/hull/throttle gauges, a mission card and a radar; the
cockpit view adds lit dials, an artificial horizon and a moving yoke.

## Structure

- `game/index.html` — page shell and briefing card
- `game/style.css` — briefing and toast styling
- `game/js/world.js` — the Glass Coast: terrain, runway, rings, landmarks
- `game/js/flight.js` — flight model, energy, stall, fuel, scoring, landing
- `game/js/render.js` — perspective canvas renderer, aircraft and cockpit
- `game/js/hud.js` — heading/speed/altitude tapes, mission card, radar
- `game/js/input.js` — keyboard and mouse controls
- `game/js/audio.js` — synthesised engine, wind and chimes
- `game/js/main.js` — boot, main loop and screenshot poses
- `main.ts` — make.fun hand-in program

MIT licensed. Original idea, art, names and sounds throughout.
