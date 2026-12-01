# lightkeeper-arcade-game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/sharklin-max/lightkeeper-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/sharklin-max/lightkeeper-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**灯塔守夜 LIGHTKEEPER** — an original arcade game for make.fun's "Make the best arcade game" bounty. You are the keeper of the last lighthouse on a fog-drowned sea. Sweep your light across the dark to burn the things crawling out of it: mouse aims the beam, holding the button focuses it (narrower, hotter, drains oil). 15 wave types, 10 enemy kinds, 24 powerups, 10 bosses, 37 achievements, 16 upgrade levels, 4 fog-sea weather events, 3 combo milestones, combo multiplier, wave medals, and a high-score last-run replay.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome
```

Or open `game/index.html` directly in Chrome — the game is pure static files with zero network requests; all sound is synthesized with WebAudio.

## How it plays

- **Aim**: mouse (or A / D / arrow keys). **Focus**: hold left mouse button, Space or Shift — the beam narrows, damage triples, oil drains.
- **Lives**: enemies that reach the rock cost 1 life. **Waves**: clear a wave to open the upgrade shop (spend salvage on 4 tracks × 4 levels) and buy the daily powerup. Every 5th wave is a boss.
- **Weather**: from wave 2 on, a wave may roll fog (shorter beam, +25% score), rain (faster enemies, +50% salvage), blood moon (double score, tougher enemies) or aurora (double oil regen, longer combo window).
- **Combo milestones**: chaining kills to x4 refills oil, x6 pays salvage, x8 drops a free powerup.
- **Score**: kills × combo multiplier (up to x8), wave-clear bonuses, medals (gold / silver / bronze per wave).
- **Screenshots**: `game/index.html?shot=play|boss|upgrade|end&seed=1` renders a deterministic staged frame for screenshots.

## Layout

- `game/` — the playable game (static files only): `index.html`, `src/config.js` (all data tables), `src/world.js` (sea, enemies, beam), `src/render.js` (canvas drawing + HUD), `src/main.js` (loop, scoring, upgrades, achievements), `src/input.js`, `src/audio.js`, `src/random.js`, `src/shots.js` (screenshot staging).
- `screenshots/` — real renders of the game's own code.
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r5c7y61f&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
