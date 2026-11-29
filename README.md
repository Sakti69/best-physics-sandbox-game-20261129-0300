# best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Sakti69/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Sakti69/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleyard — a 2D physics sandbox game. Build towers, bridges and chaos out of balls,
boxes, planks, wheels, springs, ropes, balloons and bombs, then watch the
physics do what physics does. No build step, no network requests, no assets:
everything is drawn on a canvas and every sound is synthesized with WebAudio.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network requests, no build step.

## Play

Open `game/index.html` in a desktop browser, or serve the folder and visit it:

```sh
node serve.ts
# then open http://localhost:8080/
```

## Controls

| Input | Does |
| --- | --- |
| 1–9, 0 | Select tool: Ball, Box, Plank, Wheel, Spring, Rope, Balloon, Bomb, Pin, Grab |
| W | Weld tool — click two parts to join them rigidly |
| X | Delete tool — click a part to remove it |
| Space | Run / pause the physics |
| R | Reset the level |
| C | Clear all parts |
| G | Flip gravity |
| P | Pause |
| M | Mute |

Click a tool in the bottom toolbar, then click (or drag) on the canvas to
place it. Grab drags parts around. Weld joins two parts so a tower holds
together instead of walking itself apart. Delete removes a part.

## Challenges

- **Sandbox** — free build. No timer, no fail.
- **Tower** — stack and weld boxes into a tower that reaches the star line
  and holds there for 2 seconds.
- **Bridge** — a gap in the ground; build a road so the cart rolls across
  to the flag.
- **Demolition** — a castle of boxes with three golden targets on top. Knock
  every target to the ground with 3 balls and 2 bombs.

Each challenge shows a result panel with height, parts used, time and stars.

## Screenshots

All four are real renders of the game's own code, staged through `?shot=`
with seed 1:

1. `screenshots/1-start.jpg` — title screen over the playground
2. `screenshots/2-build.jpg` — a tower half-built, ghost plank preview
3. `screenshots/3-collapse.jpg` — the demolition castle mid-blast
4. `screenshots/4-result.jpg` — "TOWER COMPLETE!" result panel

## How it works

Verlet particles + distance constraints, fixed 1/60 s step, seeded RNG
(mulberry32), so the same seed always plays the same way. The source lives
under `game/src/`, one job per file: `config.js`, `random.js`, `physics.js`,
`parts.js`, `world.js`, `challenges.js`, `input.js`, `audio.js`, `render.js`,
`shots.js`, `main.js`. `main.ts` builds the submission dossier;
`vendor/makefun-game.ts` is the kit's vendored game wrapper.
