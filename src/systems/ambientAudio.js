/**
 * Gentle procedural Web Audio soundscape:
 * - Soft paper-breeze airflow that blooms warmly with gliding speed
 * - Tactile paper rustle on takeoff & landing
 * - Occasional peaceful pentatonic wind chime note
 */
export class AmbientAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.windGain = null;
    this.windFilter = null;
    this.chimeTimer = 5.0;
  }

  start() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.started = true;

    // Filtered pink-ish noise buffer for a cozy gentle wind breeze
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.45;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 1.2;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.02;

    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ctx.destination);
    noise.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(this.muted ? 0 : 0.03, this.ctx.currentTime, 0.15);
    }
    return this.muted;
  }

  updateWind(speed, isGliding) {
    if (!this.started || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const targetFreq = isGliding ? 280 + speed * 14 : 220;
    const targetGain = isGliding ? Math.min(0.11, 0.025 + speed * 0.0022) : 0.018;
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.2);
    this.windGain.gain.setTargetAtTime(targetGain, now, 0.2);

    // Rare peaceful distant wind chime while drifting
    this.chimeTimer -= 0.016;
    if (this.chimeTimer <= 0) {
      this.chimeTimer = 7.5 + Math.random() * 9.0;
      this.playSoftChime();
    }
  }

  playPaperRustle(pitch = 1.0) {
    if (!this.started || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.18;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      const env = Math.sin((i / ch.length) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env * 0.22;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100 * pitch;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.12;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playSoftChime() {
    if (!this.started || !this.ctx || this.muted) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // Cozy C major pentatonic
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.022, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 2.5);
  }
}
