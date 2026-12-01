// world.js — the sea itself: enemies, bosses, drops and the beam.
// One job: hold every moving thing, spawn waves from the config tables,
// and answer "what does the beam hit this frame". It knows nothing about
// the DOM, the HUD or the score — main.js owns those.

import {
  BOSSES, ENEMIES, LIGHT_X, LIGHT_Y, POWERUPS, TAU, TUNING, VIEW_H, VIEW_W, WAVE_TYPES,
} from './config.js';
import { angleDiff, angleTo, mulberry32, pick, range } from './random.js';

// Rarity-weighted powerup ids, built once from the config table.
// rarity 1 -> 4 copies, rarity 4 -> 1 copy: common drops show up more.
const POWERUP_IDS = [];
for (const p of POWERUPS) {
  const weight = 5 - p.rarity;
  for (let i = 0; i < weight; i++) POWERUP_IDS.push(p.id);
}

export class World {
  constructor(seed) {
    this.enemies = [];
    this.drops = [];
    this.particles = [];
    this.floats = [];
    this.rng = mulberry32(seed);
    this.nextId = 1;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnRate = 1.6;
    this.waveTotal = 0;
    this.waveSpawned = 0;
    this.boss = null;
    this.lure = null;
    this.stormTimer = 0;
    this.weatherHpMul = 1;
    this.weatherSpeedMul = 1;
    this.beamRange = TUNING.beamRange;
  }

  reset() {
    this.enemies = [];
    this.drops = [];
    this.particles = [];
    this.floats = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.waveTotal = 0;
    this.waveSpawned = 0;
    this.boss = null;
    this.lure = null;
    this.stormTimer = 0;
    this.weatherHpMul = 1;
    this.weatherSpeedMul = 1;
    this.beamRange = TUNING.beamRange;
  }

  // The current weather event (or null) scales spawns: blood moon makes
  // everything tougher, rain makes it faster. main.js calls this per wave.
  setWeather(w) {
    this.weatherHpMul = (w && w.hpMul) || 1;
    this.weatherSpeedMul = (w && w.speedMul) || 1;
  }

  // ---- waves --------------------------------------------------------------
  waveType(wave) {
    return WAVE_TYPES[(wave - 1) % WAVE_TYPES.length];
  }

  isBossWave(wave) {
    return wave % TUNING.bossEvery === 0;
  }

  bossFor(wave) {
    const idx = Math.floor(wave / TUNING.bossEvery) - 1;
    return BOSSES[idx % BOSSES.length];
  }

  startWave(wave) {
    this.spawnQueue = [];
    const type = this.waveType(wave);
    const scale = 0.75 + (wave - 1) * 0.12; // later waves send more of everything
    for (const [kind, count] of type.mix) {
      const n = Math.round(count * scale);
      for (let i = 0; i < n; i++) this.spawnQueue.push(kind);
    }
    // Shuffle the queue so the mix arrives interleaved, not in blocks.
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = this.spawnQueue[i];
      this.spawnQueue[i] = this.spawnQueue[j];
      this.spawnQueue[j] = tmp;
    }
    this.waveTotal = this.spawnQueue.length;
    this.waveSpawned = 0;
    this.spawnRate = type.rate * (1 + (wave - 1) * 0.02);
    this.spawnTimer = 0.4;
    if (this.isBossWave(wave)) {
      const b = this.bossFor(wave);
      const hp = Math.round(b.hp * (1 + (wave - 5) * 0.08) * this.weatherHpMul);
      const boss = this.makeEnemy('boss', LIGHT_X + range(this.rng, -500, 500), -80);
      boss.name = b.name;
      boss.maxHp = hp;
      boss.hp = hp;
      boss.speed = b.speed;
      boss.radius = b.radius;
      boss.color = b.color;
      boss.glow = b.glow;
      boss.score = b.score;
      boss.pattern = b.pattern;
      boss.minions = b.minions;
      boss.salvage = 40;
      this.enemies.push(boss);
      this.boss = boss;
      this.waveTotal += 1;
    }
  }

  waveRemaining() {
    return this.spawnQueue.length + this.enemies.length;
  }

  // ---- spawning -----------------------------------------------------------
  spawnPoint() {
    // Pick a random edge, outside the frame, and walk in from there.
    const side = Math.floor(this.rng() * 4);
    const m = TUNING.spawnEdge;
    if (side === 0) return { x: range(this.rng, 0, VIEW_W), y: -m };
    if (side === 1) return { x: VIEW_W + m, y: range(this.rng, 0, VIEW_H) };
    if (side === 2) return { x: range(this.rng, 0, VIEW_W), y: VIEW_H + m };
    return { x: -m, y: range(this.rng, 0, VIEW_H) };
  }

  makeEnemy(kind, x, y) {
    const def = ENEMIES[kind] || {
      name: 'Boss', hp: 100, speed: 20, score: 1000, radius: 50,
      color: '#ffffff', glow: '#888888', behavior: 'straight', salvage: 10,
    };
    return {
      id: this.nextId++,
      kind,
      boss: kind === 'boss',
      name: def.name,
      x,
      y,
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed * range(this.rng, 0.9, 1.1),
      score: def.score,
      radius: def.radius,
      color: def.color,
      glow: def.glow,
      behavior: def.behavior,
      hidden: !!def.hidden,
      armored: !!def.armored,
      salvage: def.salvage,
      burn: 0,
      frozen: 0,
      slowed: 0,
      t: 0,
      seed: this.rng() * TAU,
      flash: 0,
      pattern: '',
      minions: '',
      splitDone: false,
      spawnTimer: 0,
      zapTimer: 0,
      pullX: 0,
      pullY: 0,
    };
  }

  spawnNext() {
    const kind = this.spawnQueue.shift();
    if (kind === undefined) return;
    const p = this.spawnPoint();
    const e = this.makeEnemy(kind, p.x, p.y);
    // Blood-moon waves (and later waves) send tougher bodies.
    if (this.weatherHpMul !== 1) {
      e.hp = Math.round(e.hp * this.weatherHpMul);
      e.maxHp = e.hp;
    }
    this.enemies.push(e);
    this.waveSpawned++;
  }

  spawnMinion(kind, x, y) {
    this.enemies.push(this.makeEnemy(kind, x, y));
  }

  // ---- beam ---------------------------------------------------------------
  // Is point (x,y) inside the beam cone from the lighthouse at `angle`
  // with half-width `half`? Range-limited, so far enemies are safe.
  // The beam's reach shrinks in fog: main.js sets world.beamRange per wave.
  inBeam(x, y, angle, half) {
    const dx = x - LIGHT_X;
    const dy = y - LIGHT_Y;
    const d = Math.hypot(dx, dy);
    if (d > this.beamRange + 40) return false;
    if (d < 30) return true; // anything on the rock itself is lit
    const a = Math.atan2(dy, dx);
    return Math.abs(angleDiff(angle, a)) <= half;
  }

  // Apply beam damage for one frame. Returns the enemies that died.
  beamTick(dt, angles, half, dps, opts) {
    const dead = [];
    for (const e of this.enemies) {
      let lit = false;
      for (const a of angles) {
        if (this.inBeam(e.x, e.y, a, half)) { lit = true; break; }
      }
      if (!lit) continue;
      if (e.armored && !opts.focused && !opts.pierce) continue; // armored hulls shrug off wide light
      e.hp -= dps * dt;
      e.flash = TUNING.hitFlash;
      if (opts.burn) e.burn = Math.max(e.burn, 1.5);
      if (e.hp <= 0) dead.push(e);
    }
    // Chain lightning: a kill arcs to the nearest neighbour.
    if (opts.chain) {
      for (const d of dead) {
        let best = null;
        let bestD = 140;
        for (const e of this.enemies) {
          if (e === d || e.hp <= 0) continue;
          const dist = Math.hypot(e.x - d.x, e.y - d.y);
          if (dist < bestD) { bestD = dist; best = e; }
        }
        if (best) {
          best.hp -= 30;
          best.flash = TUNING.hitFlash;
          this.addFloat(best.x, best.y - best.radius, '⚡', '#ffe45c', 13);
          if (best.hp <= 0 && !dead.includes(best)) dead.push(best);
        }
      }
    }
    return dead;
  }

  // ---- per-frame update ----------------------------------------------------
  update(dt, opts) {
    // Spawning.
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnNext();
        this.spawnTimer = 1 / this.spawnRate;
      }
    }

    for (const e of this.enemies) {
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.burn > 0) {
        e.burn -= dt;
        e.hp -= 12 * dt;
      }
      if (e.frozen > 0) { e.frozen -= dt; continue; }

      let speed = e.speed;
      if (e.slowed > 0) { e.slowed -= dt; speed *= 0.5; }
      if (opts.slowAll) speed *= 0.5;
      speed *= this.weatherSpeedMul; // rain waves run faster

      // Where does this one want to go? The lighthouse, unless a lure
      // lamp is burning, or its behaviour says otherwise.
      let tx = LIGHT_X;
      let ty = LIGHT_Y;
      if (this.lure && this.lure.t > 0) { tx = this.lure.x; ty = this.lure.y; }
      const baseAngle = angleTo(e.x, e.y, tx, ty);

      if (e.behavior === 'sine') {
        const wob = Math.sin(e.t * 3 + e.seed) * 0.9;
        const a = baseAngle + wob * 0.5;
        e.x += Math.cos(a) * speed * dt;
        e.y += Math.sin(a) * speed * dt;
      } else if (e.behavior === 'zigzag') {
        const zig = Math.sin(e.t * 2.2 + e.seed) > 0 ? 0.7 : -0.7;
        const a = baseAngle + zig;
        e.x += Math.cos(a) * speed * dt;
        e.y += Math.sin(a) * speed * dt;
      } else if (e.behavior === 'orbit') {
        // Moths circle the light at a distance, closing in slowly.
        const d = Math.hypot(e.x - LIGHT_X, e.y - LIGHT_Y);
        const tang = angleTo(LIGHT_X, LIGHT_Y, e.x, e.y) + Math.PI / 2;
        e.x += Math.cos(tang) * speed * 0.8 * dt;
        e.y += Math.sin(tang) * speed * 0.8 * dt;
        if (d > 130) {
          e.x += Math.cos(baseAngle) * speed * 0.5 * dt;
          e.y += Math.sin(baseAngle) * speed * 0.5 * dt;
        }
      } else if (e.behavior === 'pulse') {
        // Jellyfish drift in on a slow pulse: swell, then stall.
        const pulse = 0.35 + 0.85 * Math.abs(Math.sin(e.t * 1.8 + e.seed));
        const wob = Math.sin(e.t * 1.2 + e.seed) * 0.5;
        const a = baseAngle + wob * 0.4;
        e.x += Math.cos(a) * speed * pulse * dt;
        e.y += Math.sin(a) * speed * pulse * dt;
      } else if (e.behavior === 'dart') {
        // Mist sharks hunt in bursts: a fast lunge, then a slow stalk.
        const burst = Math.sin(e.t * 2.4 + e.seed) > 0 ? 1.7 : 0.45;
        const wob = Math.sin(e.t * 4 + e.seed) * 0.35;
        const a = baseAngle + wob;
        e.x += Math.cos(a) * speed * burst * dt;
        e.y += Math.sin(a) * speed * burst * dt;
      } else {
        e.x += Math.cos(baseAngle) * speed * dt;
        e.y += Math.sin(baseAngle) * speed * dt;
      }

      // Boss patterns.
      if (e.boss) this.updateBoss(e, dt);
    }

    if (this.lure) {
      this.lure.t -= dt;
      if (this.lure.t <= 0) this.lure = null;
    }

    // Drops drift and fade after 12 seconds.
    for (const d of this.drops) {
      d.t += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.98;
      d.vy *= 0.98;
    }
    this.drops = this.drops.filter((d) => d.t < 12);

    // Particles and floating text.
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) {
      f.life -= dt;
      f.y -= 34 * dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  updateBoss(e, dt) {
    e.spawnTimer -= dt;
    e.zapTimer -= dt;
    if (e.pattern === 'spawn' && e.spawnTimer <= 0) {
      e.spawnTimer = 3.5;
      for (let i = 0; i < 3; i++) {
        this.spawnMinion(e.minions || 'wraith', e.x + range(this.rng, -60, 60), e.y + range(this.rng, -40, 40));
      }
      this.addFloat(e.x, e.y - e.radius - 10, '雾灵涌出！', '#c9b8ff', 16);
    }
    if (e.pattern === 'charge' && e.spawnTimer <= 0) {
      e.spawnTimer = 5;
      // The leviathan lunges: a burst of speed toward the light.
      const a = angleTo(e.x, e.y, LIGHT_X, LIGHT_Y);
      e.x += Math.cos(a) * 180;
      e.y += Math.sin(a) * 180;
      this.addFloat(e.x, e.y - e.radius - 10, '利维坦冲刺！', '#5cffb1', 16);
    }
    if (e.pattern === 'zap' && e.zapTimer <= 0) {
      e.zapTimer = 4;
      // Lightning flickers the beam: main.js reads pullX as a zap flag.
      e.pullX = 1;
      this.addFloat(e.x, e.y - e.radius - 10, '雷暴干扰！', '#ffe45c', 16);
    }
    if (e.pattern === 'pull') {
      // The maelstrom drags the keeper's aim: main reads pullX/pullY.
      e.pullX = Math.cos(e.t * 0.8) * 0.6;
      e.pullY = Math.sin(e.t * 0.8) * 0.6;
    }
    if (e.pattern === 'dark') {
      // The lightless monarch dims the beam range: main reads pullX.
      e.pullX = 0.75;
    }
    if (e.pattern === 'split' && !e.splitDone && e.hp < e.maxHp * 0.5) {
      // The tide giant breaks apart at half health: a ring of minions.
      e.splitDone = true;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        this.spawnMinion(e.minions || 'crab', e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90);
      }
      this.burst(e.x, e.y, e.glow, 24, 200);
      this.addFloat(e.x, e.y - e.radius - 10, '潮汐巨人分裂了！', '#4dd0e1', 16);
    }
    if (e.pattern === 'blink' && e.zapTimer <= 0) {
      // The mist whale vanishes and reappears nearer the rock.
      e.zapTimer = 4;
      this.burst(e.x, e.y, e.glow, 20, 180);
      const a = this.rng() * TAU;
      const d = range(this.rng, 260, 420);
      e.x = LIGHT_X + Math.cos(a) * d;
      e.y = LIGHT_Y + Math.sin(a) * d;
      this.burst(e.x, e.y, e.glow, 20, 180);
      this.addFloat(e.x, e.y - e.radius - 10, '雾海巨鲸闪现！', '#90a4ae', 16);
    }
  }

  // Enemies that reached the rock. main.js removes them and takes a life.
  reachedRock() {
    const hit = [];
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - LIGHT_X, e.y - LIGHT_Y);
      if (d < 46 + e.radius * 0.4) hit.push(e);
    }
    return hit;
  }

  removeEnemy(e) {
    const i = this.enemies.indexOf(e);
    if (i >= 0) this.enemies.splice(i, 1);
    if (this.boss === e) this.boss = null;
  }

  sweepDead() {
    const dead = this.enemies.filter((e) => e.hp <= 0);
    for (const d of dead) this.removeEnemy(d);
    return dead;
  }

  // ---- drops, particles, floating text ------------------------------------
  dropPowerup(powerupId, x, y) {
    this.drops.push({
      id: this.nextId++,
      powerupId,
      x,
      y,
      vx: range(this.rng, -30, 30),
      vy: range(this.rng, -40, -10),
      t: 0,
    });
  }

  burst(x, y, color, n, speed) {
    const s0 = speed === undefined ? 160 : speed;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * TAU;
      const s = range(this.rng, s0 * 0.3, s0);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: range(this.rng, 0.4, 0.9),
        maxLife: 0.9,
        size: range(this.rng, 2, 5),
        color,
      });
    }
  }

  addFloat(x, y, text, color, size) {
    this.floats.push({ x, y, text, color, life: 1.1, size: size || 15 });
  }

  // A powerup drop the keeper can pick by sweeping the beam over it.
  collectDrops(angles, half) {
    const got = [];
    for (const d of this.drops) {
      let lit = false;
      for (const a of angles) {
        if (this.inBeam(d.x, d.y, a, half + 0.1)) { lit = true; break; }
      }
      const near = Math.hypot(d.x - LIGHT_X, d.y - LIGHT_Y) < 70;
      if (lit || near) got.push(d);
    }
    for (const d of got) {
      const i = this.drops.indexOf(d);
      if (i >= 0) this.drops.splice(i, 1);
    }
    return got;
  }

  // Pick a random powerup id weighted by rarity (1 = common, 4 = rare).
  randomPowerupId() {
    return pick(this.rng, POWERUP_IDS);
  }
}
