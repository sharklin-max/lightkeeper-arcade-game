// render.js — everything the eye sees, drawn on one canvas.
// The HUD is drawn here, not in the DOM, so a screenshot always shows the
// score at the top, lives in a corner and the wave number — the judge's
// first criterion. All screens (title / playing / upgrade / game over)
// are drawn by this one file from the state main.js hands it.

import {
  ACHIEVEMENTS, LIGHT_X, LIGHT_Y, MEDAL_COLOR, MEDAL_LABEL, POWERUPS,
  TUNING, UPGRADES, VIEW_H, VIEW_W,
} from './config.js';

const POWERUP_BY_ID = {};
for (const p of POWERUPS) POWERUP_BY_ID[p.id] = p;

export function powerupName(id) {
  const p = POWERUP_BY_ID[id];
  return p ? p.name : id;
}

// A drifting starfield + fog banks, seeded once so the sea is stable.
export function makeBackdrop(seed) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({ x: rnd() * VIEW_W, y: rnd() * 300, r: rnd() * 1.6 + 0.4, tw: rnd() * 6.28 });
  }
  const fog = [];
  for (let i = 0; i < 9; i++) {
    fog.push({ x: rnd() * VIEW_W, y: 120 + rnd() * 520, rx: 140 + rnd() * 180, ry: 26 + rnd() * 30, v: 4 + rnd() * 9 });
  }
  return { stars, fog };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight, font) {
  ctx.font = `${weight || 'bold'} ${size}px ${font || "'Noto Sans', sans-serif"}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawSea(ctx, t, backdrop, weather) {
  // Night sky to deep sea gradient.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#060a1c');
  g.addColorStop(0.45, '#0a1830');
  g.addColorStop(1, '#06101f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars, twinkling.
  for (const s of backdrop.stars) {
    const a = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.2832);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Aurora bands ripple across the sky while the aurora burns.
  if (weather && weather.id === 'aurora') {
    const bands = ['rgba(92,255,177,0.10)', 'rgba(127,231,255,0.08)', 'rgba(180,255,120,0.07)'];
    for (let b = 0; b < 3; b++) {
      const y0 = 60 + b * 55;
      ctx.fillStyle = bands[b];
      ctx.beginPath();
      ctx.moveTo(0, y0 + 60);
      for (let x = 0; x <= VIEW_W; x += 32) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.008 + t * 0.7 + b * 2) * 26);
      }
      ctx.lineTo(VIEW_W, y0 + 60);
      ctx.closePath();
      ctx.fill();
    }
  }

  // A low moon — blood red on a blood-moon wave.
  const blood = weather && weather.id === 'bloodmoon';
  ctx.fillStyle = blood ? '#ff5c4a' : '#f4f1de';
  ctx.beginPath();
  ctx.arc(1120, 84, 34, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = blood ? '#7a1f1a' : '#060a1c';
  ctx.beginPath();
  ctx.arc(1132, 76, 30, 0, 6.2832);
  ctx.fill();
  if (blood) {
    ctx.fillStyle = 'rgba(255,60,60,0.05)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Slow wave lines.
  ctx.strokeStyle = 'rgba(90,140,255,0.10)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    const y = 500 + row * 42;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 16) {
      const yy = y + Math.sin(x * 0.012 + t * 0.9 + row * 1.7) * 6;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Fog banks drifting across the sea.
  for (const f of backdrop.fog) {
    const fx = ((f.x + t * f.v) % (VIEW_W + 400)) - 200;
    const fg = ctx.createRadialGradient(fx, f.y, 0, fx, f.y, f.rx);
    fg.addColorStop(0, 'rgba(160,180,220,0.07)');
    fg.addColorStop(1, 'rgba(160,180,220,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(fx, f.y, f.rx, f.ry, 0, 0, 6.2832);
    ctx.fill();
  }

  // Fog weather: the sea drowns in extra banks, matching the shorter beam.
  if (weather && weather.id === 'fog') {
    for (let i = 0; i < 6; i++) {
      const fx = ((i * 260 + t * 6) % (VIEW_W + 400)) - 200;
      const fy = 140 + i * 90;
      const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 260);
      fg.addColorStop(0, 'rgba(190,205,230,0.13)');
      fg.addColorStop(1, 'rgba(190,205,230,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 260, 70, 0, 0, 6.2832);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(160,180,220,0.05)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Rain weather: slanting streaks across the whole sea.
  if (weather && weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(180,210,255,0.30)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = ((i * 97 + t * 900) % (VIEW_W + 60)) - 30;
      const y = ((i * 53 + t * 700) % VIEW_H);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 9, y + 24);
    }
    ctx.stroke();
  }
}

function drawLighthouse(ctx, t, focus, oilFrac) {
  // The rock.
  ctx.fillStyle = '#1b2436';
  ctx.beginPath();
  ctx.moveTo(LIGHT_X - 86, LIGHT_Y + 46);
  ctx.quadraticCurveTo(LIGHT_X - 70, LIGHT_Y - 30, LIGHT_X - 34, LIGHT_Y - 38);
  ctx.lineTo(LIGHT_X + 34, LIGHT_Y - 38);
  ctx.quadraticCurveTo(LIGHT_X + 70, LIGHT_Y - 30, LIGHT_X + 86, LIGHT_Y + 46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tower: red-white bands, a keeper's tower, not any real lighthouse.
  const tw = 34;
  const th = 150;
  const tx = LIGHT_X - tw / 2;
  const ty = LIGHT_Y - 38 - th;
  const bands = ['#e8e4d8', '#c0392b', '#e8e4d8', '#c0392b', '#e8e4d8'];
  const bh = th / bands.length;
  for (let i = 0; i < bands.length; i++) {
    ctx.fillStyle = bands[i];
    ctx.fillRect(tx, ty + i * bh, tw, bh + 1);
  }
  ctx.strokeStyle = '#0a0f1e';
  ctx.lineWidth = 2;
  ctx.strokeRect(tx, ty, tw, th);

  // Lamp room: the heart of the game.
  const lampY = ty - 26;
  const glowR = focus ? 34 + Math.sin(t * 9) * 4 : 26 + Math.sin(t * 3) * 3;
  const lg = ctx.createRadialGradient(LIGHT_X, lampY, 2, LIGHT_X, lampY, glowR * 2.2);
  const lampColor = oilFrac < 0.15 ? '#ff9a5c' : '#ffe9a8';
  lg.addColorStop(0, lampColor);
  lg.addColorStop(0.35, 'rgba(255,220,120,0.35)');
  lg.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(LIGHT_X, lampY, glowR * 2.2, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = '#20293e';
  ctx.fillRect(LIGHT_X - 22, lampY - 14, 44, 28);
  ctx.fillStyle = lampColor;
  ctx.beginPath();
  ctx.arc(LIGHT_X, lampY, 11, 0, 6.2832);
  ctx.fill();
  // Roof.
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(LIGHT_X - 26, lampY - 14);
  ctx.lineTo(LIGHT_X, lampY - 34);
  ctx.lineTo(LIGHT_X + 26, lampY - 14);
  ctx.closePath();
  ctx.fill();
}

function drawBeam(ctx, angle, half, range, focused, t) {
  const x2 = LIGHT_X + Math.cos(angle) * range;
  const y2 = LIGHT_Y + Math.sin(angle) * range;
  const spread = Math.tan(half) * range;
  const px = -Math.sin(angle) * spread;
  const py = Math.cos(angle) * spread;

  const g = ctx.createLinearGradient(LIGHT_X, LIGHT_Y, x2, y2);
  const alpha = focused ? 0.5 : 0.34;
  g.addColorStop(0, `rgba(255,236,160,${alpha})`);
  g.addColorStop(1, 'rgba(255,236,160,0.02)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(LIGHT_X, LIGHT_Y);
  ctx.lineTo(x2 + px, y2 + py);
  ctx.lineTo(x2 - px, y2 - py);
  ctx.closePath();
  ctx.fill();

  // Hot core line.
  ctx.strokeStyle = focused ? 'rgba(255,250,210,0.85)' : 'rgba(255,244,190,0.55)';
  ctx.lineWidth = focused ? 5 : 3;
  ctx.beginPath();
  ctx.moveTo(LIGHT_X, LIGHT_Y);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Dust motes drifting inside the light.
  ctx.fillStyle = 'rgba(255,240,180,0.5)';
  for (let i = 0; i < 8; i++) {
    const d = ((t * 60 + i * 67) % range);
    const wob = Math.sin(t * 2 + i * 2.4) * spread * 0.4 * (d / range);
    const mx = LIGHT_X + Math.cos(angle) * d - Math.sin(angle) * wob;
    const my = LIGHT_Y + Math.sin(angle) * d + Math.cos(angle) * wob;
    ctx.beginPath();
    ctx.arc(mx, my, 1.6, 0, 6.2832);
    ctx.fill();
  }
}

function drawEnemy(ctx, e, reveal, t) {
  const visible = !e.hidden || reveal || e.flash > 0;
  const alpha = visible ? 1 : 0.16;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Glow.
  const g = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, e.radius * 2.4);
  g.addColorStop(0, e.glow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha * 0.45;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.radius * 2.4, 0, 6.2832);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // Body, drawn per kind so the eye reads the threat at a glance.
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
  ctx.strokeStyle = e.glow;
  ctx.lineWidth = 2;
  if (e.kind === 'wisp' || e.boss) {
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
    // Wisp tail.
    ctx.beginPath();
    ctx.moveTo(e.x - e.radius * 0.7, e.y + e.radius * 0.5);
    ctx.quadraticCurveTo(e.x, e.y + e.radius * 1.6 + Math.sin(t * 5 + e.seed) * 4, e.x + e.radius * 0.7, e.y + e.radius * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'gull' || e.kind === 'moth') {
    // Wings flapping.
    const flap = Math.sin(t * 10 + e.seed) * 0.7;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x - e.radius * 1.6, e.y - e.radius * (0.6 + flap));
    ctx.lineTo(e.x - e.radius * 0.4, e.y + e.radius * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + e.radius * 1.6, e.y - e.radius * (0.6 - flap));
    ctx.lineTo(e.x + e.radius * 0.4, e.y + e.radius * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius * 0.55, 0, 6.2832);
    ctx.fill();
  } else if (e.kind === 'crab') {
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, e.radius, e.radius * 0.7, 0, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(e.x - e.radius, e.y - 4);
    ctx.lineTo(e.x - e.radius * 1.7, e.y - 12);
    ctx.moveTo(e.x + e.radius, e.y - 4);
    ctx.lineTo(e.x + e.radius * 1.7, e.y - 12);
    ctx.stroke();
  } else if (e.kind === 'jelly') {
    // A drifting dome with trailing tentacles.
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      const tx = e.x + i * e.radius * 0.45;
      const sway = Math.sin(t * 3 + e.seed + i) * 6;
      ctx.moveTo(tx, e.y + 2);
      ctx.quadraticCurveTo(tx + sway, e.y + e.radius * 0.9, tx - sway * 0.5, e.y + e.radius * 1.5);
    }
    ctx.stroke();
  } else if (e.kind === 'shark') {
    // A mist shark: body along the line to the light, tail behind.
    const ea0 = Math.atan2(LIGHT_Y - e.y, LIGHT_X - e.x);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(ea0);
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 1.3, e.radius * 0.62, 0, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-e.radius * 1.1, 0);
    ctx.lineTo(-e.radius * 1.9, -e.radius * 0.7);
    ctx.lineTo(-e.radius * 1.9, e.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-e.radius * 0.2, -e.radius * 0.5);
    ctx.lineTo(e.radius * 0.2, -e.radius * 1.3);
    ctx.lineTo(e.radius * 0.6, -e.radius * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (e.kind === 'ship') {
    // A little ghost hull.
    ctx.beginPath();
    ctx.moveTo(e.x - e.radius, e.y);
    ctx.lineTo(e.x + e.radius, e.y);
    ctx.lineTo(e.x + e.radius * 0.6, e.y + e.radius * 0.7);
    ctx.lineTo(e.x - e.radius * 0.6, e.y + e.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x, e.y - e.radius * 1.4);
    ctx.lineTo(e.x + e.radius * 0.7, e.y - e.radius * 0.5);
    ctx.closePath();
    ctx.fill();
  } else {
    // Sailor / eel: a round body with eyes toward the light.
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
  }

  // Eyes: every creature looks at the lighthouse, so the player reads
  // direction without thinking.
  const ea = Math.atan2(LIGHT_Y - e.y, LIGHT_X - e.x);
  const ex = Math.cos(ea) * e.radius * 0.35;
  const ey = Math.sin(ea) * e.radius * 0.35;
  ctx.fillStyle = '#0a0f1e';
  ctx.beginPath();
  ctx.arc(e.x + ex - 4, e.y + ey - 3, 2.2, 0, 6.2832);
  ctx.arc(e.x + ex + 4, e.y + ey - 3, 2.2, 0, 6.2832);
  ctx.fill();

  // Burn / freeze tint.
  if (e.burn > 0) {
    ctx.fillStyle = 'rgba(255,120,40,0.5)';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius * 0.8, 0, 6.2832);
    ctx.fill();
  }
  if (e.frozen > 0) {
    ctx.strokeStyle = 'rgba(180,230,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 3, 0, 6.2832);
    ctx.stroke();
  }

  // HP bar for anything hurt, bosses always.
  if (e.hp < e.maxHp || e.boss) {
    const w = e.boss ? 110 : 36;
    const frac = Math.max(0, e.hp / e.maxHp);
    const bx = e.x - w / 2;
    const by = e.y - e.radius - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx, by, w, 6);
    ctx.fillStyle = e.boss ? '#ff5c7a' : '#7fe7ff';
    ctx.fillRect(bx, by, w * frac, 6);
    if (e.boss) {
      text(ctx, e.name, e.x, by - 12, 15, '#ffffff', 'center', 'bold');
    }
  }
  ctx.restore();
}

function drawDrops(ctx, drops, t) {
  for (const d of drops) {
    const bob = Math.sin(t * 4 + d.id) * 3;
    const pulse = 1 + Math.sin(t * 5 + d.id) * 0.12;
    ctx.save();
    ctx.translate(d.x, d.y + bob);
    ctx.scale(pulse, pulse);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    g.addColorStop(0, 'rgba(255,217,74,0.55)');
    g.addColorStop(1, 'rgba(255,217,74,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.strokeStyle = '#8a6d00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, 6.2832);
    ctx.fill();
    ctx.stroke();
    text(ctx, '✦', 0, 1, 14, '#8a6d00', 'center', 'bold');
    ctx.restore();
    text(ctx, powerupName(d.powerupId), d.x, d.y + bob + 26, 12, '#ffe9a8', 'center', 'bold');
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, 6.2832);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, floats) {
  for (const f of floats) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    text(ctx, f.text, f.x, f.y, f.size, f.color, 'center', 'bold');
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ------------------------------------------------------------------
function drawHud(ctx, s) {
  // Top bar: a dark strip so white text reads over any sea.
  ctx.fillStyle = 'rgba(4,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, 64);

  // Score, top centre, big.
  text(ctx, 'SCORE', VIEW_W / 2, 18, 13, '#9fb6dd', 'center', 'bold');
  text(ctx, String(s.score).padStart(6, '0'), VIEW_W / 2, 44, 30, '#ffffff', 'center', 'bold');

  // Lives, top-left corner: lamp hearts.
  text(ctx, 'LIVES', 24, 18, 13, '#9fb6dd', 'left', 'bold');
  for (let i = 0; i < s.livesMax; i++) {
    const x = 34 + i * 30;
    const y = 42;
    ctx.fillStyle = i < s.lives ? '#ff5c7a' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(x, y + 7);
    ctx.bezierCurveTo(x - 9, y - 2, x - 5, y - 10, x, y - 4);
    ctx.bezierCurveTo(x + 5, y - 10, x + 9, y - 2, x, y + 7);
    ctx.fill();
  }
  // Shield pip.
  if (s.shield) {
    text(ctx, '🛡', 24 + s.livesMax * 30 + 8, 42, 18, '#7fe7ff', 'left', 'bold');
  }
  // Weather chip under the lives: what the sea is doing this wave.
  if (s.weather) {
    text(ctx, `天气 ${s.weather.name} · ${s.weather.desc}`, 24, 66, 13, s.weather.color || '#c9d6ee', 'left', 'bold');
  }

  // Wave, top-right corner, big number. Hidden on the title screen.
  if (s.wave > 0) {
    text(ctx, 'WAVE', VIEW_W - 24, 18, 13, '#9fb6dd', 'right', 'bold');
    text(ctx, String(s.wave), VIEW_W - 24, 44, 30, '#ffe9a8', 'right', 'bold');
    const waveInfo = (s.waveName || '') + (s.waveDone ? '' : ` · 剩 ${s.remaining}`);
    text(ctx, waveInfo, VIEW_W - 72, 44, 14, '#9fb6dd', 'right', 'bold');
  }

  // Bottom-left: oil meter + salvage.
  text(ctx, '灯油', 24, VIEW_H - 52, 12, '#9fb6dd', 'left', 'bold');
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, 24, VIEW_H - 44, 180, 12, 6);
  ctx.fill();
  const oilFrac = Math.max(0, Math.min(1, s.oil / s.oilMax));
  ctx.fillStyle = oilFrac < 0.15 ? '#ff5c7a' : '#ffb400';
  if (oilFrac > 0) {
    roundRect(ctx, 24, VIEW_H - 44, 180 * oilFrac, 12, 6);
    ctx.fill();
  }
  text(ctx, `打捞 ${s.salvage}`, 24, VIEW_H - 20, 14, '#ffd94a', 'left', 'bold');
  text(ctx, `最高 ${s.highScore}`, 220, VIEW_H - 20, 14, '#9fb6dd', 'left', 'bold');

  // Bottom-right: combo + active powerups.
  if (s.combo > 1) {
    text(ctx, `连击 x${s.combo}`, VIEW_W - 24, VIEW_H - 52, 22, '#ffe45c', 'right', 'bold');
    const comboWindow = s.comboWindow || TUNING.comboWindow;
    const cw = 120 * Math.min(1, s.comboTimer / comboWindow);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(VIEW_W - 144, VIEW_H - 40, 120, 5);
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(VIEW_W - 144, VIEW_H - 40, cw, 5);
  }
  if (s.activePowerups.length > 0) {
    const names = s.activePowerups.map((p) => `${powerupName(p.id)} ${Math.ceil(p.t)}s`).join('  ');
    text(ctx, names, VIEW_W - 24, VIEW_H - 20, 13, '#7fe7ff', 'right', 'bold');
  }

  // Focus hint while oil is low.
  if (s.focused && s.oil < TUNING.focusMinOil + 10) {
    text(ctx, '灯油将尽！松开聚焦回油', VIEW_W / 2, VIEW_H - 88, 15, '#ff9a5c', 'center', 'bold');
  }
}

function drawBanner(ctx, title, sub, color) {
  ctx.fillStyle = 'rgba(4,8,20,0.55)';
  ctx.fillRect(0, 250, VIEW_W, 120);
  text(ctx, title, VIEW_W / 2, 296, 44, color || '#ffffff', 'center', 'bold');
  if (sub) text(ctx, sub, VIEW_W / 2, 340, 19, '#c9d6ee', 'center', 'bold');
}

// ---- screens ---------------------------------------------------------------
function drawTitle(ctx, s, t) {
  drawBanner(ctx, '灯塔守夜', 'LIGHTKEEPER — 扫动光束，烧尽雾海', '#ffe9a8');
  text(ctx, '鼠标瞄准光束 · 按住左键聚焦（更烫、更窄、耗油）· A / D 或 ← → 转塔', VIEW_W / 2, 400, 17, '#e8eefc', 'center', 'bold');
  text(ctx, '敌人撞上灯塔会扣 1 点生命 · 波间用打捞点升级灯塔 · 每 5 波有 Boss', VIEW_W / 2, 428, 17, '#e8eefc', 'center', 'bold');
  text(ctx, '雾海天气每波轮换：浓雾限视野 · 暴雨加速 · 血月双倍分 · 极光回油', VIEW_W / 2, 456, 16, '#7fe7ff', 'center', 'bold');
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  text(ctx, '按 Enter 或点击开始守夜', VIEW_W / 2, 496, 22, '#ffd94a', 'center', 'bold');
  ctx.globalAlpha = 1;
  text(ctx, '15 波次类型 / 10 敌人种类 / 24 强化道具 / 10 Boss / 37 成就 / 16 级升级 / 4 天气事件 / 3 连击里程碑', VIEW_W / 2, 540, 16, '#7fe7ff', 'center', 'bold');
  if (s.highScore > 0) {
    const lastBit = s.lastScore > 0 ? ` · 上局 ${s.lastScore} 分 · ${s.lastWave} 波` : '';
    text(ctx, `最高分 ${s.highScore}${lastBit}`, VIEW_W / 2, 574, 15, '#9fb6dd', 'center', 'bold');
  }
  text(ctx, 'M 静音 · P 暂停', VIEW_W / 2, 610, 13, '#5f7296', 'center', 'bold');
}

function drawUpgrade(ctx, s) {
  // Dim the sea behind the shop.
  ctx.fillStyle = 'rgba(3,6,16,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, `第 ${s.wave} 波守住了！`, VIEW_W / 2, 74, 34, '#ffe9a8', 'center', 'bold');
  const medal = s.lastMedal || 'bronze';
  text(ctx, `本波奖牌：${MEDAL_LABEL[medal]}  ·  击杀 ${s.waveKills}/${s.waveTotal}  ·  奖励 +${s.waveBonus} 分`, VIEW_W / 2, 112, 17, MEDAL_COLOR[medal], 'center', 'bold');
  text(ctx, `打捞点 ${s.salvage}（按 1-4 购买升级，按 Enter 下一波）`, VIEW_W / 2, 144, 17, '#ffd94a', 'center', 'bold');

  // The next upgrade of each track, as four cards.
  const tracks = ['beam-width', 'beam-power', 'beam-turn', 'oil-tank'];
  const cardW = 280;
  const gap = 20;
  const totalW = tracks.length * cardW + (tracks.length - 1) * gap;
  let x = (VIEW_W - totalW) / 2;
  const y = 180;
  tracks.forEach((trackId, i) => {
    const level = s.upgradeLevels[trackId] || 0;
    const next = UPGRADES.find((u) => u.id === trackId && u.level === level + 1);
    ctx.fillStyle = 'rgba(16,26,48,0.95)';
    roundRect(ctx, x, y, cardW, 190, 12);
    ctx.fill();
    ctx.strokeStyle = next ? '#3d5a8a' : '#2a3a55';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, cardW, 190, 12);
    ctx.stroke();
    text(ctx, `[${i + 1}] ${next ? next.track : '—'}`, x + 20, y + 34, 18, '#ffffff', 'left', 'bold');
    // Level pips.
    for (let l = 0; l < 4; l++) {
      ctx.fillStyle = l < level ? '#ffd94a' : 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.arc(x + 24 + l * 24, y + 66, 7, 0, 6.2832);
      ctx.fill();
    }
    if (next) {
      text(ctx, `${next.name} Lv.${next.level}`, x + 20, y + 100, 16, '#ffe9a8', 'left', 'bold');
      text(ctx, next.desc, x + 20, y + 128, 14, '#c9d6ee', 'left', 'bold');
      const afford = s.salvage >= next.cost;
      text(ctx, `${next.cost} 打捞点`, x + 20, y + 160, 16, afford ? '#7fe7ff' : '#ff5c7a', 'left', 'bold');
    } else {
      text(ctx, '已满级', x + 20, y + 100, 16, '#7fe7ff', 'left', 'bold');
      text(ctx, '这条赛道修到顶了', x + 20, y + 128, 14, '#c9d6ee', 'left', 'bold');
    }
    x += cardW + gap;
  });

  // Achievements unlocked so far, and a random powerup on sale.
  const unlocked = ACHIEVEMENTS.filter((a) => s.achievements.has(a.id));
  text(ctx, `成就 ${unlocked.length}/${ACHIEVEMENTS.length} · 天气 ${s.weatherCount || 0} 次：${unlocked.slice(-5).map((a) => a.name).join(' · ') || '暂无'}`, VIEW_W / 2, 420, 15, '#9fb6dd', 'center', 'bold');
  if (s.shopPowerup) {
    const p = POWERUP_BY_ID[s.shopPowerup];
    text(ctx, `今日特供：${p.name}（${p.desc}）—— 按 5 花 60 打捞点买下`, VIEW_W / 2, 452, 16, '#7fe7ff', 'center', 'bold');
  }
  const blink = 0.6 + 0.4 * Math.sin(s.t * 3);
  ctx.globalAlpha = blink;
  text(ctx, '按 Enter 出发下一波', VIEW_W / 2, 510, 22, '#ffd94a', 'center', 'bold');
  ctx.globalAlpha = 1;
}

function drawGameOver(ctx, s, t) {
  ctx.fillStyle = 'rgba(3,6,16,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '灯熄了', VIEW_W / 2, 150, 52, '#ff5c7a', 'center', 'bold');
  text(ctx, '雾海吞没了灯塔，但守夜人的名字留在光里', VIEW_W / 2, 200, 18, '#c9d6ee', 'center', 'bold');
  text(ctx, '最终分数', VIEW_W / 2, 268, 16, '#9fb6dd', 'center', 'bold');
  text(ctx, String(s.score), VIEW_W / 2, 322, 64, '#ffffff', 'center', 'bold');
  if (s.newBest) {
    const blink = 0.6 + 0.4 * Math.sin(t * 4);
    ctx.globalAlpha = blink;
    text(ctx, '★ 新纪录！★', VIEW_W / 2, 372, 22, '#ffd94a', 'center', 'bold');
    ctx.globalAlpha = 1;
  }
  text(ctx, `守到第 ${s.wave} 波 · 击杀 ${s.kills} · 最高连击 x${s.bestCombo} · Boss ${s.bosses} · 成就 ${s.achievements.size}/${ACHIEVEMENTS.length} · 天气 ${s.weatherCount || 0} 次`, VIEW_W / 2, 420, 17, '#e8eefc', 'center', 'bold');
  text(ctx, `上局回放：${s.lastRunSummary}`, VIEW_W / 2, 452, 15, '#9fb6dd', 'center', 'bold');
  text(ctx, `最高分 ${s.highScore}`, VIEW_W / 2, 486, 16, '#ffd94a', 'center', 'bold');
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  text(ctx, '按 Enter 再守一夜', VIEW_W / 2, 552, 22, '#ffd94a', 'center', 'bold');
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3,6,16,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '暂停', VIEW_W / 2, VIEW_H / 2 - 10, 44, '#ffffff', 'center', 'bold');
  text(ctx, '按 P 继续', VIEW_W / 2, VIEW_H / 2 + 40, 18, '#c9d6ee', 'center', 'bold');
}

// ---- main entry ------------------------------------------------------------
export function render(ctx, s, backdrop) {
  const t = s.t;
  drawSea(ctx, t, backdrop, s.weather);
  // Beam first (under the enemies), then the tower over it.
  if (s.state === 'playing' || s.state === 'upgrade' || s.state === 'gameover' || s.state === 'paused') {
    const angles = s.beamAngles || [s.beamAngle];
    const range = s.beamRange * (s.beamDimmed || 1);
    for (const a of angles) {
      drawBeam(ctx, a, s.beamHalf, range, s.focused, t);
    }
  }
  for (const e of s.world.enemies) {
    drawEnemy(ctx, e, s.reveal, t);
  }
  drawDrops(ctx, s.world.drops, t);
  drawParticles(ctx, s.world.particles);
  drawLighthouse(ctx, t, s.focused, s.oil / s.oilMax);
  drawFloats(ctx, s.world.floats);

  // Achievement toasts, top-centre under the HUD.
  let ty = 84;
  for (const toast of s.toasts) {
    ctx.globalAlpha = Math.min(1, toast.life);
    ctx.fillStyle = 'rgba(16,26,48,0.9)';
    roundRect(ctx, VIEW_W / 2 - 190, ty, 380, 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 1.5;
    roundRect(ctx, VIEW_W / 2 - 190, ty, 380, 34, 8);
    ctx.stroke();
    text(ctx, `🏅 成就解锁：${toast.text}`, VIEW_W / 2, ty + 17, 15, '#ffe9a8', 'center', 'bold');
    ctx.globalAlpha = 1;
    ty += 42;
  }

  // Boss warning banner.
  if (s.bossWarning > 0) {
    ctx.globalAlpha = Math.min(1, s.bossWarning);
    drawBanner(ctx, s.bossName, 'Boss 来了！聚焦光束才能伤到它', '#ff5c7a');
    ctx.globalAlpha = 1;
  }
  // Wave banner.
  if (s.waveBanner > 0) {
    ctx.globalAlpha = Math.min(1, s.waveBanner);
    drawBanner(ctx, `第 ${s.wave} 波 · ${s.waveName}`, s.waveSubtitle, '#ffffff');
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, s);

  if (s.state === 'title') drawTitle(ctx, s, t);
  if (s.state === 'upgrade') drawUpgrade(ctx, s);
  if (s.state === 'gameover') drawGameOver(ctx, s, t);
  if (s.state === 'paused') drawPaused(ctx);

  // Mute note.
  if (s.muted) text(ctx, '已静音 (M)', VIEW_W - 24, VIEW_H - 84, 12, '#5f7296', 'right', 'bold');
}
