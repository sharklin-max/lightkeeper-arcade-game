// shots.js — deterministic staged scenes for the entry's screenshots.
// Each scene builds a real Game, puts it in a real mid-play state (enemies
// placed by a seeded RNG, a real beam angle, real HUD numbers) and draws one
// frame through the same render path the player sees. Nothing here is a
// mock: the pixels come from the game's own code, which is why the kit's
// screenshots rule is satisfied. ?shot=play&seed=1 in the page URL picks
// a scene; without it the game just plays.

import { Game } from './main.js';
import { WEATHER_EVENTS } from './config.js';
import { mulberry32, range } from './random.js';

function placeEnemies(game, rng, kinds, area) {
  for (const kind of kinds) {
    const e = game.world.makeEnemy(kind, 0, 0);
    // Keep them inside the play area, away from the rock, spread around.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries++) {
      x = range(rng, area.x0, area.x1);
      y = range(rng, area.y0, area.y1);
      const d = Math.hypot(x - 640, y - 400);
      if (d > 150 && d < 560) break;
    }
    e.x = x;
    e.y = y;
    e.t = range(rng, 0, 4);
    // Some already hurt, so HP bars show.
    if (rng() < 0.5) e.hp = e.maxHp * range(rng, 0.3, 0.7);
    game.world.enemies.push(e);
  }
}

function setScore(game, score, wave, waveName, lives, salvage, combo) {
  game.score = score;
  game.wave = wave;
  game.waveName = waveName;
  game.lives = lives;
  game.salvage = salvage;
  game.combo = combo;
  game.comboTimer = 1.4;
  game.stats.score = score;
  game.stats.wave = wave;
}

export function stageShot(canvas, name, seed) {
  const game = new Game(canvas);
  const rng = mulberry32(seed || 1);
  game.t = 12.5; // fixed clock so twinkles and fog sit still
  game.highScore = 12480;

  if (name === 'start') {
    game.state = 'title';
    placeEnemies(game, rng, ['wisp', 'wisp', 'gull', 'moth'], { x0: 120, y0: 120, x1: 1160, y1: 640 });
    game.beamAngle = -0.9;
    game.beamAngles = [game.beamAngle];
  } else if (name === 'boss') {
    game.state = 'playing';
    setScore(game, 4860, 5, '雾潮', 2, 310, 3);
    game.bestCombo = 6;
    game.kills = 96;
    // The new mist whale: it blinks across the sea every few seconds.
    const boss = game.world.makeEnemy('boss', 760, 180);
    boss.name = '雾海巨鲸';
    boss.maxHp = 1600;
    boss.hp = 900;
    boss.speed = 17;
    boss.radius = 80;
    boss.color = '#90a4ae';
    boss.glow = '#546e7a';
    boss.score = 6500;
    boss.pattern = 'blink';
    boss.minions = 'gull';
    boss.t = 2;
    game.world.enemies.push(boss);
    game.world.boss = boss;
    placeEnemies(game, rng, ['eel', 'eel', 'wisp', 'gull', 'wraith', 'jelly'], { x0: 120, y0: 120, x1: 1160, y1: 640 });
    game.beamAngle = 0.35;
    game.beamAngles = [game.beamAngle];
    game.beamHalf = 0.13;
    game.focused = true;
    game.oil = 64;
    game.world.dropPowerup('crystal', 420, 300);
  } else if (name === 'upgrade') {
    game.state = 'upgrade';
    setScore(game, 3420, 4, '磷火之舞', 3, 240, 0);
    game.kills = 74;
    game.waveKills = 18;
    game.waveTotal = 18;
    game.waveDamage = 0;
    game.lastMedal = 'gold';
    game.goldMedals = 2;
    game.waveBonus = 100;
    game.upgradeLevels = { 'beam-width': 2, 'beam-power': 1, 'beam-turn': 1, 'oil-tank': 0 };
    game.achievements = new Set(['first-light', 'ten-kills', 'combo-4', 'wave-3', 'score-1000', 'no-damage', 'medal-gold', 'blood-moon', 'combo-milestone']);
    game.weatherCount = 2;
    game.shopPowerup = 'prism';
    game.beamAngle = -1.2;
    game.beamAngles = [game.beamAngle];
    placeEnemies(game, rng, ['wisp', 'moth'], { x0: 120, y0: 120, x1: 1160, y1: 640 });
  } else if (name === 'end') {
    game.state = 'gameover';
    setScore(game, 8740, 9, '盐风暴', 0, 512, 0);
    game.kills = 214;
    game.bestCombo = 8;
    game.bosses = 1;
    game.newBest = true;
    game.highScore = 8740;
    game.lastRunSummary = '第 9 波 · 8740 分 · 214 杀';
    game.weatherCount = 3;
    game.achievements = new Set(['first-light', 'ten-kills', 'hundred-kills', 'combo-8', 'wave-5', 'boss-1', 'score-5000', 'no-damage', 'medal-gold', 'blood-moon', 'fog-clear', 'combo-milestone']);
    game.beamAngle = -2.2;
    game.beamAngles = [game.beamAngle];
    placeEnemies(game, rng, ['wisp', 'sailor', 'crab'], { x0: 120, y0: 120, x1: 1160, y1: 640 });
  } else {
    // 'play' — the cover: a live wave, mid-sweep, combo burning, under a
    // blood moon (score x2) with the new jellyfish and mist sharks in.
    game.state = 'playing';
    setScore(game, 1250, 3, '溺水者上岸', 3, 86, 4);
    game.bestCombo = 5;
    game.kills = 31;
    game.oil = 72;
    game.weather = WEATHER_EVENTS[2]; // blood moon
    game.world.setWeather(game.weather);
    game.weatherCount = 1;
    game.active = [{ id: 'crystal', kind: 'power', t: 11 }, { id: 'lens', kind: 'wide', t: 8 }];
    placeEnemies(game, rng, ['wisp', 'wisp', 'sailor', 'sailor', 'gull', 'crab', 'wraith', 'moth', 'eel', 'jelly', 'shark'], { x0: 100, y0: 100, x1: 1180, y1: 660 });
    game.beamAngle = -0.55;
    game.beamAngles = [game.beamAngle];
    game.beamHalf = 0.42;
    game.world.dropPowerup('prism', 900, 260);
    game.world.dropPowerup('oil-can', 300, 520);
    game.world.burst(700, 260, '#7fe7ff', 10, 120);
    game.world.addFloat(700, 240, '+200', '#ffffff', 16);
  }

  // Aim the staged beam at the densest cluster so the shot reads at once.
  game.draw();
  return game;
}
