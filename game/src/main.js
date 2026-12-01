// main.js — the keeper's loop: states, scoring, combos, upgrades, medals,
// achievements and the high score. It owns the numbers; world.js owns the
// bodies in the sea; render.js owns the picture. One frame:
// read input -> aim the beam -> burn what it touches -> move the sea ->
// collect the dead -> check the wave -> draw.

import {
  ACHIEVEMENTS, BOSSES, COMBO_MILESTONES, ENEMIES, LIGHT_X, LIGHT_Y, MEDAL_LABEL, POWERUPS,
  TUNING, UPGRADES, VIEW_H, VIEW_W, WEATHER_EVENTS, medalFor,
} from './config.js';
import { World } from './world.js';
import { SoundBank } from './audio.js';
import { createInput, consumePress, endFrame } from './input.js';
import { makeBackdrop, render } from './render.js';
import { angleDiff, angleTo, clamp, mulberry32 } from './random.js';

const POWERUP_BY_ID = {};
for (const p of POWERUPS) POWERUP_BY_ID[p.id] = p;
const BOSS_NAMES = {};
for (const b of BOSSES) BOSS_NAMES[b.id] = b.name;

const HIGH_KEY = 'lightkeeper-highscore-v1';
const LAST_KEY = 'lightkeeper-last-v1';

function loadHigh() {
  try {
    return parseInt(window.localStorage.getItem(HIGH_KEY) || '0', 10) || 0;
  } catch (err) {
    return 0;
  }
}

function loadLast() {
  try {
    return JSON.parse(window.localStorage.getItem(LAST_KEY) || 'null');
  } catch (err) {
    return null;
  }
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = createInput(canvas);
    this.sounds = new SoundBank();
    this.backdrop = makeBackdrop(20261201);
    this.world = new World((Date.now() % 2147483647) || 1);
    this.highScore = loadHigh();
    const last = loadLast();
    this.lastScore = last ? last.score : 0;
    this.lastWave = last ? last.wave : 0;
    this.resetRun();
    this.state = 'title';
    this.t = 0;
    this.toasts = [];
    this.bossWarning = 0;
    this.waveBanner = 0;
    this.bossName = '';
    this.muted = false;
    this.shake = 0;
    this.lastRunSummary = last
      ? `第 ${last.wave} 波 · ${last.score} 分 · ${last.kills} 杀`
      : '还没有人守过夜';
  }

  resetRun() {
    this.world.reset();
    this.score = 0;
    this.lives = TUNING.livesStart;
    this.livesMax = TUNING.livesStart;
    this.wave = 0;
    this.waveName = '';
    this.waveSubtitle = '';
    this.oil = TUNING.oilMax;
    this.oilMax = TUNING.oilMax;
    this.salvage = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.kills = 0;
    this.bosses = 0;
    this.bossKinds = new Set();
    this.focusKills = 0;
    this.wraithKills = 0;
    this.powerupsGot = 0;
    this.upgradesBought = 0;
    this.cleanWaves = 0;
    this.goldMedals = 0;
    this.waveKills = 0;
    this.waveTotal = 0;
    this.waveDamage = 0;
    this.lastMedal = 'bronze';
    this.waveBonus = 0;
    this.achievements = new Set();
    this.upgradeLevels = { 'beam-width': 0, 'beam-power': 0, 'beam-turn': 0, 'oil-tank': 0 };
    this.active = []; // {id, t} timed powerups
    this.shield = false;
    this.beamAngle = -Math.PI / 2;
    this.beamHalf = TUNING.beamBaseWidth;
    this.beamRange = TUNING.beamRange;
    this.focused = false;
    this.beamAngles = [this.beamAngle];
    this.beamDimmed = 1;
    this.reveal = false;
    this.shopPowerup = null;
    this.newBest = false;
    this.stats = { kills: 0, combo: 0, wave: 0, score: 0, bosses: 0, cleanWave: 0, powerups: 0, upgrades: 0, salvage: 0, goldMedals: 0, focusKills: 0, wraithKills: 0, lastStand: 0, bloodMoon: 0, fogWave: 0, rainWave: 0, auroraWave: 0, milestones: 0, jellyKills: 0 };
    this.weather = null;
    this.weatherCount = 0;
    this.milestones = 0;
    this.jellyKills = 0;
  }

  // ---- derived beam stats --------------------------------------------------
  // The combo window stretches by a second under the aurora.
  comboWindow() {
    return TUNING.comboWindow + ((this.weather && this.weather.comboBonus) || 0);
  }
  beamWidth() {
    let w = TUNING.beamBaseWidth * (1 + 0.18 * this.upgradeLevels['beam-width']);
    if (this.hasTimed('wide')) w *= 1.5;
    return w;
  }

  beamDamage() {
    let d = TUNING.beamBaseDps * (1 + 0.25 * this.upgradeLevels['beam-power']);
    if (this.hasTimed('power')) d *= 2;
    if (this.hasTimed('overclock')) d *= 3;
    return d;
  }

  turnRate() {
    let r = TUNING.beamTurnRate * (1 + 0.2 * this.upgradeLevels['beam-turn']);
    if (this.hasTimed('turn')) r *= 2;
    return r;
  }

  hasTimed(kind) {
    return this.active.some((a) => a.kind === kind && a.t > 0);
  }

  timedLeft(kind) {
    const a = this.active.find((x) => x.kind === kind && x.t > 0);
    return a ? a.t : 0;
  }

  // ---- flow ----------------------------------------------------------------
  startRun() {
    this.resetRun();
    this.state = 'playing';
    this.nextWave();
    this.sounds.ensure();
  }

  nextWave() {
    this.wave += 1;
    // Fog-sea weather: from wave 2 on, a 45% chance the wave rolls an
    // event. The world reads its hp/speed multipliers at spawn time.
    this.weather = null;
    if (this.wave >= 2 && Math.random() < 0.45) {
      this.weather = WEATHER_EVENTS[Math.floor(Math.random() * WEATHER_EVENTS.length)];
    }
    this.world.setWeather(this.weather);
    const type = this.world.waveType(this.wave);
    this.waveName = type.name;
    this.world.startWave(this.wave);
    this.waveTotal = this.world.waveTotal;
    this.waveKills = 0;
    this.waveDamage = 0;
    this.waveBanner = 2.2;
    const weatherBit = this.weather ? ` · 天气：${this.weather.name}（${this.weather.desc}）` : '';
    if (this.world.isBossWave(this.wave)) {
      const b = this.world.bossFor(this.wave);
      this.bossName = b.name;
      this.waveSubtitle = `Boss：第 ${Math.floor(this.wave / 5)} 个 · ${b.name}${weatherBit}`;
      this.bossWarning = 2.6;
      this.sounds.boss();
    } else {
      this.waveSubtitle = `${type.mix.map(([k, n]) => `${ENEMIES[k].name} x${n}`).join(' · ')}${weatherBit}`;
    }
    this.stats.wave = this.wave;
    this.checkAchievements();
  }

  waveCleared() {
    const medal = medalFor(this.waveKills, this.waveTotal, this.waveDamage);
    this.lastMedal = medal;
    if (medal === 'gold') this.goldMedals += 1;
    if (this.waveDamage === 0) this.cleanWaves += 1;
    if (this.lives === 1) this.stats.lastStand = 1;
    const type = this.world.waveType(this.wave);
    this.waveBonus = Math.round(TUNING.waveClearBonus * type.bonus * (medal === 'gold' ? 2 : medal === 'silver' ? 1.5 : 1));
    this.score += this.waveBonus;
    this.salvage += 20 + this.wave * 2;
    // Surviving a weather wave counts toward its achievement.
    if (this.weather) {
      this.weatherCount += 1;
      const key = { fog: 'fogWave', rain: 'rainWave', bloodmoon: 'bloodMoon', aurora: 'auroraWave' }[this.weather.id];
      if (key) this.stats[key] = (this.stats[key] || 0) + 1;
    }
    this.stats.goldMedals = this.goldMedals;
    this.stats.cleanWave = this.cleanWaves;
    this.sounds.waveClear();
    this.shopPowerup = this.world.randomPowerupId();
    this.state = 'upgrade';
    this.checkAchievements();
  }

  buyUpgrade(trackId) {
    const level = this.upgradeLevels[trackId] || 0;
    const next = UPGRADES.find((u) => u.id === trackId && u.level === level + 1);
    if (!next || this.salvage < next.cost) return false;
    this.salvage -= next.cost;
    this.upgradeLevels[trackId] = level + 1;
    this.upgradesBought += 1;
    this.stats.upgrades = this.upgradesBought;
    if (trackId === 'oil-tank') {
      this.oilMax += 30;
      this.oil = this.oilMax;
    }
    this.sounds.powerup();
    this.checkAchievements();
    return true;
  }

  buyShopPowerup() {
    if (!this.shopPowerup || this.salvage < 60) return false;
    this.salvage -= 60;
    this.applyPowerup(this.shopPowerup);
    this.shopPowerup = null;
    return true;
  }

  gameOver() {
    this.state = 'gameover';
    this.sounds.gameOver();
    this.newBest = this.score > this.highScore;
    if (this.newBest) {
      this.highScore = this.score;
      try { window.localStorage.setItem(HIGH_KEY, String(this.highScore)); } catch (err) { /* private mode */ }
    }
    const summary = `第 ${this.wave} 波 · ${this.score} 分 · ${this.kills} 杀`;
    this.lastRunSummary = summary;
    try {
      window.localStorage.setItem(LAST_KEY, JSON.stringify({ score: this.score, wave: this.wave, kills: this.kills }));
    } catch (err) { /* private mode */ }
    this.lastScore = this.score;
    this.lastWave = this.wave;
  }

  // ---- kills & scoring ------------------------------------------------------
  onKill(e, byBeam) {
    this.kills += 1;
    this.waveKills += 1;
    this.stats.kills = this.kills;
    // Combo: a kill within the window raises the multiplier.
    const prevCombo = this.combo;
    if (this.comboTimer > 0) this.combo = Math.min(this.combo + 1, TUNING.comboMax);
    else this.combo = 1;
    this.comboTimer = this.comboWindow();
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.stats.combo = this.bestCombo;
    if (byBeam && this.focused) this.focusKills += 1;
    if (e.kind === 'wraith') this.wraithKills += 1;
    if (e.kind === 'jelly') {
      this.jellyKills += 1;
      this.stats.jellyKills = this.jellyKills;
    }
    this.stats.focusKills = this.focusKills;
    this.stats.wraithKills = this.wraithKills;

    // Combo milestones pay the moment the chain steps onto them.
    for (const m of COMBO_MILESTONES) {
      if (prevCombo < m.combo && this.combo === m.combo) {
        this.milestones += 1;
        this.stats.milestones = this.milestones;
        if (m.reward === 'oil') {
          this.oil = Math.min(this.oilMax, this.oil + m.amount);
        } else if (m.reward === 'salvage') {
          this.salvage += m.amount;
          this.stats.salvage = this.salvage;
        } else if (m.reward === 'powerup') {
          this.world.dropPowerup(this.world.randomPowerupId(), LIGHT_X + 140, LIGHT_Y - 220);
        }
        this.world.addFloat(LIGHT_X, LIGHT_Y - 180, `${m.name}！${m.desc}`, '#ffd94a', 19);
        this.sounds.powerup();
      }
    }

    let pts = e.score * this.combo;
    if (this.weather && this.weather.scoreMul) pts = Math.round(pts * this.weather.scoreMul);
    if (this.hasTimed('score2')) pts *= 2;
    this.score += pts;
    const salvageMul = (this.weather && this.weather.salvageMul) || 1;
    this.salvage += Math.round(e.salvage * TUNING.killSalvage * salvageMul);
    this.stats.salvage = this.salvage;
    this.stats.score = this.score;

    this.world.burst(e.x, e.y, e.glow, e.boss ? 40 : 12, e.boss ? 260 : 160);
    this.world.addFloat(e.x, e.y - e.radius - 6, `+${pts}`, '#ffffff', e.boss ? 22 : 15);
    this.sounds.kill(this.combo);

    if (e.boss) {
      this.bosses += 1;
      this.bossKinds.add(e.pattern);
      this.stats.bosses = this.bosses;
      this.world.addFloat(e.x, e.y - 90, `${e.name} 沉没了！`, '#ffd94a', 24);
      this.shake = 0.5;
    }

    // Drops: bosses always drop, others 9%.
    const dropChance = e.boss ? 1 : 0.09;
    if (Math.random() < dropChance) {
      this.world.dropPowerup(this.world.randomPowerupId(), e.x, e.y);
    }
    this.checkAchievements();
  }

  takeHit(e) {
    if (this.shield) {
      this.shield = false;
      this.world.addFloat(LIGHT_X, LIGHT_Y - 120, '防波盾挡下了撞击！', '#7fe7ff', 18);
      this.world.burst(e.x, e.y, '#7fe7ff', 16);
      return;
    }
    this.lives -= 1;
    this.waveDamage += 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0.6;
    this.sounds.hurt();
    this.world.burst(e.x, e.y, '#ff5c7a', 22, 220);
    this.world.addFloat(LIGHT_X, LIGHT_Y - 120, '灯塔受损！', '#ff5c7a', 20);
    if (this.lives <= 0) this.gameOver();
  }

  // ---- powerups -------------------------------------------------------------
  applyPowerup(id) {
    const p = POWERUP_BY_ID[id];
    if (!p) return;
    this.powerupsGot += 1;
    this.stats.powerups = this.powerupsGot;
    this.sounds.powerup();
    this.world.addFloat(LIGHT_X, LIGHT_Y - 140, `${p.name}！${p.desc}`, '#ffd94a', 17);
    switch (p.kind) {
      case 'split':
      case 'wide':
      case 'power':
      case 'turn':
      case 'burn':
      case 'chain':
      case 'slow':
      case 'pierce':
      case 'reveal':
      case 'score2':
      case 'overclock':
      case 'mirror':
      case 'storm':
      case 'magnet':
        this.active.push({ id, kind: p.kind, t: p.dur });
        break;
      case 'oil':
        this.oil = this.oilMax;
        break;
      case 'freeze':
        for (const e of this.world.enemies) e.frozen = Math.max(e.frozen, p.dur);
        break;
      case 'bomb': {
        const all = [...this.world.enemies];
        for (const e of all) {
          this.world.removeEnemy(e);
          this.onKill(e, false);
        }
        break;
      }
      case 'shield':
        this.shield = true;
        break;
      case 'life':
        this.lives = Math.min(this.livesMax, this.lives + 1);
        break;
      case 'salvage':
        this.salvage += 40;
        this.stats.salvage = this.salvage;
        break;
      case 'salvage2':
        this.salvage += 120;
        this.stats.salvage = this.salvage;
        break;
      case 'repair':
        this.lives = Math.min(this.livesMax, this.lives + 1);
        this.score += 25;
        break;
      case 'lure':
        this.world.lure = { x: LIGHT_X + 260, y: LIGHT_Y - 160, t: p.dur };
        break;
      case 'tide':
        for (const e of this.world.enemies) {
          const a = angleTo(LIGHT_X, LIGHT_Y, e.x, e.y);
          e.x += Math.cos(a) * 200;
          e.y += Math.sin(a) * 200;
        }
        break;
      default:
        break;
    }
    this.checkAchievements();
  }

  // ---- achievements ---------------------------------------------------------
  checkAchievements() {
    for (const a of ACHIEVEMENTS) {
      if (this.achievements.has(a.id)) continue;
      const v = this.stats[a.check];
      if (v !== undefined && v >= a.goal) {
        this.achievements.add(a.id);
        this.toasts.push({ text: `${a.name} — ${a.desc}`, life: 3 });
        this.sounds.achievement();
      }
    }
    // Keep the toast stack short.
    if (this.toasts.length > 3) this.toasts.splice(0, this.toasts.length - 3);
  }

  // ---- per-frame ------------------------------------------------------------
  update(dt) {
    this.t += dt;
    if (this.shake > 0) this.shake -= dt;
    for (const toast of this.toasts) toast.life -= dt;
    this.toasts = this.toasts.filter((x) => x.life > 0);
    if (this.bossWarning > 0) this.bossWarning -= dt;
    if (this.waveBanner > 0) this.waveBanner -= dt;

    // Global keys.
    if (consumePress(this.input, 'KeyM')) {
      this.muted = this.sounds.toggleMute();
    }
    if (consumePress(this.input, 'KeyP') && (this.state === 'playing' || this.state === 'paused')) {
      this.state = this.state === 'playing' ? 'paused' : 'playing';
    }

    if (this.state === 'title') {
      if (consumePress(this.input, 'Enter') || consumePress(this.input, 'Space') || this.input.mouseDown) {
        this.sounds.ensure();
        this.startRun();
      }
      // Idle sea: a few wisps drift so the title screen is alive.
      if (this.world.enemies.length < 5 && Math.random() < dt * 0.5) {
        const p = this.world.spawnPoint();
        this.world.enemies.push(this.world.makeEnemy('wisp', p.x, p.y));
      }
      this.world.update(dt, { slowAll: false, storm: false });
      this.aimBeam(dt, true);
      endFrame(this.input);
      return;
    }

    if (this.state === 'gameover') {
      if (consumePress(this.input, 'Enter') || consumePress(this.input, 'Space')) {
        this.startRun();
      }
      this.world.update(dt, { slowAll: false, storm: false });
      endFrame(this.input);
      return;
    }

    if (this.state === 'paused') {
      endFrame(this.input);
      return;
    }

    if (this.state === 'upgrade') {
      const tracks = ['beam-width', 'beam-power', 'beam-turn', 'oil-tank'];
      tracks.forEach((trackId, i) => {
        if (consumePress(this.input, `Digit${i + 1}`) || consumePress(this.input, `Numpad${i + 1}`)) {
          if (this.buyUpgrade(trackId)) this.sounds.click();
        }
      });
      if (consumePress(this.input, 'Digit5') || consumePress(this.input, 'Numpad5')) {
        if (this.buyShopPowerup()) this.sounds.click();
      }
      if (consumePress(this.input, 'Enter') || consumePress(this.input, 'Space')) {
        this.state = 'playing';
        this.nextWave();
      }
      this.world.update(dt, { slowAll: false, storm: false });
      endFrame(this.input);
      return;
    }

    // ---- playing ----
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    for (const a of this.active) a.t -= dt;
    this.active = this.active.filter((a) => a.t > 0);

    this.aimBeam(dt, false);

    // Fog shortens the beam's reach, in the picture and in the damage.
    const rangeMul = (this.weather && this.weather.rangeMul) || 1;
    this.beamRange = TUNING.beamRange * rangeMul;
    this.world.beamRange = this.beamRange;

    // Beam damage.
    const focused = this.focused;
    const half = focused ? TUNING.beamFocusWidth : this.beamWidth();
    const dps = focused ? TUNING.beamFocusDps : this.beamDamage();
    if (this.hasTimed('overclock')) this.oil -= 20 * dt;
    const beamDps = dps * (this.hasTimed('overclock') ? 1 : 1);
    const angles = [...this.beamAngles];
    const dead = this.world.beamTick(dt, angles, half, beamDps, {
      focused,
      pierce: this.hasTimed('pierce'),
      burn: this.hasTimed('burn'),
      chain: this.hasTimed('chain'),
    });
    for (const d of dead) {
      this.world.removeEnemy(d);
      this.onKill(d, true);
    }
    // Burn / freeze deaths that happened outside the beam.
    for (const d of this.world.sweepDead()) this.onKill(d, false);

    // Pick up drops the beam touches.
    for (const drop of this.world.collectDrops(angles, half)) {
      this.applyPowerup(drop.powerupId);
    }
    // Magnet: drops drift toward the rock.
    if (this.hasTimed('magnet')) {
      for (const d of this.world.drops) {
        const a = angleTo(d.x, d.y, LIGHT_X, LIGHT_Y);
        d.x += Math.cos(a) * 160 * dt;
        d.y += Math.sin(a) * 160 * dt;
      }
    }

    // Move the sea.
    const slowAll = this.hasTimed('slow');
    this.world.update(dt, { slowAll, storm: this.hasTimed('storm') });

    // Storm powerup: the beam spins on its own.
    if (this.hasTimed('storm')) {
      this.beamAngle += 3.2 * dt;
    }

    // Boss zap: the storm-cloud boss flickers the beam.
    const boss = this.world.boss;
    if (boss && boss.pattern === 'zap' && boss.pullX === 1) {
      boss.pullX = 0;
      this.beamAngle += (Math.random() - 0.5) * 0.8;
      this.world.addFloat(LIGHT_X, LIGHT_Y - 160, '光束被雷暴打偏了！', '#ffe45c', 16);
    }
    // Maelstrom drags the aim.
    if (boss && boss.pattern === 'pull') {
      this.beamAngle += boss.pullX * dt * 0.5;
    }
    // The lightless monarch dims the beam.
    this.beamDimmed = boss && boss.pattern === 'dark' ? boss.pullX : 1;

    // Enemies that reached the rock.
    for (const e of this.world.reachedRock()) {
      this.world.removeEnemy(e);
      this.takeHit(e);
      if (this.state !== 'playing') break;
    }

    // Wave cleared?
    if (this.state === 'playing' && this.world.waveRemaining() === 0) {
      this.waveCleared();
    }

    endFrame(this.input);
  }

  aimBeam(dt, idle) {
    const input = this.input;
    // Focus: hold mouse, Space or Shift, while oil remains.
    const wantFocus = (input.mouseDown || input.focusKey) && this.oil > TUNING.focusMinOil;
    if (wantFocus && !idle) {
      this.oil -= TUNING.oilDrain * dt;
      if (this.oil <= 0) this.oil = 0;
    } else {
      // The aurora doubles oil recovery while it burns.
      const regen = TUNING.oilRegen * ((this.weather && this.weather.oilMul) || 1);
      this.oil = Math.min(this.oilMax, this.oil + regen * dt);
    }
    this.focused = wantFocus && !idle;

    // Aim: mouse points, keys swing.
    if (input.usingMouse && !idle) {
      const target = angleTo(LIGHT_X, LIGHT_Y, input.mouseX, input.mouseY);
      const rate = this.focused ? TUNING.beamFocusTurnRate : this.turnRate();
      const diff = angleDiff(this.beamAngle, target);
      const step = clamp(diff, -rate * dt, rate * dt);
      this.beamAngle += step;
    } else if (idle) {
      this.beamAngle += 0.25 * dt;
    } else {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const rate = this.focused ? TUNING.beamFocusTurnRate : this.turnRate();
      this.beamAngle += dir * rate * dt;
    }

    // Extra beams: split / mirror add a second angle.
    this.beamAngles = [this.beamAngle];
    if (this.hasTimed('split')) this.beamAngles.push(this.beamAngle + Math.PI / 3);
    if (this.hasTimed('mirror')) this.beamAngles.push(-this.beamAngle + Math.PI);
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      const m = this.shake * 8;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    render(ctx, {
      t: this.t,
      state: this.state,
      score: this.score,
      lives: this.lives,
      livesMax: this.livesMax,
      wave: this.state === 'title' ? 0 : Math.max(1, this.wave),
      waveName: this.waveName,
      waveSubtitle: this.waveSubtitle,
      remaining: this.world.waveRemaining(),
      waveDone: this.state === 'upgrade' || this.state === 'gameover',
      oil: this.oil,
      oilMax: this.oilMax,
      salvage: this.salvage,
      highScore: this.highScore,
      combo: this.combo,
      comboTimer: this.comboTimer,
      bestCombo: this.bestCombo,
      kills: this.kills,
      bosses: this.bosses,
      focused: this.focused,
      beamAngle: this.beamAngle,
      beamAngles: this.beamAngles,
      beamHalf: this.focused ? TUNING.beamFocusWidth : this.beamWidth(),
      beamRange: this.beamRange,
      beamDimmed: this.beamDimmed,
      reveal: this.hasTimed('reveal'),
      activePowerups: this.active.map((a) => ({ id: a.id, t: a.t })),
      shield: this.shield,
      world: this.world,
      toasts: this.toasts,
      bossWarning: this.bossWarning,
      bossName: this.bossName,
      waveBanner: this.waveBanner,
      upgradeLevels: this.upgradeLevels,
      achievements: this.achievements,
      lastMedal: this.lastMedal,
      waveKills: this.waveKills,
      waveTotal: this.waveTotal,
      waveBonus: this.waveBonus,
      shopPowerup: this.shopPowerup,
      newBest: this.newBest,
      lastRunSummary: this.lastRunSummary,
      lastScore: this.lastScore,
      lastWave: this.lastWave,
      weather: this.weather,
      weatherCount: this.weatherCount,
      comboWindow: this.comboWindow(),
      muted: this.muted,
    }, this.backdrop);
    ctx.restore();
  }
}

// ---- boot ------------------------------------------------------------------
export function boot(canvas) {
  const game = new Game(canvas);
  window.__game = game; // debug handle: lets a play-test read score/wave/state
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return game;
}
