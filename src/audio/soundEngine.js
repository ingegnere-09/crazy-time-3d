/**
 * Procedural Web Audio API sound engine for Crazy Time.
 * Zero external audio files required.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.02);
    }
  }

  _ready() {
    this.unlock();
    return Boolean(this.ctx && this.masterGain && !this.muted);
  }

  /** Deep, dry flapper click against a peg; quieter at high speed, crisper as wheel slows */
  playPegTick(speedNorm = 0.5) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0, speedNorm));

    // Rate-limit overlapping ultra-fast ticks so high speed sounds like a soft flutter
    if (this._lastTickTime && now - this._lastTickTime < 0.026) return;
    this._lastTickTime = now;

    // Quiet when fast (~0.08), pronounced and clear when slowing down (~0.36)
    const vol = 0.08 + Math.pow(1 - s, 1.8) * 0.28;
    const freq = 290 + s * 170 + Math.random() * 28;

    // Deeper, drier woody/plastic "tock"
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.024);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.032);

    // Tight, dry muted snap transient
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1020 + s * 220, now);
    clickGain.gain.setValueAtTime(0.022 + (1 - s) * 0.045, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.008);
    click.connect(clickGain);
    clickGain.connect(this.masterGain);
    click.start(now);
    click.stop(now + 0.01);
  }

  /** Casino chip placement clink */
  playChip(pitchBoost = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const base = 1150 * pitchBoost;

    [base, base * 1.48].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.015);
      osc.frequency.exponentialRampToValueAtTime(f * 0.85, now + 0.065 + i * 0.015);
      gain.gain.setValueAtTime(0.18 - i * 0.05, now + i * 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08 + i * 0.015);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.015);
      osc.stop(now + 0.09 + i * 0.015);
    });
  }

  /** Subtle UI button click */
  playClick() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Spin launch whoosh + game show chime */
  playSpinStart() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // Ascending shimmer chord
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((n, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + i * 0.05);
      gain.gain.setValueAtTime(0.001, now + i * 0.05);
      gain.gain.linearRampToValueAtTime(0.18, now + i * 0.05 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.38);
    });
  }

  /** Top slot reel tick */
  playSlotTick() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980 + Math.random() * 140, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  /** Electric alignment hit when Top Slot locks a multiplier */
  playTopSlotHit() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now + i * 0.045);

      osc.frequency.setValueAtTime(f, now + i * 0.045);
      gain.gain.setValueAtTime(0.14, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.45);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.48);
    });
  }

  /** Fanfare for wins or bonus triggers */
  playWinFanfare(big = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const melody = big
      ? [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5]
      : [440, 554.37, 659.25, 880];
    const step = big ? 0.095 : 0.08;

    melody.forEach((f, i) => {
      const t = now + i * step;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc2.frequency.setValueAtTime(f * 1.5, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(big ? 0.2 : 0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (i === melody.length - 1 ? 0.7 : 0.28));
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.75);
      osc2.stop(t + 0.75);
    });
  }

  /** Dramatic rising horn for bonus round activation */
  playBonusTrigger() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66];
    notes.forEach((f, i) => {
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200 + i * 320, t);
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  /** Pachinko metallic plink */
  playPlink(intensity = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const scale = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
    const freq = scale[Math.floor(Math.random() * scale.length)];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.16 * Math.min(1, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Cash Hunt cannon blast */
  playCannon() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // Punchy low thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.35);

    // Filtered noise burst
    const bufferSize = this.ctx.sampleRate * 0.22;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(250, now + 0.22);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  /** Coin flip metallic launch ring */
  playCoinLaunch() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(3400, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.45);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  /** Heartbeat suspense thump */
  playHeartbeat() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [0, 0.18].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 78 : 66, now + offset);
      osc.frequency.exponentialRampToValueAtTime(36, now + offset + 0.13);
      gain.gain.setValueAtTime(i === 0 ? 0.35 : 0.26, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  }

  /** Multiplier upgrade boom (DOUBLE / TRIPLE / Rescue Flip) */
  playPowerUp() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.45);
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.48);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.6);
  }
}
