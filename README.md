# Ember Drift

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/1WEIpeng1/ember-drift/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/1WEIpeng1/ember-drift/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon salvage-arena arcade game for the [make.fun "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

Pilot the ember-skiff through waves of drifting hostiles. Blast cinders, darts,
spinners and splitters; chain kills into combos; close-range kills pay a BRAVE
bonus; grab ember shards and the rare hull heart. Three hull hearts, then it is
game over.

## How to play

- WASD / arrow keys — fly
- Mouse — aim
- Click or Space — fire
- Shift or right-click — dash (brief invulnerability)
- P — pause, M — mute, R — restart after game over

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only: `game/index.html` opens in desktop Chrome and plays with no
network request. All art is drawn in code and all sound is synthesised with
WebAudio; there are no asset files to fetch.

## Entry

- Owner: 1WEIpeng1
- Referral: e9tba3gz
- Competition: best-arcade-game-20261201-2000
- License: MIT

## Files

- `game/src/config.js` — tuning numbers
- `game/src/random.js` — seeded random numbers
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — synthesised sound effects and music
- `game/src/world.js` — game state, waves, collisions, scoring
- `game/src/render.js` — canvas drawing, HUD and screens
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — the hand-in program (copies `game/` and `screenshots/`, writes `dossier.json`)
