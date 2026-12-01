// audio.js — all sound is synthesized with WebAudio, no audio files.
// A low bell drone under the game, a soft zap when the beam bites, a chime
// on kills, a deep horn for bosses, a sad foghorn on game over. Audio starts
// only after the player's first gesture (browsers demand it); the ?shot=
// screenshot mode never starts it.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.startDrone();
    } catch (err) {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  startDrone() {
    if (!this.ctx || !this.master) return;
    const drone = this.ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 55;
    const second = this.ctx.createOscillator();
    second.type = 'sine';
    second.frequency.value = 82.5;
    const g1 = this.ctx.createGain();
    g1.gain.value = 0.05;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.03;
    drone.connect(g1).connect(this.master);
    second.connect(g2).connect(this.master);
    drone.start();
    second.start();
  }

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  zap() { this.blip(920, 0.08, 'sawtooth', 0.05, 320); }
  kill(combo) {
    const base = 520 + Math.min(combo, 8) * 60;
    this.blip(base, 0.12, 'triangle', 0.12, base * 1.6);
  }
  hurt() { this.blip(160, 0.35, 'sawtooth', 0.16, 60); }
  powerup() {
    this.blip(660, 0.1, 'sine', 0.1, 990);
    window.setTimeout(() => this.blip(990, 0.14, 'sine', 0.1, 1320), 90);
  }
  boss() {
    this.blip(98, 0.9, 'sawtooth', 0.2, 49);
    this.blip(147, 0.9, 'triangle', 0.12, 73);
  }
  waveClear() {
    [523, 659, 784].forEach((f, i) => window.setTimeout(() => this.blip(f, 0.18, 'triangle', 0.1), i * 110));
  }
  achievement() {
    [880, 1174, 1568].forEach((f, i) => window.setTimeout(() => this.blip(f, 0.16, 'sine', 0.09), i * 90));
  }
  gameOver() {
    this.blip(220, 1.4, 'sine', 0.14, 55);
    this.blip(110, 1.6, 'triangle', 0.1, 40);
  }
  click() { this.blip(1200, 0.05, 'square', 0.04); }
}
