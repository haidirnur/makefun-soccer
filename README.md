# makefun-soccer
[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/haidirnur/makefun-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/haidirnur/makefun-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Stadium Senja** is a 5v5 soccer game played at dusk: Senja FC (amber) vs Bulan FC (sky blue) in a 3-minute match of two 90-second halves, with a full-time whistle, a half-time swap of ends, and a restart after every goal. You control the outfielder nearest the ball — dribble, pass, press, tackle and shoot — against an AI side that marks, presses in pairs, passes out of trouble, shoots at the far corner, and dives with its keeper. Sprinting drains stamina and a tired player slows down, so shaping a move beats chasing the ball: pass to a free teammate, let the keeper's dive guess wrong, and finish from close range. Shots rise and dip, the crowd jumps and roars when the ball crosses the line, and every sound — whistle, kick, post knock, goal cheer — is synthesised in code with WebAudio, no audio files.

## Controls
- **Move:** WASD or arrow keys
- **Pass:** Space
- **Shoot:** J, or click anywhere to shoot toward that point
- **Sprint:** hold Shift (drains stamina)
- **Mute:** M · **Restart match:** R or Enter

## Run it
```sh
node serve.ts
```
Then open http://localhost:8080. No build step, no network requests — everything is static files under `game/`.

## Files
- `game/index.html` — the page, a 1280×800 canvas plus a help bar
- `game/src/config.js` — pitch, rules, speeds, stamina, formations
- `game/src/random.js` — seeded RNG (mulberry32) for deterministic play
- `game/src/audio.js` — WebAudio sound bank: whistle, kick, crowd bed, cheer, post
- `game/src/input.js` — keyboard + mouse input
- `game/src/pitch.js` — pitch geometry and drawing (stripes, boxes, arcs, nets)
- `game/src/ball.js` — ball physics: rolling, rising shots, goal-mouth and net rules
- `game/src/players.js` — team creation, movement, stamina, drawing
- `game/src/ai.js` — pressing, marking, passing, shooting, goalkeeper dives
- `game/src/match.js` — the match state machine: title, countdown, play, goal, half-time, full-time
- `game/src/render.js` — dusk sky, stands, scoreboard, banners, screens
- `game/src/main.js` — boot and game loop, plus staged scenes for screenshots
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's make.fun library, unchanged

---
<sub>Entered on [make.fun](https://make.fun/?ref=16t6wrwd&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
