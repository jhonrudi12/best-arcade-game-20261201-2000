[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/jhonrudi12/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/jhonrudi12/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# NOVA SALVAGE

A neon single-screen arena arcade game. You pilot a salvage skiff through a
debris field: blast twelve kinds of enemy ships, scoop up the glowing cores
they drop, and chain those cores into a combo multiplier before it decays —
while asteroids, enemy fire and three rotating arena hazards try to end the
run. Bosses wait on waves 5, 10 and 15, six power-ups turn the fight around,
and a Nova Bomb clears the sky when it gets too crowded.

- **Controls:** mouse steers, WASD / arrows move, click or Space fires,
  Shift or right-click drops a Nova Bomb, P pauses, M mutes, R restarts
  instantly from game over.
- **Depth:** 12 enemy types with distinct movement and attack patterns, 12
  named wave patterns that escalate endlessly, 3 bosses with attack phases
  and HP bars, 6 power-ups, and a scoring system that pays for risk —
  kill points, core-chain combos (x2–x8), near-miss GRAZE bonuses,
  wave-clear and boss bonuses, and a risk bonus for collecting cores at
  one life.
- **Feel:** particles, screen shake, floating score text, hit flashes,
  engine trail, parallax starfield, animated nebula, and 100% synthesised
  WebAudio sound effects plus a procedural music loop. No audio files, no
  network requests, no libraries — vanilla JavaScript and Canvas 2D.

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
cd game
python3 -m http.server
```

Then open http://localhost:8000 in Chrome. Screenshot scenes are built
into the game itself: `?shot=title`, `?shot=play`, `?shot=boss` and
`?shot=gameover` (with `&seed=N`) fast-forward the real simulation to that
state.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tuning table
- `game/src/random.js` — seeded RNG
- `game/src/audio.js` — synthesised SFX and music
- `game/src/input.js` — keyboard and mouse
- `game/src/enemies.js` — the 12 enemy types
- `game/src/bosses.js` — the 3 bosses
- `game/src/powerups.js` — the 6 power-ups
- `game/src/world.js` — state, waves, hazards, scoring and combo
- `game/src/render.js` — canvas drawing, HUD and screens
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — game loop and wiring
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards
